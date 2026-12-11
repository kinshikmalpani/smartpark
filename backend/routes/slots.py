from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt
from models import db, ParkingSlot

slots_bp = Blueprint('slots', __name__)

def require_admin():
    claims = get_jwt()
    if claims.get('role') != 'admin':
        return False
    return True

@slots_bp.route('/', methods=['GET'])
@jwt_required()
def get_slots():
    zone = request.args.get('zone')
    floor = request.args.get('floor')
    status = request.args.get('status')
    q = ParkingSlot.query
    if zone: q = q.filter_by(zone=zone)
    if floor: q = q.filter_by(floor=floor)
    if status: q = q.filter_by(status=status)
    slots = q.order_by(ParkingSlot.slot_number).all()
    return jsonify({'slots': [s.to_dict() for s in slots], 'total': len(slots)})

@slots_bp.route('/stats', methods=['GET'])
@jwt_required()
def slot_stats():
    total = ParkingSlot.query.count()
    available = ParkingSlot.query.filter_by(status='available').count()
    occupied = ParkingSlot.query.filter_by(status='occupied').count()
    reserved = ParkingSlot.query.filter_by(status='reserved').count()
    maintenance = ParkingSlot.query.filter_by(status='maintenance').count()
    return jsonify({
        'total': total, 'available': available,
        'occupied': occupied, 'reserved': reserved, 'maintenance': maintenance
    })

@slots_bp.route('/', methods=['POST'])
@jwt_required()
def create_slot():
    if not require_admin():
        return jsonify({'error': 'Admin only'}), 403
    data = request.get_json()
    if ParkingSlot.query.filter_by(slot_number=data.get('slot_number')).first():
        return jsonify({'error': 'Slot number exists'}), 409
    slot = ParkingSlot(
        slot_number=data['slot_number'],
        slot_type=data.get('slot_type', '4W'),
        floor=data.get('floor', 'G'),
        zone=data.get('zone', 'A'),
        status='available'
    )
    db.session.add(slot)
    db.session.commit()
    return jsonify(slot.to_dict()), 201

@slots_bp.route('/<int:slot_id>', methods=['PUT'])
@jwt_required()
def update_slot(slot_id):
    if not require_admin():
        return jsonify({'error': 'Admin only'}), 403
    slot = ParkingSlot.query.get_or_404(slot_id)
    data = request.get_json()
    for field in ['slot_number', 'slot_type', 'floor', 'zone', 'status']:
        if field in data:
            setattr(slot, field, data[field])
    db.session.commit()
    return jsonify(slot.to_dict())

@slots_bp.route('/<int:slot_id>', methods=['DELETE'])
@jwt_required()
def delete_slot(slot_id):
    if not require_admin():
        return jsonify({'error': 'Admin only'}), 403
    slot = ParkingSlot.query.get_or_404(slot_id)
    if slot.status == 'occupied':
        return jsonify({'error': 'Cannot delete occupied slot'}), 400
    db.session.delete(slot)
    db.session.commit()
    return jsonify({'message': 'Deleted'})
