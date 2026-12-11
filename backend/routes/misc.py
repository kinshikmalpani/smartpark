from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt, get_jwt_identity
from models import db, User, Vehicle, ParkingSession, Reservation, Payment, Blacklist, Notification, ParkingSlot
from datetime import datetime, timedelta
from sqlalchemy import func

users_bp = Blueprint('users', __name__)
vehicles_bp = Blueprint('vehicles', __name__)
reports_bp = Blueprint('reports', __name__)
reservations_bp = Blueprint('reservations', __name__)
blacklist_bp = Blueprint('blacklist', __name__)
notifications_bp = Blueprint('notifications', __name__)
payments_bp = Blueprint('payments', __name__)

# ─── Users ────────────────────────────────────────────────────────────────────
@users_bp.route('/', methods=['GET'])
@jwt_required()
def get_users():
    claims = get_jwt()
    if claims.get('role') != 'admin':
        return jsonify({'error': 'Admin only'}), 403
    search = request.args.get('search', '')
    q = User.query
    if search:
        q = q.filter(
            (User.name.ilike(f'%{search}%')) |
            (User.email.ilike(f'%{search}%')) |
            (User.phone.ilike(f'%{search}%'))
        )
    users = q.order_by(User.created_at.desc()).all()
    return jsonify({'users': [u.to_dict() for u in users], 'total': len(users)})

@users_bp.route('/<int:user_id>', methods=['GET'])
@jwt_required()
def get_user(user_id):
    user = User.query.get_or_404(user_id)
    return jsonify({'user': user.to_dict()})

@users_bp.route('/<int:user_id>', methods=['PUT'])
@jwt_required()
def update_user(user_id):
    claims = get_jwt()
    uid = int(get_jwt_identity())
    if claims.get('role') != 'admin' and uid != user_id:
        return jsonify({'error': 'Unauthorized'}), 403
    user = User.query.get_or_404(user_id)
    data = request.get_json()
    for f in ['name', 'phone', 'status']:
        if f in data:
            setattr(user, f, data[f])
    if 'password' in data and data['password']:
        user.set_password(data['password'])
    db.session.commit()
    return jsonify({'user': user.to_dict()})

# ─── Vehicles ─────────────────────────────────────────────────────────────────
@vehicles_bp.route('/', methods=['GET'])
@jwt_required()
def get_vehicles():
    claims = get_jwt()
    uid = int(get_jwt_identity())
    search = request.args.get('search', '')
    if claims.get('role') == 'admin':
        q = Vehicle.query
        if search:
            q = q.filter(Vehicle.license_plate.ilike(f'%{search}%'))
        vehicles = q.all()
    else:
        vehicles = Vehicle.query.filter_by(user_id=uid).all()
    return jsonify({'vehicles': [v.to_dict() for v in vehicles]})

@vehicles_bp.route('/', methods=['POST'])
@jwt_required()
def add_vehicle():
    uid = int(get_jwt_identity())
    claims = get_jwt()
    data = request.get_json()
    plate = data.get('license_plate', '').upper().strip()
    if not plate:
        return jsonify({'error': 'License plate required'}), 400
    if Vehicle.query.filter_by(license_plate=plate).first():
        return jsonify({'error': 'Vehicle already registered'}), 409
    target_uid = data.get('user_id', uid)
    if claims.get('role') != 'admin':
        target_uid = uid
    v = Vehicle(
        user_id=target_uid,
        license_plate=plate,
        vehicle_type=data.get('vehicle_type', '4W'),
        color=data.get('color', '')
    )
    db.session.add(v)
    db.session.commit()
    return jsonify({'vehicle': v.to_dict()}), 201

@vehicles_bp.route('/<int:vid>', methods=['DELETE'])
@jwt_required()
def delete_vehicle(vid):
    uid = int(get_jwt_identity())
    claims = get_jwt()
    v = Vehicle.query.get_or_404(vid)
    if claims.get('role') != 'admin' and v.user_id != uid:
        return jsonify({'error': 'Unauthorized'}), 403
    db.session.delete(v)
    db.session.commit()
    return jsonify({'message': 'Vehicle removed'})

# ─── Reservations ─────────────────────────────────────────────────────────────
@reservations_bp.route('/', methods=['GET'])
@jwt_required()
def get_reservations():
    claims = get_jwt()
    uid = int(get_jwt_identity())
    if claims.get('role') == 'admin':
        rs = Reservation.query.order_by(Reservation.created_at.desc()).all()
    else:
        rs = Reservation.query.filter_by(user_id=uid).order_by(Reservation.created_at.desc()).all()
    return jsonify({'reservations': [r.to_dict() for r in rs]})

