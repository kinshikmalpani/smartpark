from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt, get_jwt_identity
from models import db, ParkingSession, ParkingSlot, Vehicle, ALPRLog, Notification, Payment
from datetime import datetime
import random, os, base64

sessions_bp = Blueprint('sessions', __name__)
alpr_bp = Blueprint('alpr', __name__)

HOURLY_RATES = {'2W': 20, '4W': 40, 'EV': 30}

def compute_fee(entry_time, exit_time, slot_type='4W'):
    duration = (exit_time - entry_time).total_seconds() / 3600
    rate = HOURLY_RATES.get(slot_type, 40)
    return round(duration * rate, 2), round(duration, 2)

# ─── Sessions ────────────────────────────────────────────────────────────────

@sessions_bp.route('/', methods=['GET'])
@jwt_required()
def get_sessions():
    claims = get_jwt()
    uid = int(get_jwt_identity())
    page = request.args.get('page', 1, type=int)
    per_page = request.args.get('per_page', 10, type=int)

    if claims.get('role') == 'admin':
        q = ParkingSession.query
    else:
        vehicle_ids = [v.vehicle_id for v in Vehicle.query.filter_by(user_id=uid).all()]
        q = ParkingSession.query.filter(ParkingSession.vehicle_id.in_(vehicle_ids))

    q = q.order_by(ParkingSession.entry_time.desc())
    total = q.count()
    sessions = q.offset((page-1)*per_page).limit(per_page).all()
    return jsonify({
        'sessions': [s.to_dict() for s in sessions],
        'total': total, 'page': page, 'per_page': per_page,
        'pages': (total + per_page - 1) // per_page
    })

@sessions_bp.route('/active', methods=['GET'])
@jwt_required()
def get_active():
    claims = get_jwt()
    uid = int(get_jwt_identity())
    if claims.get('role') == 'admin':
        sessions = ParkingSession.query.filter_by(exit_time=None).all()
    else:
        vehicle_ids = [v.vehicle_id for v in Vehicle.query.filter_by(user_id=uid).all()]
        sessions = ParkingSession.query.filter(
            ParkingSession.vehicle_id.in_(vehicle_ids),
            ParkingSession.exit_time == None
        ).all()
    return jsonify({'sessions': [s.to_dict() for s in sessions]})

@sessions_bp.route('/entry', methods=['POST'])
@jwt_required()
def manual_entry():
    claims = get_jwt()
    if claims.get('role') != 'admin':
        return jsonify({'error': 'Admin only'}), 403
    data = request.get_json()
    plate = data.get('license_plate', '').upper().strip()
    if not plate:
        return jsonify({'error': 'License plate required'}), 400

    vehicle = Vehicle.query.filter_by(license_plate=plate).first()
    if vehicle and vehicle.is_blacklisted:
        return jsonify({'error': 'Vehicle is blacklisted', 'blacklisted': True}), 403

    slot = ParkingSlot.query.filter_by(status='available').order_by(ParkingSlot.slot_number).first()
    if not slot:
        return jsonify({'error': 'No slots available'}), 409

    session = ParkingSession(
        vehicle_id=vehicle.vehicle_id if vehicle else None,
        slot_id=slot.slot_id,
        entry_time=datetime.utcnow(),
        assigned_by='manual',
        license_plate_detected=plate
    )
    slot.status = 'occupied'
    db.session.add(session)

    if vehicle and vehicle.owner:
        notif = Notification(
            user_id=vehicle.owner.user_id,
            message=f'Your vehicle {plate} has entered. Slot {slot.slot_number} assigned.',
            type='entry'
        )
        db.session.add(notif)

    db.session.commit()
    return jsonify({'session': session.to_dict(), 'slot': slot.slot_number}), 201

@sessions_bp.route('/exit', methods=['POST'])
@jwt_required()
def manual_exit():
    claims = get_jwt()
    if claims.get('role') != 'admin':
        return jsonify({'error': 'Admin only'}), 403
    data = request.get_json()
    plate = data.get('license_plate', '').upper().strip()

    session = ParkingSession.query.join(ParkingSlot).filter(
        ParkingSession.license_plate_detected == plate,
        ParkingSession.exit_time == None
    ).first()
    if not session:
        vehicle = Vehicle.query.filter_by(license_plate=plate).first()
        if vehicle:
            session = ParkingSession.query.filter(
                ParkingSession.vehicle_id == vehicle.vehicle_id,
                ParkingSession.exit_time == None
            ).first()
    if not session:
        return jsonify({'error': 'No active session for this plate'}), 404

    exit_time = datetime.utcnow()
    fee, duration = compute_fee(session.entry_time, exit_time, session.slot.slot_type if session.slot else '4W')
    session.exit_time = exit_time
    session.duration = duration
    session.fee_amount = fee

    if session.slot:
        session.slot.status = 'available'

    if session.vehicle and session.vehicle.owner:
        notif = Notification(
            user_id=session.vehicle.owner.user_id,
            message=f'Vehicle {plate} exited. Duration: {duration:.1f}h. Fee: ₹{fee}',
            type='exit'
        )
        db.session.add(notif)

    db.session.commit()
    return jsonify({'session': session.to_dict()})

