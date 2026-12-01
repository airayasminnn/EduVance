@echo off
title EduVance LMS - Windows Docker Runner
cls
echo ==========================================================
echo    EduVance LMS - Automated Windows Docker Runner
echo ==========================================================
echo.

cd /d "%~dp0"
echo [1/4] Direktori kerja: %cd%

:: 1. Periksa Frontend Dockerfile di Root
if exist Dockerfile.txt (
    echo [!] Terdeteksi Dockerfile.txt di root. Memperbaiki nama file...
    copy /y Dockerfile.txt Dockerfile >nul
)

if not exist Dockerfile (
    if exist Dockerfile.frontend (
        copy /y Dockerfile.frontend Dockerfile >nul
    )
)

:: 2. Periksa Backend Dockerfile di folder backend
if exist backend\Dockerfile.txt (
    echo [!] Terdeteksi backend\Dockerfile.txt. Memperbaiki nama file...
    copy /y backend\Dockerfile.txt backend\Dockerfile >nul
)

if not exist backend\Dockerfile (
    if exist Dockerfile.backend (
        copy /y Dockerfile.backend backend\Dockerfile >nul
    )
)

if not exist docker-compose.yml (
    echo [ERROR] docker-compose.yml tidak ditemukan di %cd%!
    echo Pastikan file run-docker.bat berada di folder root proyek.
    pause
    exit /b 1
)

echo [2/4] Memeriksa Docker Desktop...
docker info >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Docker Desktop belum aktif!
    echo Silakan jalankan Docker Desktop di Windows terlebih dahulu.
    pause
    exit /b 1
)

echo [3/4] Menjalankan docker compose up --build -d...
docker compose up --build -d

if errorlevel 1 (
    echo [ERROR] Gagal menjalankan docker compose.
    pause
    exit /b 1
)

echo.
echo ==========================================================
echo    EduVance LMS Berhasil Berjalan!
echo ==========================================================
echo.
echo Buka di browser:
echo   - LMS React Web  : http://localhost:3000
echo   - Backend Golang : http://localhost:8080/api/health
echo   - pgAdmin 4      : http://localhost:5050
echo.
pause