@reservations_bp.route('/', methods=['POST'])
@jwt_required()
def create_reservation():
    uid = int(get_jwt_identity())
    data = request.get_json()
    slot = ParkingSlot.query.get(data.get('slot_id'))
    if not slot or slot.status != 'available':
        return jsonify({'error': 'Slot not available'}), 409
    r = Reservation(
        user_id=uid,
        vehicle_id=data['vehicle_id'],
        slot_id=data['slot_id'],
        reservation_start=datetime.fromisoformat(data['start']),
        reservation_end=datetime.fromisoformat(data['end']),
        status='pending'
    )
    slot.status = 'reserved'
    db.session.add(r)
    db.session.commit()
    return jsonify({'reservation': r.to_dict()}), 201

@reservations_bp.route('/<int:rid>/cancel', methods=['PATCH'])
@jwt_required()
def cancel_reservation(rid):
    uid = int(get_jwt_identity())
    claims = get_jwt()
    r = Reservation.query.get_or_404(rid)
    if claims.get('role') != 'admin' and r.user_id != uid:
        return jsonify({'error': 'Unauthorized'}), 403
    r.status = 'cancelled'
    if r.slot:
        r.slot.status = 'available'
    db.session.commit()
    return jsonify({'reservation': r.to_dict()})

# ─── Blacklist ────────────────────────────────────────────────────────────────
@blacklist_bp.route('/', methods=['GET'])
@jwt_required()
def get_blacklist():
    claims = get_jwt()
    if claims.get('role') != 'admin':
        return jsonify({'error': 'Admin only'}), 403
    items = Blacklist.query.filter_by(status='active').all()
    return jsonify({'blacklist': [b.to_dict() for b in items]})

@blacklist_bp.route('/', methods=['POST'])
@jwt_required()
def add_blacklist():
    claims = get_jwt()
    if claims.get('role') != 'admin':
        return jsonify({'error': 'Admin only'}), 403
    admin_id = int(get_jwt_identity())
    data = request.get_json()
    vehicle = Vehicle.query.get(data.get('vehicle_id'))
    if not vehicle:
        return jsonify({'error': 'Vehicle not found'}), 404
    vehicle.is_blacklisted = True
    b = Blacklist(vehicle_id=vehicle.vehicle_id, blacklisted_by=admin_id, reason=data.get('reason', ''))
    db.session.add(b)
    db.session.commit()
    return jsonify({'blacklist': b.to_dict()}), 201

@blacklist_bp.route('/<int:bid>', methods=['DELETE'])
@jwt_required()
def remove_blacklist(bid):
    claims = get_jwt()
    if claims.get('role') != 'admin':
        return jsonify({'error': 'Admin only'}), 403
    b = Blacklist.query.get_or_404(bid)
    b.status = 'removed'
    if b.vehicle:
        b.vehicle.is_blacklisted = False
    db.session.commit()
    return jsonify({'message': 'Removed from blacklist'})

# ─── Notifications ────────────────────────────────────────────────────────────
@notifications_bp.route('/', methods=['GET'])
@jwt_required()
def get_notifications():
    uid = int(get_jwt_identity())
    notifs = Notification.query.filter_by(user_id=uid).order_by(Notification.sent_at.desc()).limit(20).all()
    return jsonify({'notifications': [n.to_dict() for n in notifs]})

@notifications_bp.route('/read-all', methods=['PATCH'])
@jwt_required()
def read_all():
    uid = int(get_jwt_identity())
    Notification.query.filter_by(user_id=uid, read_status=False).update({'read_status': True})
    db.session.commit()
    return jsonify({'message': 'All marked read'})

# ─── Payments ─────────────────────────────────────────────────────────────────
@payments_bp.route('/', methods=['GET'])
@jwt_required()
def get_payments():
    claims = get_jwt()
    uid = int(get_jwt_identity())
    if claims.get('role') == 'admin':
        payments = Payment.query.order_by(Payment.payment_time.desc()).limit(50).all()
    else:
        vehicle_ids = [v.vehicle_id for v in Vehicle.query.filter_by(user_id=uid).all()]
        session_ids = [s.session_id for s in ParkingSession.query.filter(
            ParkingSession.vehicle_id.in_(vehicle_ids)
        ).all()]
        payments = Payment.query.filter(Payment.session_id.in_(session_ids))\
                         .order_by(Payment.payment_time.desc()).all()
    return jsonify({'payments': [p.to_dict() for p in payments]})

