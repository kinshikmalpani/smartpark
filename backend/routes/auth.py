from flask import Blueprint, request, jsonify
from flask_jwt_extended import create_access_token, jwt_required, get_jwt_identity, get_jwt
from models import db, User, Admin
from datetime import timedelta

auth_bp = Blueprint('auth', __name__)

@auth_bp.route('/register', methods=['POST'])
def register():
    data = request.get_json()
    if not data or not all(k in data for k in ['name', 'email', 'password']):
        return jsonify({'error': 'Name, email and password required'}), 400
    if User.query.filter_by(email=data['email']).first():
        return jsonify({'error': 'Email already registered'}), 409
    user = User(name=data['name'], email=data['email'], phone=data.get('phone', ''))
    user.set_password(data['password'])
    db.session.add(user)
    db.session.commit()
    token = create_access_token(
        identity=str(user.user_id),
        additional_claims={'role': 'user', 'name': user.name},
        expires_delta=timedelta(hours=24)
    )
    return jsonify({'token': token, 'user': user.to_dict(), 'role': 'user'}), 201

@auth_bp.route('/login', methods=['POST'])
def login():
    data = request.get_json()
    if not data:
        return jsonify({'error': 'No data provided'}), 400
    email = data.get('email', '')
    password = data.get('password', '')
    role = data.get('role', 'user')

    if role == 'admin':
        admin = Admin.query.filter_by(email=email).first()
        if admin and admin.check_password(password):
            token = create_access_token(
                identity=str(admin.admin_id),
                additional_claims={'role': 'admin', 'name': admin.name},
                expires_delta=timedelta(hours=24)
            )
            return jsonify({'token': token, 'user': admin.to_dict(), 'role': 'admin'})
        return jsonify({'error': 'Invalid admin credentials'}), 401

    user = User.query.filter_by(email=email).first()
    if user and user.check_password(password):
        if user.status != 'active':
            return jsonify({'error': 'Account suspended'}), 403
        token = create_access_token(
            identity=str(user.user_id),
            additional_claims={'role': 'user', 'name': user.name},
            expires_delta=timedelta(hours=24)
        )
        return jsonify({'token': token, 'user': user.to_dict(), 'role': 'user'})
    return jsonify({'error': 'Invalid credentials'}), 401

@auth_bp.route('/me', methods=['GET'])
@jwt_required()
def me():
    claims = get_jwt()
    uid = get_jwt_identity()
    if claims.get('role') == 'admin':
        admin = Admin.query.get(int(uid))
        if admin:
            return jsonify({'user': admin.to_dict(), 'role': 'admin'})
    else:
        user = User.query.get(int(uid))
        if user:
            return jsonify({'user': user.to_dict(), 'role': 'user'})
    return jsonify({'error': 'Not found'}), 404
