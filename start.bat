@echo off
setlocal enabledelayedexpansion
title SmartPark — ALPR Intelligent Parking

echo.
echo  ==========================================
echo    SmartPark - ALPR Intelligent Parking
echo  ==========================================
echo.

cd /d "%~dp0backend"

:: Check Python is installed
python --version >nul 2>&1
if errorlevel 1 (
    echo ERROR: Python not found.
    echo Please install Python from https://python.org
    echo Make sure to check "Add Python to PATH" during install.
    pause
    exit /b 1
)

echo [1/4] Creating virtual environment...
if not exist "venv" (
    python -m venv venv
    if errorlevel 1 (
        echo ERROR: Could not create virtual environment.
        pause
        exit /b 1
    )
)

echo [2/4] Activating virtual environment...
call venv\Scripts\activate.bat
if errorlevel 1 (
    echo ERROR: Could not activate virtual environment.
    pause
    exit /b 1
)

echo [3/4] Upgrading pip and installing packages...
python -m pip install --upgrade pip -q
python -m pip install Flask Flask-SQLAlchemy Flask-JWT-Extended Flask-CORS Werkzeug SQLAlchemy python-dateutil -q
if errorlevel 1 (
    echo ERROR: Failed to install packages.
    echo Try running manually: pip install Flask Flask-SQLAlchemy Flask-JWT-Extended Flask-CORS
    pause
    exit /b 1
)

echo [4/4] Starting SmartPark server...
echo.
echo  +------------------------------------------+
echo  ^|  Open in browser: http://localhost:5000   ^|
echo  ^|                                          ^|
echo  ^|  User:  john@example.com / user123       ^|
echo  ^|  Admin: admin@smartpark.com / admin123   ^|
echo  +------------------------------------------+
echo.
echo  Press Ctrl+C to stop the server.
echo.

python app.py
if errorlevel 1 (
    echo.
    echo Server stopped with an error.
)
pause
