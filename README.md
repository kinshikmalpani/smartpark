# SmartPark — ALPR Intelligent Parking System

A fully functional web application for ALPR-based smart parking management.

## Quick Start

### Linux / Mac
```bash
bash start.sh
```

### Windows
```
Double-click start.bat
```

Then open **http://localhost:5000** in your browser.

---

## Demo Credentials

| Role  | Email                    | Password  |
|-------|--------------------------|-----------|
| Admin | admin@smartpark.com      | admin123  |
| User  | john@example.com         | user123   |
| User  | priya@example.com        | user123   |

---

## Tech Stack

| Layer    | Technology                        |
|----------|-----------------------------------|
| Frontend | Vanilla JS + CSS (Single Page App)|
| Backend  | Python Flask                      |
| Database | SQLite (dev) / MySQL (prod)       |
| Auth     | JWT (Flask-JWT-Extended)          |
| ALPR     | Simulation mode (OpenCV-ready)    |

---

## Features

### User Dashboard
- Real-time parking status with live timer
- Visual slot grid — book available slots
- Reservation management
- Session history with payment
- Vehicle registration & profile

### Admin Dashboard
- Live occupancy grid with color coding
- Entry/Exit log table with search
- ALPR detection panel (simulate + logs)
- Revenue charts (daily & monthly)
- Slot CRUD management
- Vehicle search & blacklist
- User management

---

## Manual Setup (without scripts)

```bash
cd backend
python3 -m venv venv
source venv/bin/activate          # Windows: venv\Scripts\activate
pip install -r requirements.txt
python app.py
```

---

## Enabling Real ALPR

Replace the `/api/alpr/simulate` endpoint with real OpenCV + YOLO processing:

```bash
pip install ultralytics easyocr opencv-python
```

Then edit `backend/routes/sessions.py` — replace `simulate_alpr()` with:
```python
from detector.plate_detector import ALPRDetector
detector = ALPRDetector()

@alpr_bp.route('/detect', methods=['POST'])
def detect():
    f = request.files['image']
    # save, detect, return result
    result = detector.detect(saved_path)
    return jsonify(result)
```

---

## Project Structure

```
smartpark/
├── backend/
│   ├── app.py              # Flask entry point
│   ├── models/             # SQLAlchemy models (11 tables)
│   ├── routes/             # API blueprints
│   └── requirements.txt
├── frontend/
│   ├── templates/index.html
│   └── static/
│       ├── css/style.css
│       └── js/
│           ├── api.js         # API calls
│           ├── components.js  # Shared UI
│           ├── pages-user.js  # User pages
│           ├── pages-admin.js # Admin pages
│           └── app.js         # Router + auth
├── start.sh     # Linux/Mac launcher
├── start.bat    # Windows launcher
└── README.md
```

---

## API Endpoints

| Method | Endpoint                   | Description            |
|--------|----------------------------|------------------------|
| POST   | /api/auth/login            | Login (user/admin)     |
| POST   | /api/auth/register         | Register user          |
| GET    | /api/slots/                | List all slots         |
| GET    | /api/slots/stats           | Slot counts by status  |
| POST   | /api/slots/                | Create slot (admin)    |
| GET    | /api/sessions/             | Session history        |
| GET    | /api/sessions/active       | Active sessions        |
| POST   | /api/sessions/entry        | Manual entry (admin)   |
| POST   | /api/sessions/exit         | Manual exit (admin)    |
| POST   | /api/alpr/simulate         | ALPR simulation        |
| GET    | /api/alpr/logs             | Detection logs         |
| GET    | /api/reports/dashboard     | Admin stats            |
| GET    | /api/reports/user-dashboard| User stats             |
| GET    | /api/vehicles/             | Vehicle list/search    |
| POST   | /api/vehicles/             | Add vehicle            |
| GET    | /api/users/                | All users (admin)      |
| POST   | /api/reservations/         | Create reservation     |
| POST   | /api/blacklist/            | Blacklist vehicle      |
| GET    | /api/notifications/        | User notifications     |
| GET    | /api/payments/             | Payment history        |

---

## Switching to MySQL (Production)

In `backend/app.py`, change:
```python
app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///smartpark.db'
```
to:
```python
app.config['SQLALCHEMY_DATABASE_URI'] = 'mysql+pymysql://user:pass@localhost/smartpark_db'
```
Then `pip install pymysql` and run `flask db upgrade`.
