from flask_sqlalchemy import SQLAlchemy
from werkzeug.security import generate_password_hash, check_password_hash
from datetime import datetime

db = SQLAlchemy()

class User(db.Model):
    __tablename__ = 'users'
    user_id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    name = db.Column(db.String(100), nullable=False)
    email = db.Column(db.String(150), unique=True, nullable=False)
    phone = db.Column(db.String(15))
    password_hash = db.Column(db.String(255), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    status = db.Column(db.String(20), default='active')
    vehicles = db.relationship('Vehicle', backref='owner', lazy=True)
    reservations = db.relationship('Reservation', backref='user', lazy=True)
    notifications = db.relationship('Notification', backref='user', lazy=True)

    def set_password(self, password):
        self.password_hash = generate_password_hash(password)

    def check_password(self, password):
        return check_password_hash(self.password_hash, password)

    def to_dict(self):
        return {
            'user_id': self.user_id, 'name': self.name,
            'email': self.email, 'phone': self.phone,
            'status': self.status, 'created_at': self.created_at.isoformat(),
            'vehicle_count': len(self.vehicles)
        }

class Admin(db.Model):
    __tablename__ = 'admins'
    admin_id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    name = db.Column(db.String(100), nullable=False)
    email = db.Column(db.String(150), unique=True, nullable=False)
    password_hash = db.Column(db.String(255), nullable=False)
    role = db.Column(db.String(50), default='admin')
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    def set_password(self, password):
        self.password_hash = generate_password_hash(password)

    def check_password(self, password):
        return check_password_hash(self.password_hash, password)

    def to_dict(self):
        return {'admin_id': self.admin_id, 'name': self.name, 'email': self.email, 'role': self.role}

class Vehicle(db.Model):
    __tablename__ = 'vehicles'
    vehicle_id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.user_id'), nullable=False)
    license_plate = db.Column(db.String(20), unique=True, nullable=False, index=True)
    vehicle_type = db.Column(db.String(20), default='4W')
    color = db.Column(db.String(30))
    is_blacklisted = db.Column(db.Boolean, default=False)
    sessions = db.relationship('ParkingSession', backref='vehicle', lazy=True)

    def to_dict(self):
        return {
            'vehicle_id': self.vehicle_id, 'user_id': self.user_id,
            'license_plate': self.license_plate, 'vehicle_type': self.vehicle_type,
            'color': self.color, 'is_blacklisted': self.is_blacklisted,
            'owner_name': self.owner.name if self.owner else None
        }

class ParkingSlot(db.Model):
    __tablename__ = 'parking_slots'
    slot_id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    slot_number = db.Column(db.String(10), unique=True, nullable=False)
    slot_type = db.Column(db.String(10), default='4W')
    status = db.Column(db.String(20), default='available', index=True)
    floor = db.Column(db.String(10), default='G')
    zone = db.Column(db.String(10), default='A')
    sessions = db.relationship('ParkingSession', backref='slot', lazy=True)

    def to_dict(self):
        return {
            'slot_id': self.slot_id, 'slot_number': self.slot_number,
            'slot_type': self.slot_type, 'status': self.status,
            'floor': self.floor, 'zone': self.zone
        }

class ParkingSession(db.Model):
    __tablename__ = 'parking_sessions'
    session_id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    vehicle_id = db.Column(db.Integer, db.ForeignKey('vehicles.vehicle_id'))
    slot_id = db.Column(db.Integer, db.ForeignKey('parking_slots.slot_id'), nullable=False)
    entry_time = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)
    exit_time = db.Column(db.DateTime)
    duration = db.Column(db.Float)
    fee_amount = db.Column(db.Float, default=0.0)
    payment_status = db.Column(db.String(20), default='pending')
    assigned_by = db.Column(db.String(20), default='alpr')
    license_plate_detected = db.Column(db.String(20))
    confidence_score = db.Column(db.Float)

    def to_dict(self):
        return {
            'session_id': self.session_id,
            'vehicle_id': self.vehicle_id,
            'slot_id': self.slot_id,
            'slot_number': self.slot.slot_number if self.slot else None,
            'entry_time': self.entry_time.isoformat() if self.entry_time else None,
            'exit_time': self.exit_time.isoformat() if self.exit_time else None,
            'duration': round(self.duration, 2) if self.duration else None,
            'fee_amount': round(self.fee_amount, 2) if self.fee_amount else 0,
            'payment_status': self.payment_status,
            'assigned_by': self.assigned_by,
            'license_plate': self.license_plate_detected or (self.vehicle.license_plate if self.vehicle else None),
            'owner_name': self.vehicle.owner.name if self.vehicle and self.vehicle.owner else 'Unknown'
        }

