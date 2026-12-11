import os
import sys
import secrets
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from flask import Flask, send_from_directory, jsonify
from flask_jwt_extended import JWTManager
from flask_cors import CORS
from models import db, User, Admin, Vehicle, ParkingSlot, ParkingSession, Notification
from routes.auth import auth_bp
from routes.slots import slots_bp
from routes.sessions import sessions_bp, alpr_bp
from routes.misc import (users_bp, vehicles_bp, reports_bp,
                          reservations_bp, blacklist_bp,
                          notifications_bp, payments_bp)
from datetime import datetime, timedelta
import random

def create_app():
    app = Flask(__name__, static_folder='../frontend/static',
                template_folder='../frontend/templates')

    app.config['SECRET_KEY'] = os.environ.get('SECRET_KEY') or secrets.token_hex(32)
    app.config['JWT_SECRET_KEY'] = os.environ.get('JWT_SECRET_KEY') or secrets.token_hex(32)
    app.config['JWT_ACCESS_TOKEN_EXPIRES'] = timedelta(hours=24)
    app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///smartpark.db'
    app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False

    db.init_app(app)
    JWTManager(app)
    CORS(app, origins=['*'], supports_credentials=True)

    app.register_blueprint(auth_bp, url_prefix='/api/auth')
    app.register_blueprint(slots_bp, url_prefix='/api/slots')
    app.register_blueprint(sessions_bp, url_prefix='/api/sessions')
    app.register_blueprint(alpr_bp, url_prefix='/api/alpr')
    app.register_blueprint(users_bp, url_prefix='/api/users')
    app.register_blueprint(vehicles_bp, url_prefix='/api/vehicles')
    app.register_blueprint(reports_bp, url_prefix='/api/reports')
    app.register_blueprint(reservations_bp, url_prefix='/api/reservations')
    app.register_blueprint(blacklist_bp, url_prefix='/api/blacklist')
    app.register_blueprint(notifications_bp, url_prefix='/api/notifications')
    app.register_blueprint(payments_bp, url_prefix='/api/payments')

    # Serve frontend
    @app.route('/')
    @app.route('/<path:path>')
    def serve_frontend(path=''):
        static_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)),
                                  '..', 'frontend', 'static')
        if path and os.path.exists(os.path.join(static_dir, path)):
            return send_from_directory(static_dir, path)
        template_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)),
                                    '..', 'frontend', 'templates')
        return send_from_directory(template_dir, 'index.html')

    @app.errorhandler(404)
    def not_found(e):
        template_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)),
                                    '..', 'frontend', 'templates')
        return send_from_directory(template_dir, 'index.html')

    with app.app_context():
        db.create_all()
        seed_data()

    return app

def seed_data():
    if Admin.query.first():
        return

    # Admin
    admin = Admin(name='Admin User', email='admin@smartpark.com', role='superadmin')
    admin.set_password('admin123')
    db.session.add(admin)

    # Users
    users = [
        User(name='John Smith', email='john@example.com', phone='9876543210'),
        User(name='Priya Sharma', email='priya@example.com', phone='9845678901'),
        User(name='Raj Kumar', email='raj@example.com', phone='9912345678'),
    ]
    for u in users:
        u.set_password('user123')
        u.status = 'active'
    db.session.add_all(users)
    db.session.flush()

    # Vehicles
    plates = [
        ('KA01AB1234', '4W', 'White', users[0]),
        ('MH02CD5678', '4W', 'Black', users[1]),
        ('DL03EF9012', '2W', 'Red', users[1]),
        ('TN04GH3456', '4W', 'Silver', users[2]),
        ('KA05IJ7890', 'EV', 'Blue', users[0]),
    ]
    vehicles = []
    for plate, vtype, color, owner in plates:
        v = Vehicle(user_id=owner.user_id, license_plate=plate,
                    vehicle_type=vtype, color=color)
        db.session.add(v)
        vehicles.append(v)
    db.session.flush()

    # Parking slots
    zones = ['A', 'B', 'C']
    floors = ['G', '1', '2']
    slot_types = ['4W', '4W', '4W', '2W', 'EV']
    slots = []
    for floor in floors:
        for zone in zones:
            for i in range(1, 9):
                snum = f'{floor}{zone}{i:02d}'
                stype = random.choice(slot_types)
                slot = ParkingSlot(slot_number=snum, slot_type=stype,
                                   floor=floor, zone=zone, status='available')
                db.session.add(slot)
                slots.append(slot)
    db.session.flush()

    # Active sessions
    for i, vehicle in enumerate(vehicles[:3]):
        slot = slots[i * 15]
        slot.status = 'occupied'
        entry = datetime.utcnow() - timedelta(hours=random.uniform(0.5, 3))
        session = ParkingSession(
            vehicle_id=vehicle.vehicle_id,
            slot_id=slot.slot_id,
            entry_time=entry,
            assigned_by='alpr',
            license_plate_detected=vehicle.license_plate,
            confidence_score=round(random.uniform(0.85, 0.99), 2)
        )
        db.session.add(session)

    # Historical sessions
    for day in range(1, 8):
        for _ in range(random.randint(8, 20)):
            v = random.choice(vehicles)
            slot = random.choice(slots)
            entry = datetime.utcnow() - timedelta(days=day, hours=random.uniform(0, 12))
            duration = random.uniform(0.5, 5)
            exit_t = entry + timedelta(hours=duration)
            fee = duration * 40
            s = ParkingSession(
                vehicle_id=v.vehicle_id, slot_id=slot.slot_id,
                entry_time=entry, exit_time=exit_t,
                duration=round(duration, 2), fee_amount=round(fee, 2),
                payment_status='paid', assigned_by='alpr',
                license_plate_detected=v.license_plate,
                confidence_score=round(random.uniform(0.80, 0.99), 2)
            )
            db.session.add(s)

    # Notifications
    notifs = [
        Notification(user_id=users[0].user_id, message='Vehicle KA01AB1234 entered. Slot GA01 assigned.', type='entry'),
        Notification(user_id=users[0].user_id, message='Payment of ₹120 received for session #3', type='payment'),
        Notification(user_id=users[1].user_id, message='Vehicle MH02CD5678 exited. Fee: ₹80', type='exit'),
    ]
    db.session.add_all(notifs)
    db.session.commit()
    print("✅ Database seeded successfully")

app = create_app()

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)
