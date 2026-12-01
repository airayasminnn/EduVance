# PowerShell script untuk menjalankan EduVance LMS di Windows Docker Desktop
# Eksekusi: .\run-docker.ps1

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "   EduVance LMS - Automated Windows Docker Runner         " -ForegroundColor Green
Write-Host "==========================================================" -ForegroundColor Cyan

# 1. Pindah ke direktori skrip ini berada
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
if ($ScriptDir) {
    Set-Location $ScriptDir
}
Write-Host "[1/5] Lokasi proyek: $PWD" -ForegroundColor Yellow

# 2. Periksa & perbaiki Dockerfile Frontend di Root
Write-Host "[2/5] Memeriksa Dockerfile Frontend..." -ForegroundColor Yellow
if (Test-Path "Dockerfile.txt") {
    Write-Host "[!] Terdeteksi 'Dockerfile.txt' di root (ekstensi tersembunyi Windows)." -ForegroundColor Yellow
    Write-Host "[+] Mengganti nama menjadi 'Dockerfile'..." -ForegroundColor Green
    Copy-Item -Path "Dockerfile.txt" -Destination "Dockerfile" -Force
}

if (-not (Test-Path "Dockerfile")) {
    if (Test-Path "Dockerfile.frontend") {
        Write-Host "[+] Menyalin Dockerfile dari Dockerfile.frontend..." -ForegroundColor Green
        Copy-Item -Path "Dockerfile.frontend" -Destination "Dockerfile" -Force
    }
}

# 3. Periksa & perbaiki Dockerfile Backend di folder backend/
Write-Host "[3/5] Memeriksa Dockerfile Backend (folder backend)..." -ForegroundColor Yellow
if (Test-Path "backend\Dockerfile.txt") {
    Write-Host "[!] Terdeteksi 'backend\Dockerfile.txt' (ekstensi tersembunyi Windows)." -ForegroundColor Yellow
    Write-Host "[+] Mengganti nama menjadi 'backend\Dockerfile'..." -ForegroundColor Green
    Copy-Item -Path "backend\Dockerfile.txt" -Destination "backend\Dockerfile" -Force
}

if (-not (Test-Path "backend\Dockerfile")) {
    Write-Host "[!] 'backend\Dockerfile' tidak ditemukan! Menyiapkan Dockerfile backend..." -ForegroundColor Yellow
    if (Test-Path "Dockerfile.backend") {
        Copy-Item -Path "Dockerfile.backend" -Destination "backend\Dockerfile" -Force
    }
}

if (-not (Test-Path "docker-compose.yml")) {
    Write-Host "[ERROR] 'docker-compose.yml' tidak ditemukan di direktori $PWD" -ForegroundColor Red
    Write-Host "Pastikan Anda menjalankan skrip ini dari folder root proyek." -ForegroundColor Yellow
    exit 1
}

# 4. Periksa apakah Docker daemon berjalan
Write-Host "[4/5] Memeriksa status Docker Desktop..." -ForegroundColor Yellow
$dockerStatus = docker info 2>&1
if ($LASTEXITCODE -ne 0) {
    Write-Host "[ERROR] Docker Desktop belum berjalan atau belum siap!" -ForegroundColor Red
    Write-Host "Silakan buka Docker Desktop terlebih dahulu di Windows, tunggu sampai ikon di taskbar menyala hijau, lalu jalankan kembali skrip ini." -ForegroundColor Yellow
    exit 1
}
Write-Host "[+] Docker Desktop aktif dan siap!" -ForegroundColor Green

# 5. Build dan jalankan seluruh container
Write-Host "[5/5] Menjalankan 'docker compose up --build -d'..." -ForegroundColor Yellow
docker compose up --build -d

if ($LASTEXITCODE -eq 0) {
    Write-Host ""
    Write-Host "==========================================================" -ForegroundColor Green
    Write-Host "   SELAMAT! EduVance LMS Berhasil Dijalankan di Docker!   " -ForegroundColor Green
    Write-Host "==========================================================" -ForegroundColor Green
    Write-Host ""
    Write-Host "Akses aplikasi di browser Anda:" -ForegroundColor White
    Write-Host "  - Frontend React LMS : http://localhost:3000" -ForegroundColor Cyan
    Write-Host "  - Backend Golang API : http://localhost:8080/api/health" -ForegroundColor Cyan
    Write-Host "  - pgAdmin 4 (DB GUI) : http://localhost:5050" -ForegroundColor Cyan
    Write-Host "    (Email: admin@eduvance.sch.id | Pass: admin_secret_pass)" -ForegroundColor DarkGray
    Write-Host "  - PostgreSQL Server  : localhost:5432" -ForegroundColor Cyan
    Write-Host ""
    Write-Host "Untuk menghentikan: docker compose down" -ForegroundColor Yellow
    Write-Host "Untuk melihat log  : docker compose logs -f" -ForegroundColor Yellow
} else {
    Write-Host "[ERROR] Terjadi kesalahan saat membangun container Docker." -ForegroundColor Red
}