class Reservation(db.Model):
    __tablename__ = 'reservations'
    reservation_id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.user_id'), nullable=False)
    vehicle_id = db.Column(db.Integer, db.ForeignKey('vehicles.vehicle_id'), nullable=False)
    slot_id = db.Column(db.Integer, db.ForeignKey('parking_slots.slot_id'), nullable=False)
    reservation_start = db.Column(db.DateTime, nullable=False)
    reservation_end = db.Column(db.DateTime, nullable=False)
    status = db.Column(db.String(20), default='pending')
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    vehicle = db.relationship('Vehicle', backref='reservations_list')
    slot = db.relationship('ParkingSlot', backref='reservations')

    def to_dict(self):
        return {
            'reservation_id': self.reservation_id, 'user_id': self.user_id,
            'vehicle_id': self.vehicle_id, 'slot_id': self.slot_id,
            'slot_number': self.slot.slot_number if self.slot else None,
            'license_plate': self.vehicle.license_plate if self.vehicle else None,
            'reservation_start': self.reservation_start.isoformat(),
            'reservation_end': self.reservation_end.isoformat(),
            'status': self.status, 'created_at': self.created_at.isoformat()
        }

class ALPRLog(db.Model):
    __tablename__ = 'alpr_logs'
    alpr_id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    matched_vehicle_id = db.Column(db.Integer, db.ForeignKey('vehicles.vehicle_id'))
    detected_plate_text = db.Column(db.String(20), nullable=False, index=True)
    confidence_score = db.Column(db.Float)
    image_path = db.Column(db.String(255))
    detection_time = db.Column(db.DateTime, default=datetime.utcnow)
    action_taken = db.Column(db.String(50), default='entry')
    matched_vehicle = db.relationship('Vehicle', backref='alpr_logs')

    def to_dict(self):
        return {
            'alpr_id': self.alpr_id,
            'detected_plate_text': self.detected_plate_text,
            'confidence_score': round(self.confidence_score, 2) if self.confidence_score else None,
            'detection_time': self.detection_time.isoformat(),
            'action_taken': self.action_taken,
            'matched': self.matched_vehicle_id is not None,
            'owner': self.matched_vehicle.owner.name if self.matched_vehicle and self.matched_vehicle.owner else None
        }

class Payment(db.Model):
    __tablename__ = 'payments'
    payment_id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    session_id = db.Column(db.Integer, db.ForeignKey('parking_sessions.session_id'), nullable=False)
    amount = db.Column(db.Float, nullable=False)
    payment_method = db.Column(db.String(30), default='cash')
    payment_time = db.Column(db.DateTime, default=datetime.utcnow)
    transaction_status = db.Column(db.String(20), default='completed')
    session = db.relationship('ParkingSession', backref='payments')

    def to_dict(self):
        return {
            'payment_id': self.payment_id, 'session_id': self.session_id,
            'amount': round(self.amount, 2), 'payment_method': self.payment_method,
            'payment_time': self.payment_time.isoformat(),
            'transaction_status': self.transaction_status
        }

class Blacklist(db.Model):
    __tablename__ = 'blacklist'
    blacklist_id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    vehicle_id = db.Column(db.Integer, db.ForeignKey('vehicles.vehicle_id'), nullable=False)
    blacklisted_by = db.Column(db.Integer, db.ForeignKey('admins.admin_id'))
    reason = db.Column(db.String(255))
    blacklisted_at = db.Column(db.DateTime, default=datetime.utcnow)
    status = db.Column(db.String(20), default='active')
    vehicle = db.relationship('Vehicle', backref='blacklist_entries')

    def to_dict(self):
        return {
            'blacklist_id': self.blacklist_id,
            'vehicle_id': self.vehicle_id,
            'license_plate': self.vehicle.license_plate if self.vehicle else None,
            'reason': self.reason,
            'blacklisted_at': self.blacklisted_at.isoformat(),
            'status': self.status
        }

class Notification(db.Model):
    __tablename__ = 'notifications'
    notification_id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.user_id'), nullable=False)
    message = db.Column(db.String(500), nullable=False)
    type = db.Column(db.String(30), default='info')
    sent_at = db.Column(db.DateTime, default=datetime.utcnow)
    read_status = db.Column(db.Boolean, default=False)

    def to_dict(self):
        return {
            'notification_id': self.notification_id, 'user_id': self.user_id,
            'message': self.message, 'type': self.type,
            'sent_at': self.sent_at.isoformat(), 'read_status': self.read_status
        }
