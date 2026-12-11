#!/bin/bash
# SmartPark — ALPR Intelligent Parking System
# Startup Script

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$SCRIPT_DIR/backend"
DB_FILE="$BACKEND_DIR/smartpark.db"

echo ""
echo "╔══════════════════════════════════════════╗"
echo "║   SmartPark — ALPR Intelligent Parking   ║"
echo "╚══════════════════════════════════════════╝"
echo ""

# Check Python
if ! command -v python3 &> /dev/null; then
    echo "❌ Python 3 is required. Install from https://python.org"
    exit 1
fi

cd "$BACKEND_DIR"

# Install dependencies if needed
if [ ! -d "venv" ]; then
    echo "📦 Creating virtual environment..."
    python3 -m venv venv
fi

echo "📦 Activating virtual environment..."
source venv/bin/activate 2>/dev/null || source venv/Scripts/activate 2>/dev/null

echo "📦 Installing dependencies..."
pip install Flask Flask-SQLAlchemy Flask-JWT-Extended Flask-CORS Werkzeug SQLAlchemy python-dateutil -q

# Remove old DB to get fresh seed (optional - comment out to preserve data)
# rm -f "$DB_FILE"

echo ""
echo "✅ Starting SmartPark server..."
echo ""
echo "┌─────────────────────────────────────────┐"
echo "│  🌐  http://localhost:5000               │"
echo "│                                          │"
echo "│  👤  User:  john@example.com / user123   │"
echo "│  🔑  Admin: admin@smartpark.com / admin123│"
echo "└─────────────────────────────────────────┘"
echo ""
echo "Press Ctrl+C to stop"
echo ""

python3 app.py