@sessions_bp.route('/<int:session_id>/pay', methods=['POST'])
@jwt_required()
def pay_session(session_id):
    session = ParkingSession.query.get_or_404(session_id)
    data = request.get_json()
    payment = Payment(
        session_id=session_id,
        amount=session.fee_amount,
        payment_method=data.get('method', 'cash'),
        transaction_status='completed'
    )
    session.payment_status = 'paid'
    db.session.add(payment)
    db.session.commit()
    return jsonify({'payment': payment.to_dict()})

# ─── ALPR ─────────────────────────────────────────────────────────────────────

@alpr_bp.route('/simulate', methods=['POST'])
@jwt_required()
def simulate_alpr():
    """Simulate ALPR detection - simulates plate detection without real CV"""
    claims = get_jwt()
    if claims.get('role') != 'admin':
        return jsonify({'error': 'Admin only'}), 403

    data = request.get_json()
    plate = data.get('plate', '').upper().strip()
    action = data.get('action', 'entry')  # entry or exit

    if not plate:
        return jsonify({'error': 'Plate required'}), 400

    confidence = round(random.uniform(0.82, 0.99), 2)
    vehicle = Vehicle.query.filter_by(license_plate=plate).first()

    log = ALPRLog(
        matched_vehicle_id=vehicle.vehicle_id if vehicle else None,
        detected_plate_text=plate,
        confidence_score=confidence,
        action_taken=action
    )
    db.session.add(log)

    result = {
        'plate': plate,
        'confidence': confidence,
        'matched': vehicle is not None,
        'blacklisted': vehicle.is_blacklisted if vehicle else False,
        'owner': vehicle.owner.name if vehicle and vehicle.owner else None
    }

    if action == 'entry':
        if vehicle and vehicle.is_blacklisted:
            db.session.commit()
            return jsonify({**result, 'action': 'blocked', 'reason': 'Blacklisted vehicle'})

        slot = ParkingSlot.query.filter_by(status='available').order_by(ParkingSlot.slot_number).first()
        if not slot:
            db.session.commit()
            return jsonify({**result, 'action': 'rejected', 'reason': 'No slots available'})

        session = ParkingSession(
            vehicle_id=vehicle.vehicle_id if vehicle else None,
            slot_id=slot.slot_id,
            entry_time=datetime.utcnow(),
            assigned_by='alpr',
            license_plate_detected=plate,
            confidence_score=confidence
        )
        slot.status = 'occupied'
        db.session.add(session)

        if vehicle and vehicle.owner:
            notif = Notification(
                user_id=vehicle.owner.user_id,
                message=f'ALPR detected your vehicle {plate}. Slot {slot.slot_number} assigned.',
                type='entry'
            )
            db.session.add(notif)

        db.session.commit()
        result['action'] = 'entry_logged'
        result['slot'] = slot.slot_number
        result['session_id'] = session.session_id

    else:  # exit
        session = ParkingSession.query.filter(
            ParkingSession.license_plate_detected == plate,
            ParkingSession.exit_time == None
        ).first()
        if not session and vehicle:
            session = ParkingSession.query.filter(
                ParkingSession.vehicle_id == vehicle.vehicle_id,
                ParkingSession.exit_time == None
            ).first()

        if session:
            exit_time = datetime.utcnow()
            fee, duration = compute_fee(session.entry_time, exit_time,
                                        session.slot.slot_type if session.slot else '4W')
            session.exit_time = exit_time
            session.duration = duration
            session.fee_amount = fee
            if session.slot:
                session.slot.status = 'available'
            if vehicle and vehicle.owner:
                notif = Notification(
                    user_id=vehicle.owner.user_id,
                    message=f'Vehicle {plate} exited. Fee: ₹{fee:.0f}',
                    type='exit'
                )
                db.session.add(notif)
            db.session.commit()
            result['action'] = 'exit_logged'
            result['fee'] = fee
            result['duration'] = duration
        else:
            db.session.commit()
            result['action'] = 'no_active_session'

    return jsonify(result)

@alpr_bp.route('/logs', methods=['GET'])
@jwt_required()
def get_logs():
    claims = get_jwt()
    if claims.get('role') != 'admin':
        return jsonify({'error': 'Admin only'}), 403
    page = request.args.get('page', 1, type=int)
    per_page = 20
    q = ALPRLog.query.order_by(ALPRLog.detection_time.desc())
    total = q.count()
    logs = q.offset((page-1)*per_page).limit(per_page).all()
    return jsonify({'logs': [l.to_dict() for l in logs], 'total': total})