# ─── Reports ──────────────────────────────────────────────────────────────────
@reports_bp.route('/dashboard', methods=['GET'])
@jwt_required()
def dashboard_stats():
    claims = get_jwt()
    if claims.get('role') != 'admin':
        return jsonify({'error': 'Admin only'}), 403

    today = datetime.utcnow().date()
    today_start = datetime.combine(today, datetime.min.time())

    total_slots = ParkingSlot.query.count()
    available = ParkingSlot.query.filter_by(status='available').count()
    occupied = ParkingSlot.query.filter_by(status='occupied').count()
    reserved = ParkingSlot.query.filter_by(status='reserved').count()

    vehicles_today = ParkingSession.query.filter(
        ParkingSession.entry_time >= today_start
    ).count()

    revenue_today = db.session.query(func.sum(ParkingSession.fee_amount)).filter(
        ParkingSession.entry_time >= today_start,
        ParkingSession.exit_time != None
    ).scalar() or 0

    revenue_month = db.session.query(func.sum(ParkingSession.fee_amount)).filter(
        ParkingSession.entry_time >= today_start.replace(day=1),
        ParkingSession.exit_time != None
    ).scalar() or 0

    total_users = User.query.count()
    blacklisted = Vehicle.query.filter_by(is_blacklisted=True).count()

    # 7-day revenue trend
    trend = []
    for i in range(6, -1, -1):
        d = today - timedelta(days=i)
        d_start = datetime.combine(d, datetime.min.time())
        d_end = datetime.combine(d + timedelta(days=1), datetime.min.time())
        rev = db.session.query(func.sum(ParkingSession.fee_amount)).filter(
            ParkingSession.entry_time >= d_start,
            ParkingSession.entry_time < d_end,
            ParkingSession.exit_time != None
        ).scalar() or 0
        trend.append({'date': d.strftime('%a'), 'revenue': round(float(rev), 2)})

    return jsonify({
        'total_slots': total_slots, 'available': available,
        'occupied': occupied, 'reserved': reserved,
        'vehicles_today': vehicles_today,
        'revenue_today': round(float(revenue_today), 2),
        'revenue_month': round(float(revenue_month), 2),
        'total_users': total_users, 'blacklisted': blacklisted,
        'occupancy_pct': round((occupied / total_slots * 100) if total_slots else 0, 1),
        'trend': trend
    })

@reports_bp.route('/user-dashboard', methods=['GET'])
@jwt_required()
def user_dashboard():
    uid = int(get_jwt_identity())
    vehicle_ids = [v.vehicle_id for v in Vehicle.query.filter_by(user_id=uid).all()]

    active_sessions = ParkingSession.query.filter(
        ParkingSession.vehicle_id.in_(vehicle_ids),
        ParkingSession.exit_time == None
    ).count()

    total_sessions = ParkingSession.query.filter(
        ParkingSession.vehicle_id.in_(vehicle_ids)
    ).count()

    total_spent = db.session.query(func.sum(ParkingSession.fee_amount)).filter(
        ParkingSession.vehicle_id.in_(vehicle_ids),
        ParkingSession.exit_time != None
    ).scalar() or 0

    available_slots = ParkingSlot.query.filter_by(status='available').count()
    total_slots = ParkingSlot.query.count()
    unread_notifs = Notification.query.filter_by(user_id=uid, read_status=False).count()

    return jsonify({
        'active_sessions': active_sessions,
        'total_sessions': total_sessions,
        'total_spent': round(float(total_spent), 2),
        'available_slots': available_slots,
        'total_slots': total_slots,
        'unread_notifications': unread_notifs,
        'vehicle_count': len(vehicle_ids)
    })

@reports_bp.route('/revenue', methods=['GET'])
@jwt_required()
def revenue_report():
    claims = get_jwt()
    if claims.get('role') != 'admin':
        return jsonify({'error': 'Admin only'}), 403
    today = datetime.utcnow().date()
    monthly = []
    for i in range(5, -1, -1):
        first = (today.replace(day=1) - timedelta(days=i*28)).replace(day=1)
        if i == 0:
            last = today
        else:
            last = (first + timedelta(days=32)).replace(day=1)
        rev = db.session.query(func.sum(ParkingSession.fee_amount)).filter(
            ParkingSession.entry_time >= datetime.combine(first, datetime.min.time()),
            ParkingSession.entry_time < datetime.combine(last, datetime.min.time()),
            ParkingSession.exit_time != None
        ).scalar() or 0
        monthly.append({'month': first.strftime('%b %Y'), 'revenue': round(float(rev), 2)})
    return jsonify({'monthly': monthly})
