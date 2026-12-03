-- ============================================================
-- EduVance LMS - Database Schema (PostgreSQL)
-- Digunakan untuk inisialisasi tabel & relasi di Docker Desktop
-- ============================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Tabel Users & Roles
CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(64) PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    username VARCHAR(64) UNIQUE,
    email VARCHAR(150) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL CHECK (role IN ('admin', 'guru', 'siswa', 'murid')),
    avatar TEXT,
    nip_or_nis VARCHAR(50) NOT NULL,
    class_name VARCHAR(50),
    subject_taught VARCHAR(150),
    major VARCHAR(150),
    school VARCHAR(150) DEFAULT 'SMKN 46 Jakarta',
    phone VARCHAR(30),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username_lower
    ON users (LOWER(username))
    WHERE username IS NOT NULL;

-- 2. Tabel Mata Pelajaran (Subjects)
CREATE TABLE IF NOT EXISTS subjects (
    id VARCHAR(64) PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    code VARCHAR(50) UNIQUE NOT NULL,
    teacher_id VARCHAR(64) REFERENCES users(id) ON DELETE SET NULL,
    teacher_name VARCHAR(150),
    color VARCHAR(30) DEFAULT 'indigo',
    icon VARCHAR(30) DEFAULT 'BookOpen',
    class_group VARCHAR(50) NOT NULL,
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3. Tabel Materi Pembelajaran & PDF
CREATE TABLE IF NOT EXISTS materials (
    id VARCHAR(64) PRIMARY KEY,
    subject_id VARCHAR(64) REFERENCES subjects(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    description TEXT,
    file_type VARCHAR(20) DEFAULT 'pdf',
    file_url TEXT NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    file_size VARCHAR(50),
    page_count INT DEFAULT 1,
    uploaded_by VARCHAR(150),
    is_mandatory BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 4. Tabel Kuis Interaktif
CREATE TABLE IF NOT EXISTS quizzes (
    id VARCHAR(64) PRIMARY KEY,
    subject_id VARCHAR(64) REFERENCES subjects(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    description TEXT,
    duration_minutes INT DEFAULT 15,
    kkm_score INT DEFAULT 75,
    total_points INT DEFAULT 100,
    due_date TIMESTAMP WITH TIME ZONE NOT NULL,
    is_published BOOLEAN DEFAULT true,
    created_by VARCHAR(150),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 5. Tabel Pertanyaan Kuis
CREATE TABLE IF NOT EXISTS quiz_questions (
    id VARCHAR(64) PRIMARY KEY,
    quiz_id VARCHAR(64) REFERENCES quizzes(id) ON DELETE CASCADE,
    question TEXT NOT NULL,
    options JSONB NOT NULL, -- Array of string options
    correct_answer_index INT NOT NULL,
    explanation TEXT,
    points INT DEFAULT 20
);

-- 6. Tabel Penilaian & Submission Kuis
CREATE TABLE IF NOT EXISTS quiz_submissions (
    id VARCHAR(64) PRIMARY KEY,
    quiz_id VARCHAR(64) REFERENCES quizzes(id) ON DELETE CASCADE,
    student_id VARCHAR(64) REFERENCES users(id) ON DELETE CASCADE,
    student_name VARCHAR(150) NOT NULL,
    student_nis VARCHAR(50),
    class_name VARCHAR(50),
    answers JSONB NOT NULL, -- { questionId: selectedIndex }
    score NUMERIC(5,2) NOT NULL,
    total_points INT DEFAULT 100,
    percentage NUMERIC(5,2) NOT NULL,
    passed BOOLEAN NOT NULL,
    time_spent_seconds INT DEFAULT 0,
    feedback TEXT,
    graded_by VARCHAR(150),
    submitted_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 7. Tabel Pelacakan Progres Belajar Siswa
CREATE TABLE IF NOT EXISTS student_progress (
    id VARCHAR(64) PRIMARY KEY,
    student_id VARCHAR(64) REFERENCES users(id) ON DELETE CASCADE,
    subject_id VARCHAR(64) REFERENCES subjects(id) ON DELETE CASCADE,
    completed_materials JSONB DEFAULT '[]'::jsonb,
    completed_quizzes JSONB DEFAULT '[]'::jsonb,
    overall_percent INT DEFAULT 0,
    study_streak_days INT DEFAULT 1,
    xp_points INT DEFAULT 0,
    last_accessed_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT unique_student_subject UNIQUE (student_id, subject_id)
);

-- 8. Tabel Forum Diskusi
CREATE TABLE IF NOT EXISTS discussion_threads (
    id VARCHAR(64) PRIMARY KEY,
    subject_id VARCHAR(64) REFERENCES subjects(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    content TEXT NOT NULL,
    author_id VARCHAR(64) REFERENCES users(id) ON DELETE CASCADE,
    author_name VARCHAR(150) NOT NULL,
    author_role VARCHAR(20) NOT NULL,
    author_avatar TEXT,
    tags JSONB DEFAULT '[]'::jsonb,
    upvotes INT DEFAULT 0,
    is_pinned BOOLEAN DEFAULT false,
    is_resolved BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 9. Tabel Balasan Diskusi
CREATE TABLE IF NOT EXISTS discussion_replies (
    id VARCHAR(64) PRIMARY KEY,
    thread_id VARCHAR(64) REFERENCES discussion_threads(id) ON DELETE CASCADE,
    author_id VARCHAR(64) REFERENCES users(id) ON DELETE CASCADE,
    author_name VARCHAR(150) NOT NULL,
    author_role VARCHAR(20) NOT NULL,
    author_avatar TEXT,
    content TEXT NOT NULL,
    upvotes INT DEFAULT 0,
    is_teacher_verified BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 10. Tabel Notifikasi Otomatis
CREATE TABLE IF NOT EXISTS notifications (
    id VARCHAR(64) PRIMARY KEY,
    user_id VARCHAR(64) REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    message TEXT NOT NULL,
    type VARCHAR(30) NOT NULL, -- 'deadline', 'achievement', 'quiz_graded', 'discussion', 'system'
    related_link VARCHAR(100),
    is_read BOOLEAN DEFAULT false,
    urgency VARCHAR(20) DEFAULT 'medium',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 11. Tabel Kalender Akademik & Jadwal
CREATE TABLE IF NOT EXISTS calendar_events (
    id VARCHAR(64) PRIMARY KEY,
    title VARCHAR(200) NOT NULL,
    subject_name VARCHAR(150),
    type VARCHAR(50) NOT NULL,
    start_time TIMESTAMP WITH TIME ZONE NOT NULL,
    end_time TIMESTAMP WITH TIME ZONE NOT NULL,
    description TEXT,
    location VARCHAR(100)
);

-- ============================================================
-- Seed Data Awal
-- ============================================================
INSERT INTO users (id, name, email, password_hash, role, nip_or_nis, class_name)
VALUES
('user-admin-1', 'Dr. Hendra Wijaya, M.Kom', 'admin.hendra@eduvance.sch.id', '$2a$10$abcdefghijklmnopqrstuvwxyz123456', 'admin', '197508122001121002', NULL),
('user-guru-1', 'Siti Rahmawati, S.Pd., M.Si', 'siti.rahmawati@eduvance.sch.id', '$2a$10$abcdefghijklmnopqrstuvwxyz123456', 'guru', '198403152008012015', NULL),
('user-guru-2', 'Bambang Pratama, M.Pd', 'bambang.pratama@eduvance.sch.id', '$2a$10$abcdefghijklmnopqrstuvwxyz123456', 'guru', '198207192006041008', NULL),
('user-murid-1', 'Ahmad Rizki Fauzan', 'ahmad.rizki@student.eduvance.sch.id', '$2a$10$abcdefghijklmnopqrstuvwxyz123456', 'murid', '202410101', 'XII MIPA 1')
ON CONFLICT (id) DO NOTHING;
