# Panduan Instalasi EduVance LMS di Docker Desktop (Windows)

Aplikasi Learning Management System (LMS) modern ini menggunakan stack teknologi profesional:
- **Frontend**: React 19 + TypeScript + Tailwind CSS
- **Backend**: Golang 1.22 REST API Server
- **Database**: PostgreSQL 16 Alpine
- **Containerization**: Docker Compose

---

## 🛠️ Prasyarat pada Windows
1. **Docker Desktop for Windows** terpasang dan berjalan (pastikan opsi *WSL 2 backend* aktif di Settings Docker Desktop).
2. **Git for Windows** atau **PowerShell / Windows Terminal**.

---

## ⚡ Cara Cepat 1-Klik di Windows (Rekomendasi)

Untuk menghindari kesalahan penamaan file atau salah direktori, Anda dapat langsung menggunakan skrip otomatis yang telah disediakan:

- **Opsi A (File Explorer)**: Cukup **double-click** file `run-docker.bat`.
- **Opsi B (PowerShell)**: Jalankan perintah:
  ```powershell
  .\run-docker.ps1
  ```

Skrip ini otomatis mengecek status Docker Desktop, memperbaiki jika ada ekstensi tersembunyi Windows (`Dockerfile.txt`), dan langsung mengeksekusi `docker compose up --build -d`.

---

## 🚀 Langkah Manual di PowerShell / Windows Terminal

Pastikan terminal berada di **folder root proyek** (tempat `docker-compose.yml` dan `Dockerfile` berada):

```powershell
# Cek lokasi direktori saat ini
pwd

# Build dan jalankan seluruh kontainer
docker compose up --build -d
```

---

## ⚠️ Mengatasi Error: "failed to solve: failed to read dockerfile: open Dockerfile: no such file or directory" (Baik pada target frontend maupun target backend)

Jika muncul pesan error ini saat membangun service `frontend` atau `backend`:
- `target frontend: failed to solve: failed to read dockerfile: open Dockerfile: no such file or directory`
- `target backend: failed to solve: failed to read dockerfile: open Dockerfile: no such file or directory`

Penyebab dan solusinya:

1. **Ekstensi Tersembunyi di Windows (`Dockerfile.txt`)**:
   - Di Windows File Explorer, secara default ekstensi file disembunyikan. Jika Anda membuat file `Dockerfile` secara manual menggunakan Notepad, file tersebut tersimpan sebagai `Dockerfile.txt` (di root) dan `backend\Dockerfile.txt` (di dalam folder backend).
   - **Solusi Cepat di PowerShell**:
     ```powershell
     # Perbaiki nama file di folder root (frontend)
     if (Test-Path "Dockerfile.txt") { ren Dockerfile.txt Dockerfile }

     # Perbaiki nama file di folder backend (backend)
     if (Test-Path "backend\Dockerfile.txt") { ren backend\Dockerfile.txt Dockerfile }
     ```

2. **File Dockerfile Belum Ada di Folder `backend/`**:
   - Docker compose membutuhkan `Dockerfile` di dalam folder `./backend/` untuk membangun service backend Golang.
   - **Solusi Cepat di PowerShell**:
     ```powershell
     # Salin Dockerfile backend ke folder backend
     copy Dockerfile.backend backend\Dockerfile
     ```

3. **Solusi Terbaik: Gunakan Runner Otomatis**:
   - Cukup jalankan `.\run-docker.ps1` atau klik ganda `run-docker.bat`.
   - Skrip runner otomatis memperbaiki kedua file Dockerfile (`root` & `backend`), memastikan daemon aktif, dan mengeksekusi build tanpa error.

---

## 🌐 Akses Layanan di Browser

Setelah semua kontainer berstatus *Healthy / Running*:

| Layanan | URL Akses | Kredensial / Keterangan |
|---|---|---|
| **Aplikasi LMS (Frontend React)** | `http://localhost:3000` | Pilih Role: Admin, Guru, atau Murid |
| **API Backend (Golang)** | `http://localhost:8080/api/health` | REST API Endpoints |
| **pgAdmin 4 (Database GUI)** | `http://localhost:5050` | Email: `admin@eduvance.sch.id` <br> Pass: `admin_secret_pass` |
| **PostgreSQL Langsung** | `localhost:5432` | User: `eduvance`, Pass: `eduvance_secret`, DB: `eduvance_lms` |

---

## 🛑 Perintah Berguna di Windows PowerShell

- **Melihat status kontainer yang berjalan:**
  ```powershell
  docker compose ps
  ```

- **Melihat log real-time backend Golang:**
  ```powershell
  docker compose logs -f backend
  ```

- **Menghentikan seluruh aplikasi:**
  ```powershell
  docker compose down
  ```

- **Menghentikan dan menghapus data database (reset bersih):**
  ```powershell
  docker compose down -v
  ```

---

## 💡 Fitur Utama yang Tersedia:
- **Kuis Interaktif Real-time**: Timer hitung mundur, auto-submit, penilaian instan, pembahasan soal, evaluasi KKM.
- **Dashboard Penilaian Siswa**: Rekap nilai guru, status kelulusan, grafik distribusi skor, ekspor CSV/Excel.
- **Pelacakan Progres Belajar Real-time**: Persentase modul selesai, streak harian, XP points, dan lencana pencapaian.
- **Notifikasi Otomatis**: Peringatan tenggat waktu tugas, kuis dinilai, modul baru diunggah, dan balasan forum.
- **Modul Unggah PDF & Reader Interaktif**: Drag-and-drop uploader, previewer multi-halaman dengan bookmark dan tombol tandai tuntas.
- **Integrasi Kalender**: Sinkronisasi 1-klik ke Google Calendar dan ekspor file `.ics` (iCalendar/Outlook).
- **Forum Diskusi Per Mata Pelajaran**: Thread interaktif, voting jawaban, tanda "Jawaban Terverifikasi Guru".
- **Multi-Role (Admin, Guru, Murid)**: Menu dan izin akses yang disesuaikan secara dinamis.
- **Laporan Akademik**: Rapor hasil belajar siswa terformat resmi dan statistik capaian kurikulum.
