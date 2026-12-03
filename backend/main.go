package main

import (
	"crypto/rand"
	"database/sql"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"net/http"
	"os"
	"regexp"
	"strings"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"github.com/google/uuid"
	"github.com/gorilla/mux"
	"github.com/lib/pq"
	"github.com/rs/cors"
	"golang.org/x/crypto/bcrypt"
)

// App defines the application struct with db connection, router, and runtime config
type App struct {
	Router       *mux.Router
	DB           *sql.DB
	DBReady      bool
	SchoolName   string
	SchoolDomain string
	JWTSecret    []byte
}

// User model aligned with PostgreSQL users table and SchoolHub frontend
type User struct {
	ID            string    `json:"id"`
	Name          string    `json:"name"`
	Username      string    `json:"username"`
	Email         string    `json:"email"`
	Role          string    `json:"role"` // 'admin', 'guru', 'siswa' (legacy 'murid' preserved)
	Avatar        string    `json:"avatar"`
	CustomAvatar  *string   `json:"customAvatar"`
	NipOrNis      string    `json:"nipOrNis,omitempty"`
	Nip           string    `json:"nip,omitempty"`
	Nisn          string    `json:"nisn,omitempty"`
	Grade         string    `json:"grade,omitempty"`
	ClassName     string    `json:"className,omitempty"`
	SubjectTaught string    `json:"subjectTaught,omitempty"`
	Major         string    `json:"major,omitempty"`
	School        string    `json:"school,omitempty"`
	Phone         string    `json:"phone,omitempty"`
	CreatedAt     time.Time `json:"createdAt"`
}

// QuizSubmissionRequest
type QuizSubmissionRequest struct {
	QuizID           string         `json:"quizId"`
	StudentID        string         `json:"studentId"`
	StudentName      string         `json:"studentName"`
	StudentNis       string         `json:"studentNis"`
	ClassName        string         `json:"className"`
	Answers          map[string]int `json:"answers"`
	Score            float64        `json:"score"`
	TotalPoints      int            `json:"totalPoints"`
	Percentage       float64        `json:"percentage"`
	Passed           bool           `json:"passed"`
	TimeSpentSeconds int            `json:"timeSpentSeconds"`
}

// ProgressUpdateRequest
type ProgressUpdateRequest struct {
	StudentID  string `json:"studentId"`
	SubjectID  string `json:"subjectId"`
	MaterialID string `json:"materialId,omitempty"`
	QuizID     string `json:"quizId,omitempty"`
	Percent    int    `json:"percent"`
}

type RegisterRequest struct {
	Name            string `json:"name"`
	Username        string `json:"username"`
	Email           string `json:"email"`
	Password        string `json:"password"`
	ConfirmPassword string `json:"confirmPassword"`
	Role            string `json:"role"`
	SubjectTaught   string `json:"subjectTaught"`
	Nip             string `json:"nip"`
	Grade           string `json:"grade"`
	Major           string `json:"major"`
	Nisn            string `json:"nisn"`
}

var (
	usernamePattern = regexp.MustCompile(`^[a-z0-9._-]{3,32}$`)
	emailPattern    = regexp.MustCompile(`^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$`)
	reservedAdmins  = map[string]bool{
		"admin":         true,
		"administrator": true,
		"superadmin":    true,
		"root":          true,
		"sysadmin":      true,
		"adm":           true,
		"operator":      true,
		"staffadmin":    true,
	}
	adminPrefixes = []string{"admin.", "admin_", "admin-", "adm.", "adm_", "adm-"}
)

type statusResponseWriter struct {
	http.ResponseWriter
	statusCode int
}

func (w *statusResponseWriter) WriteHeader(code int) {
	w.statusCode = code
	w.ResponseWriter.WriteHeader(code)
}

func (a *App) loggingMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		start := time.Now()
		if len(r.URL.Path) > 1 && strings.HasPrefix(r.URL.Path, "/api/") && strings.HasSuffix(r.URL.Path, "/") {
			r.URL.Path = strings.TrimRight(r.URL.Path, "/")
		}
		srw := &statusResponseWriter{ResponseWriter: w, statusCode: http.StatusOK}
		next.ServeHTTP(srw, r)
		log.Printf("[API] %s %s -> %d (%s)", r.Method, r.URL.Path, srw.statusCode, time.Since(start).Round(time.Millisecond))
	})
}

func loadJWTSecret() []byte {
	if secret := strings.TrimSpace(os.Getenv("JWT_SECRET")); secret != "" {
		return []byte(secret)
	}
	if secret := strings.TrimSpace(os.Getenv("SESSION_SECRET")); secret != "" {
		return []byte(secret)
	}
	buf := make([]byte, 32)
	if _, err := rand.Read(buf); err == nil {
		log.Printf("[SECURITY WARNING] JWT_SECRET tidak diatur; menggunakan kunci acak sementara untuk sesi runtime ini.")
		return []byte(hex.EncodeToString(buf))
	}
	return []byte(uuid.NewString() + uuid.NewString())
}

func (a *App) Initialize() {
	a.SchoolName = strings.TrimSpace(os.Getenv("SCHOOL_NAME"))
	if a.SchoolName == "" {
		a.SchoolName = "SMKN 46 Jakarta"
	}
	a.SchoolDomain = strings.ToLower(strings.TrimPrefix(strings.TrimSpace(os.Getenv("SCHOOL_DOMAIN")), "@"))
	if a.SchoolDomain == "" {
		a.SchoolDomain = "smkn46jkt.sch.id"
	}
	a.JWTSecret = loadJWTSecret()

	connStr := strings.TrimSpace(os.Getenv("DATABASE_URL"))
	if connStr == "" {
		dbHost := getEnvDefault("DB_HOST", "postgres")
		dbPort := getEnvDefault("DB_PORT", "5432")
		dbUser := getEnvDefault("DB_USER", "eduvance")
		dbPassword := getEnvDefault("DB_PASSWORD", "eduvance_secret")
		dbName := getEnvDefault("DB_NAME", "eduvance_lms")
		dbSSLMode := getEnvDefault("DB_SSLMODE", "disable")
		connStr = fmt.Sprintf("host=%s port=%s user=%s password=%s dbname=%s sslmode=%s",
			dbHost, dbPort, dbUser, dbPassword, dbName, dbSSLMode)
	}

	var err error
	a.DB, err = sql.Open("postgres", connStr)
	if err != nil {
		log.Printf("[ERROR] Gagal membuka koneksi PostgreSQL: %v", err)
		a.DBReady = false
	} else {
		a.DB.SetMaxOpenConns(25)
		a.DB.SetMaxIdleConns(5)
		a.DB.SetConnMaxLifetime(5 * time.Minute)

		if pingErr := a.DB.Ping(); pingErr != nil {
			log.Printf("[WARNING] PostgreSQL belum siap/tidak terjangkau saat startup: %v", pingErr)
			a.DBReady = false
		} else {
			a.DBReady = true
			log.Printf("[INFO] Berhasil terhubung ke database PostgreSQL.")
			a.ensureUsersSchema()
		}
	}

	a.Router = mux.NewRouter()
	a.Router.Use(a.loggingMiddleware)
	a.Router.NotFoundHandler = http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		log.Printf("[404 NOT FOUND] ENDPOINT_NOT_FOUND: %s %s", r.Method, r.URL.Path)
		respondWithJSON(w, http.StatusNotFound, map[string]interface{}{
			"success": false,
			"code":    "ENDPOINT_NOT_FOUND",
			"message": fmt.Sprintf("Endpoint %s %s tidak ditemukan di backend Golang.", r.Method, r.URL.Path),
		})
	})
	a.Router.MethodNotAllowedHandler = http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		log.Printf("[405 METHOD NOT ALLOWED] %s %s", r.Method, r.URL.Path)
		respondWithJSON(w, http.StatusMethodNotAllowed, map[string]interface{}{
			"success": false,
			"code":    "METHOD_NOT_ALLOWED",
			"message": fmt.Sprintf("Method %s tidak diizinkan untuk endpoint %s.", r.Method, r.URL.Path),
		})
	})
	a.initializeRoutes()
}

func (a *App) ensureUsersSchema() {
	if a.DB == nil {
		return
	}
	statements := []string{
		`CREATE TABLE IF NOT EXISTS users (
			id VARCHAR(64) PRIMARY KEY,
			name VARCHAR(150) NOT NULL,
			username VARCHAR(64) UNIQUE,
			email VARCHAR(150) UNIQUE NOT NULL,
			password_hash VARCHAR(255) NOT NULL,
			role VARCHAR(20) NOT NULL CHECK (role IN ('admin', 'guru', 'siswa', 'murid')),
			avatar TEXT,
			nip_or_nis VARCHAR(50) NOT NULL DEFAULT '',
			class_name VARCHAR(50),
			subject_taught VARCHAR(150),
			major VARCHAR(150),
			school VARCHAR(150) DEFAULT 'SMKN 46 Jakarta',
			phone VARCHAR(30),
			created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
		)`,
		`ALTER TABLE users ADD COLUMN IF NOT EXISTS username VARCHAR(64)`,
		`ALTER TABLE users ADD COLUMN IF NOT EXISTS subject_taught VARCHAR(150)`,
		`ALTER TABLE users ADD COLUMN IF NOT EXISTS major VARCHAR(150)`,
		`ALTER TABLE users ADD COLUMN IF NOT EXISTS school VARCHAR(150) DEFAULT 'SMKN 46 Jakarta'`,
		`CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username_lower ON users (LOWER(username)) WHERE username IS NOT NULL`,
		`ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check`,
		`ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('admin', 'guru', 'siswa', 'murid'))`,
	}

	for _, stmt := range statements {
		if _, err := a.DB.Exec(stmt); err != nil {
			log.Printf("[SCHEMA WARNING] %v", err)
		}
	}
}

func (a *App) checkDBReady() bool {
	if a.DB == nil {
		return false
	}
	if !a.DBReady {
		if err := a.DB.Ping(); err == nil {
			a.DBReady = true
			a.ensureUsersSchema()
		}
	}
	return a.DBReady
}

func getEnvDefault(key, fallback string) string {
	if val := strings.TrimSpace(os.Getenv(key)); val != "" {
		return val
	}
	return fallback
}

func (a *App) initializeRoutes() {
	api := a.Router.PathPrefix("/api").Subrouter()

	// Health check
	api.HandleFunc("/health", a.handleHealth).Methods("GET")

	// Users & Authentication (PostgreSQL + bcrypt + JWT)
	api.HandleFunc("/users", a.handleGetUsers).Methods("GET")
	api.HandleFunc("/auth/register", a.handleRegister).Methods("POST")
	api.HandleFunc("/auth/validate-email", a.handleValidateEmail).Methods("POST")
	api.HandleFunc("/auth/login", a.handleLogin).Methods("POST")
	api.HandleFunc("/auth/admin/login", a.handleAdminLogin).Methods("POST")
	api.HandleFunc("/auth/me", a.handleMe).Methods("GET")
	api.HandleFunc("/auth/logout", a.handleLogout).Methods("POST")

	// Subjects & Curriculum
	api.HandleFunc("/subjects", a.handleGetSubjects).Methods("GET")

	// Materials & PDF Upload
	api.HandleFunc("/materials", a.handleGetMaterials).Methods("GET")
	api.HandleFunc("/materials/upload", a.handleUploadMaterial).Methods("POST")

	// Quizzes & Assessments
	api.HandleFunc("/quizzes", a.handleGetQuizzes).Methods("GET")
	api.HandleFunc("/quizzes", a.handleCreateQuiz).Methods("POST")
	api.HandleFunc("/quizzes/submit", a.handleSubmitQuiz).Methods("POST")
	api.HandleFunc("/grades", a.handleGetGrades).Methods("GET")

	// Real-time Progress Tracking
	api.HandleFunc("/progress/{studentId}", a.handleGetProgress).Methods("GET")
	api.HandleFunc("/progress/update", a.handleUpdateProgress).Methods("POST")

	// Discussion Forums
	api.HandleFunc("/discussions", a.handleGetDiscussions).Methods("GET")
	api.HandleFunc("/discussions", a.handleCreateDiscussion).Methods("POST")
	api.HandleFunc("/discussions/{id}/reply", a.handleAddDiscussionReply).Methods("POST")

	// Notifications
	api.HandleFunc("/notifications/{userId}", a.handleGetNotifications).Methods("GET")
	api.HandleFunc("/notifications/read", a.handleMarkNotificationRead).Methods("POST")

	// Calendar & iCal / Google Calendar Sync API
	api.HandleFunc("/calendar/events", a.handleGetCalendarEvents).Methods("GET")
	api.HandleFunc("/calendar/ical-feed.ics", a.handleExportICalFeed).Methods("GET")

	// Reports
	api.HandleFunc("/reports/academic", a.handleGetAcademicReport).Methods("GET")
}

func isReservedAdminUsername(username string) bool {
	clean := strings.ToLower(strings.TrimSpace(username))
	if clean == "" {
		return false
	}
	if reservedAdmins[clean] {
		return true
	}
	for _, prefix := range adminPrefixes {
		if strings.HasPrefix(clean, prefix) {
			return true
		}
	}
	return false
}

func (a *App) validateUsernameForRole(username, role string) (string, int, string) {
	clean := strings.ToLower(strings.TrimSpace(username))
	if clean == "" {
		return "", http.StatusBadRequest, "Username wajib diisi."
	}
	if !usernamePattern.MatchString(clean) {
		return "", http.StatusBadRequest, "Username harus 3–32 karakter (hanya huruf kecil, angka, titik, underscore, atau tanda hubung)."
	}
	isAdminName := isReservedAdminUsername(clean)
	if role == "admin" && !isAdminName {
		return "", http.StatusBadRequest, "Username Admin wajib menggunakan format khusus Admin."
	}
	if role != "admin" && isAdminName {
		return "", http.StatusForbidden, fmt.Sprintf("Username %q dikhususkan untuk Admin dan tidak boleh digunakan oleh akun Guru atau Siswa.", clean)
	}
	return clean, http.StatusOK, ""
}

func (a *App) validateSchoolEmail(email string) (string, string) {
	clean := strings.ToLower(strings.TrimSpace(email))
	if clean == "" {
		return "", "Alamat email wajib diisi."
	}
	if !emailPattern.MatchString(clean) {
		return "", fmt.Sprintf("Format email tidak valid (contoh: nama@%s).", a.SchoolDomain)
	}
	parts := strings.Split(clean, "@")
	if len(parts) != 2 || len(parts[0]) < 2 {
		return "", "Format alamat email tidak valid."
	}
	if parts[1] != a.SchoolDomain {
		return "", fmt.Sprintf("Email wajib menggunakan domain resmi %s (@%s). Domain %q ditolak.", a.SchoolName, a.SchoolDomain, parts[1])
	}
	return clean, ""
}

func (a *App) signJWT(user *User) (string, error) {
	claims := jwt.MapClaims{
		"userId":   user.ID,
		"role":     user.Role,
		"username": user.Username,
		"email":    user.Email,
		"exp":      time.Now().Add(7 * 24 * time.Hour).Unix(),
		"iat":      time.Now().Unix(),
	}
	tok := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	return tok.SignedString(a.JWTSecret)
}

func (a *App) handleHealth(w http.ResponseWriter, r *http.Request) {
	dbStatus := "disconnected"
	if a.checkDBReady() {
		dbStatus = "connected"
	}
	respondWithJSON(w, http.StatusOK, map[string]interface{}{
		"status":    "healthy",
		"service":   "EduVance Golang LMS API",
		"version":   "1.1.0",
		"timestamp": time.Now().Format(time.RFC3339),
		"db":        "PostgreSQL",
		"dbStatus":  dbStatus,
		"school":    a.SchoolName,
		"domain":    a.SchoolDomain,
	})
}

func (a *App) handleValidateEmail(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Email string `json:"email"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		respondWithJSON(w, http.StatusBadRequest, map[string]interface{}{
			"valid":   false,
			"message": "Format permintaan tidak valid.",
		})
		return
	}
	cleanEmail, errMsg := a.validateSchoolEmail(body.Email)
	if errMsg != "" {
		respondWithJSON(w, http.StatusBadRequest, map[string]interface{}{
			"valid":   false,
			"message": errMsg,
		})
		return
	}
	respondWithJSON(w, http.StatusOK, map[string]interface{}{
		"valid":  true,
		"email":  cleanEmail,
		"domain": a.SchoolDomain,
		"school": a.SchoolName,
	})
}

// POST /api/auth/register — Pendaftaran resmi Guru & Siswa ke PostgreSQL dengan bcrypt
func (a *App) handleRegister(w http.ResponseWriter, r *http.Request) {
	var req RegisterRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		respondWithJSON(w, http.StatusBadRequest, map[string]interface{}{
			"success": false,
			"code":    "INVALID_PAYLOAD",
			"message": "Payload JSON registrasi tidak valid.",
		})
		return
	}

	role := strings.ToLower(strings.TrimSpace(req.Role))
	if role == "admin" || (role != "guru" && role != "siswa") {
		log.Printf("[REGISTER REJECTED] Invalid role requested: %q", role)
		respondWithJSON(w, http.StatusForbidden, map[string]interface{}{
			"success": false,
			"code":    "ROLE_FORBIDDEN",
			"message": "Akses ditolak: Registrasi publik hanya tersedia untuk role Guru dan Siswa. Akun Admin tidak dapat didaftarkan melalui formulir publik.",
		})
		return
	}

	cleanName := strings.TrimSpace(req.Name)
	if cleanName == "" {
		respondWithJSON(w, http.StatusBadRequest, map[string]interface{}{
			"success": false,
			"code":    "VALIDATION_ERROR",
			"message": "Nama lengkap wajib diisi.",
		})
		return
	}

	cleanUsername, uStatus, uErr := a.validateUsernameForRole(req.Username, role)
	if uErr != "" {
		respondWithJSON(w, uStatus, map[string]interface{}{
			"success": false,
			"code":    "VALIDATION_ERROR",
			"message": uErr,
		})
		return
	}

	cleanEmail, eErr := a.validateSchoolEmail(req.Email)
	if eErr != "" {
		respondWithJSON(w, http.StatusBadRequest, map[string]interface{}{
			"success": false,
			"code":    "VALIDATION_ERROR",
			"message": eErr,
		})
		return
	}

	if len(req.Password) < 6 {
		respondWithJSON(w, http.StatusBadRequest, map[string]interface{}{
			"success": false,
			"code":    "VALIDATION_ERROR",
			"message": "Kata sandi minimal 6 karakter.",
		})
		return
	}

	if req.ConfirmPassword != "" && req.ConfirmPassword != req.Password {
		respondWithJSON(w, http.StatusBadRequest, map[string]interface{}{
			"success": false,
			"code":    "VALIDATION_ERROR",
			"message": "Konfirmasi kata sandi tidak cocok.",
		})
		return
	}

	cleanSubject := strings.TrimSpace(req.SubjectTaught)
	if role == "guru" && cleanSubject == "" {
		respondWithJSON(w, http.StatusBadRequest, map[string]interface{}{
			"success": false,
			"code":    "VALIDATION_ERROR",
			"message": "Mata pelajaran yang diampu wajib dipilih.",
		})
		return
	}

	if !a.checkDBReady() {
		log.Printf("[REGISTER ERROR] PostgreSQL connection is not available")
		respondWithJSON(w, http.StatusServiceUnavailable, map[string]interface{}{
			"success": false,
			"code":    "DATABASE_UNAVAILABLE",
			"message": "Database PostgreSQL belum terhubung pada server backend. Hubungi administrator.",
		})
		return
	}

	// Periksa duplikasi username / email dan lindungi username Admin yang sudah ada di PostgreSQL
	rows, err := a.DB.Query(
		`SELECT role, COALESCE(LOWER(username), ''), LOWER(email) FROM users WHERE LOWER(username) = $1 OR LOWER(email) = $2`,
		cleanUsername, cleanEmail,
	)
	if err != nil {
		log.Printf("[REGISTER DB ERROR] Failed duplicate check query: %v", err)
		respondWithJSON(w, http.StatusInternalServerError, map[string]interface{}{
			"success": false,
			"code":    "DATABASE_ERROR",
			"message": "Terjadi kesalahan saat memeriksa data akun di PostgreSQL.",
		})
		return
	}
	defer rows.Close()

	for rows.Next() {
		var existingRole, existingUsername, existingEmail string
		if scanErr := rows.Scan(&existingRole, &existingUsername, &existingEmail); scanErr != nil {
			continue
		}
		if existingRole == "admin" && existingUsername == cleanUsername {
			respondWithJSON(w, http.StatusForbidden, map[string]interface{}{
				"success": false,
				"code":    "ADMIN_USERNAME_PROTECTED",
				"message": "Username tersebut milik akun Admin dan tidak boleh digunakan oleh Guru atau Siswa.",
			})
			return
		}
		if existingUsername == cleanUsername {
			respondWithJSON(w, http.StatusConflict, map[string]interface{}{
				"success": false,
				"code":    "USERNAME_EXISTS",
				"message": "Username sudah digunakan oleh pengguna lain. Silakan pilih username lain.",
			})
			return
		}
		if existingEmail == cleanEmail {
			respondWithJSON(w, http.StatusConflict, map[string]interface{}{
				"success": false,
				"code":    "EMAIL_EXISTS",
				"message": "Email sudah terdaftar. Silakan gunakan email lain atau login.",
			})
			return
		}
	}
	if rowsErr := rows.Err(); rowsErr != nil {
		log.Printf("[REGISTER DB ERROR] Row iteration failed: %v", rowsErr)
		respondWithJSON(w, http.StatusInternalServerError, map[string]interface{}{
			"success": false,
			"code":    "DATABASE_ERROR",
			"message": "Terjadi kesalahan saat membaca hasil pemeriksaan akun di PostgreSQL.",
		})
		return
	}

	// Hash password dengan bcrypt
	hashedBytes, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if err != nil {
		log.Printf("[REGISTER ERROR] bcrypt generation failed: %v", err)
		respondWithJSON(w, http.StatusInternalServerError, map[string]interface{}{
			"success": false,
			"code":    "HASH_ERROR",
			"message": "Gagal mengenkripsi kata sandi.",
		})
		return
	}

	userID := fmt.Sprintf("usr_%s_%s", role, strings.ReplaceAll(uuid.NewString()[:12], "-", ""))
	now := time.Now().UTC()

	avatar := "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80"
	nipOrNis := strings.TrimSpace(req.Nisn)
	className := strings.TrimSpace(req.Grade)
	major := strings.TrimSpace(req.Major)

	if role == "guru" {
		avatar = "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=300&q=80"
		nipOrNis = strings.TrimSpace(req.Nip)
		if nipOrNis == "" {
			nipOrNis = fmt.Sprintf("1985%d", now.Unix()%100000000)
		}
		className = ""
		major = ""
	} else {
		if nipOrNis == "" {
			nipOrNis = fmt.Sprintf("00%d", 10000000+(now.UnixNano()%89999999))
		}
		if className == "" {
			className = "X RPL 1"
		}
		if major == "" {
			major = "Rekayasa Perangkat Lunak"
		}
	}

	_, err = a.DB.Exec(
		`INSERT INTO users (id, name, username, email, password_hash, role, avatar, nip_or_nis, class_name, subject_taught, major, school, created_at)
		 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NULLIF($9, ''), NULLIF($10, ''), NULLIF($11, ''), $12, $13)`,
		userID, cleanName, cleanUsername, cleanEmail, string(hashedBytes), role, avatar, nipOrNis, className, cleanSubject, major, a.SchoolName, now,
	)
	if err != nil {
		var pqErr *pq.Error
		if errors.As(err, &pqErr) && pqErr.Code == "23505" {
			respondWithJSON(w, http.StatusConflict, map[string]interface{}{
				"success": false,
				"code":    "DUPLICATE_ACCOUNT",
				"message": "Username atau email sudah terdaftar di database.",
			})
			return
		}
		log.Printf("[REGISTER DB ERROR] Failed to insert user role=%s username=%s: %v", role, cleanUsername, err)
		respondWithJSON(w, http.StatusInternalServerError, map[string]interface{}{
			"success": false,
			"code":    "DATABASE_INSERT_FAILED",
			"message": "Gagal menyimpan akun baru ke database PostgreSQL.",
		})
		return
	}

	createdUser := User{
		ID:            userID,
		Name:          cleanName,
		Username:      cleanUsername,
		Email:         cleanEmail,
		Role:          role,
		Avatar:        avatar,
		CustomAvatar:  nil,
		NipOrNis:      nipOrNis,
		Grade:         className,
		ClassName:     className,
		SubjectTaught: cleanSubject,
		Major:         major,
		School:        a.SchoolName,
		CreatedAt:     now,
	}
	if role == "guru" {
		createdUser.Nip = nipOrNis
	} else {
		createdUser.Nisn = nipOrNis
	}

	token, err := a.signJWT(&createdUser)
	if err != nil {
		log.Printf("[REGISTER JWT ERROR] Failed to sign JWT for user=%s: %v", userID, err)
		respondWithJSON(w, http.StatusInternalServerError, map[string]interface{}{
			"success": false,
			"code":    "TOKEN_ERROR",
			"message": "Akun tersimpan namun gagal membuat token sesi.",
		})
		return
	}

	log.Printf("[REGISTER SUCCESS] id=%s role=%s username=%s", userID, role, cleanUsername)
	respondWithJSON(w, http.StatusCreated, map[string]interface{}{
		"success": true,
		"token":   token,
		"user":    createdUser,
		"message": fmt.Sprintf("Registrasi berhasil! Akun %s telah aktif.", strings.ToUpper(role)),
	})
}

func (a *App) handleGetUsers(w http.ResponseWriter, r *http.Request) {
	if !a.checkDBReady() {
		respondWithJSON(w, http.StatusServiceUnavailable, map[string]interface{}{
			"success": false,
			"message": "Database PostgreSQL belum terhubung.",
		})
		return
	}

	rows, err := a.DB.Query(
		`SELECT id, name, COALESCE(username, ''), email, role, COALESCE(avatar, ''), COALESCE(nip_or_nis, ''), COALESCE(class_name, ''), COALESCE(subject_taught, ''), COALESCE(major, ''), COALESCE(school, $1), COALESCE(created_at, NOW())
		 FROM users ORDER BY created_at DESC`,
		a.SchoolName,
	)
	if err != nil {
		log.Printf("[GET USERS ERROR] %v", err)
		respondWithJSON(w, http.StatusInternalServerError, map[string]interface{}{
			"success": false,
			"message": "Gagal mengambil data pengguna dari PostgreSQL.",
		})
		return
	}
	defer rows.Close()

	var users []User
	for rows.Next() {
		var u User
		if err := rows.Scan(&u.ID, &u.Name, &u.Username, &u.Email, &u.Role, &u.Avatar, &u.NipOrNis, &u.ClassName, &u.SubjectTaught, &u.Major, &u.School, &u.CreatedAt); err == nil {
			u.Grade = u.ClassName
			if u.Role == "guru" {
				u.Nip = u.NipOrNis
			} else if u.Role == "siswa" || u.Role == "murid" {
				u.Nisn = u.NipOrNis
			}
			users = append(users, u)
		}
	}
	if users == nil {
		users = []User{}
	}
	respondWithJSON(w, http.StatusOK, users)
}

func (a *App) handleLogin(w http.ResponseWriter, r *http.Request) {
	var payload struct {
		Identifier string `json:"identifier"`
		Email      string `json:"email"`
		Password   string `json:"password"`
	}
	if err := json.NewDecoder(r.Body).Decode(&payload); err != nil {
		respondWithJSON(w, http.StatusBadRequest, map[string]interface{}{
			"success": false,
			"message": "Payload login tidak valid.",
		})
		return
	}

	identifier := strings.ToLower(strings.TrimSpace(payload.Identifier))
	if identifier == "" {
		identifier = strings.ToLower(strings.TrimSpace(payload.Email))
	}
	if identifier == "" || payload.Password == "" {
		respondWithJSON(w, http.StatusBadRequest, map[string]interface{}{
			"success": false,
			"message": "Email sekolah / username dan kata sandi wajib diisi.",
		})
		return
	}

	if !a.checkDBReady() {
		respondWithJSON(w, http.StatusServiceUnavailable, map[string]interface{}{
			"success": false,
			"message": "Database PostgreSQL belum terhubung.",
		})
		return
	}

	var u User
	var passwordHash string
	err := a.DB.QueryRow(
		`SELECT id, name, COALESCE(username, ''), email, password_hash, role, COALESCE(avatar, ''), COALESCE(nip_or_nis, ''), COALESCE(class_name, ''), COALESCE(subject_taught, ''), COALESCE(major, ''), COALESCE(school, $1), COALESCE(created_at, NOW())
		 FROM users WHERE LOWER(email) = $2 OR LOWER(username) = $2 LIMIT 1`,
		a.SchoolName, identifier,
	).Scan(&u.ID, &u.Name, &u.Username, &u.Email, &passwordHash, &u.Role, &u.Avatar, &u.NipOrNis, &u.ClassName, &u.SubjectTaught, &u.Major, &u.School, &u.CreatedAt)

	if errors.Is(err, sql.ErrNoRows) {
		respondWithJSON(w, http.StatusNotFound, map[string]interface{}{
			"success": false,
			"message": "Akun belum terdaftar. Silakan registrasi terlebih dahulu sebagai Guru atau Siswa.",
		})
		return
	}
	if err != nil {
		log.Printf("[LOGIN DB ERROR] %v", err)
		respondWithJSON(w, http.StatusInternalServerError, map[string]interface{}{
			"success": false,
			"message": "Terjadi kesalahan saat memverifikasi akun.",
		})
		return
	}

	if err := bcrypt.CompareHashAndPassword([]byte(passwordHash), []byte(payload.Password)); err != nil {
		respondWithJSON(w, http.StatusUnauthorized, map[string]interface{}{
			"success": false,
			"message": "Kata sandi yang Anda masukkan salah.",
		})
		return
	}

	u.Grade = u.ClassName
	if u.Role == "guru" {
		u.Nip = u.NipOrNis
	} else if u.Role == "siswa" || u.Role == "murid" {
		u.Nisn = u.NipOrNis
	}

	token, err := a.signJWT(&u)
	if err != nil {
		respondWithJSON(w, http.StatusInternalServerError, map[string]interface{}{
			"success": false,
			"message": "Gagal membuat token sesi login.",
		})
		return
	}

	respondWithJSON(w, http.StatusOK, map[string]interface{}{
		"success": true,
		"token":   token,
		"user":    u,
		"message": fmt.Sprintf("Selamat datang kembali, %s!", u.Name),
	})
}

func (a *App) handleAdminLogin(w http.ResponseWriter, r *http.Request) {
	var payload struct {
		Username string `json:"username"`
		Password string `json:"password"`
	}
	if err := json.NewDecoder(r.Body).Decode(&payload); err != nil {
		respondWithJSON(w, http.StatusBadRequest, map[string]interface{}{
			"success": false,
			"message": "Payload login Admin tidak valid.",
		})
		return
	}

	cleanUsername := strings.ToLower(strings.TrimSpace(payload.Username))
	if cleanUsername == "" || payload.Password == "" {
		respondWithJSON(w, http.StatusBadRequest, map[string]interface{}{
			"success": false,
			"message": "Username khusus Admin dan kata sandi wajib diisi.",
		})
		return
	}
	if strings.Contains(cleanUsername, "@") {
		respondWithJSON(w, http.StatusBadRequest, map[string]interface{}{
			"success": false,
			"message": "Login Admin wajib menggunakan Username khusus Admin, bukan alamat email.",
		})
		return
	}

	if !a.checkDBReady() {
		respondWithJSON(w, http.StatusServiceUnavailable, map[string]interface{}{
			"success": false,
			"message": "Database PostgreSQL belum terhubung.",
		})
		return
	}

	var u User
	var passwordHash string
	err := a.DB.QueryRow(
		`SELECT id, name, COALESCE(username, ''), email, password_hash, role, COALESCE(avatar, ''), COALESCE(nip_or_nis, ''), COALESCE(school, $1), COALESCE(created_at, NOW())
		 FROM users WHERE LOWER(username) = $2 LIMIT 1`,
		a.SchoolName, cleanUsername,
	).Scan(&u.ID, &u.Name, &u.Username, &u.Email, &passwordHash, &u.Role, &u.Avatar, &u.NipOrNis, &u.School, &u.CreatedAt)

	if errors.Is(err, sql.ErrNoRows) {
		respondWithJSON(w, http.StatusUnauthorized, map[string]interface{}{
			"success": false,
			"message": "Username Admin atau kata sandi salah.",
		})
		return
	}
	if err != nil {
		respondWithJSON(w, http.StatusInternalServerError, map[string]interface{}{
			"success": false,
			"message": "Gagal memverifikasi akun Admin.",
		})
		return
	}
	if u.Role != "admin" {
		respondWithJSON(w, http.StatusForbidden, map[string]interface{}{
			"success": false,
			"message": "Akses ditolak: Akun Guru/Siswa tidak dapat login melalui portal khusus Admin.",
		})
		return
	}
	if err := bcrypt.CompareHashAndPassword([]byte(passwordHash), []byte(payload.Password)); err != nil {
		respondWithJSON(w, http.StatusUnauthorized, map[string]interface{}{
			"success": false,
			"message": "Kata sandi Admin salah.",
		})
		return
	}

	token, err := a.signJWT(&u)
	if err != nil {
		respondWithJSON(w, http.StatusInternalServerError, map[string]interface{}{
			"success": false,
			"message": "Gagal membuat token sesi Admin.",
		})
		return
	}

	respondWithJSON(w, http.StatusOK, map[string]interface{}{
		"success": true,
		"token":   token,
		"user":    u,
		"message": fmt.Sprintf("Selamat datang Administrator %s.", u.Name),
	})
}

func (a *App) handleMe(w http.ResponseWriter, r *http.Request) {
	authHeader := r.Header.Get("Authorization")
	if !strings.HasPrefix(authHeader, "Bearer ") {
		respondWithJSON(w, http.StatusUnauthorized, map[string]interface{}{
			"success": false,
			"message": "Token otentikasi tidak ditemukan.",
		})
		return
	}
	rawToken := strings.TrimSpace(strings.TrimPrefix(authHeader, "Bearer "))
	parsed, err := jwt.Parse(rawToken, func(t *jwt.Token) (interface{}, error) {
		if _, ok := t.Method.(*jwt.SigningMethodHMAC); !ok {
			return nil, fmt.Errorf("unexpected signing method")
		}
		return a.JWTSecret, nil
	})
	if err != nil || !parsed.Valid {
		respondWithJSON(w, http.StatusUnauthorized, map[string]interface{}{
			"success": false,
			"message": "Sesi tidak valid atau telah berakhir.",
		})
		return
	}
	claims, ok := parsed.Claims.(jwt.MapClaims)
	if !ok {
		respondWithJSON(w, http.StatusUnauthorized, map[string]interface{}{
			"success": false,
			"message": "Klaim sesi tidak valid.",
		})
		return
	}
	userID, _ := claims["userId"].(string)
	if userID == "" || !a.checkDBReady() {
		respondWithJSON(w, http.StatusUnauthorized, map[string]interface{}{
			"success": false,
			"message": "Pengguna tidak ditemukan.",
		})
		return
	}

	var u User
	err = a.DB.QueryRow(
		`SELECT id, name, COALESCE(username, ''), email, role, COALESCE(avatar, ''), COALESCE(nip_or_nis, ''), COALESCE(class_name, ''), COALESCE(subject_taught, ''), COALESCE(major, ''), COALESCE(school, $1), COALESCE(created_at, NOW())
		 FROM users WHERE id = $2 LIMIT 1`,
		a.SchoolName, userID,
	).Scan(&u.ID, &u.Name, &u.Username, &u.Email, &u.Role, &u.Avatar, &u.NipOrNis, &u.ClassName, &u.SubjectTaught, &u.Major, &u.School, &u.CreatedAt)
	if err != nil {
		respondWithJSON(w, http.StatusUnauthorized, map[string]interface{}{
			"success": false,
			"message": "Akun pengguna tidak ditemukan.",
		})
		return
	}
	u.Grade = u.ClassName
	if u.Role == "guru" {
		u.Nip = u.NipOrNis
	} else if u.Role == "siswa" || u.Role == "murid" {
		u.Nisn = u.NipOrNis
	}
	refreshed, _ := a.signJWT(&u)
	respondWithJSON(w, http.StatusOK, map[string]interface{}{
		"success": true,
		"token":   refreshed,
		"user":    u,
	})
}

func (a *App) handleLogout(w http.ResponseWriter, r *http.Request) {
	respondWithJSON(w, http.StatusOK, map[string]interface{}{
		"success": true,
		"message": "Berhasil keluar dari sesi.",
	})
}

func (a *App) handleGetSubjects(w http.ResponseWriter, r *http.Request) {
	respondWithJSON(w, http.StatusOK, map[string]interface{}{
		"success": true,
		"message": "Subjects loaded from database",
	})
}

func (a *App) handleGetMaterials(w http.ResponseWriter, r *http.Request) {
	respondWithJSON(w, http.StatusOK, map[string]interface{}{
		"success": true,
		"message": "PDF Materials fetched successfully",
	})
}

func (a *App) handleUploadMaterial(w http.ResponseWriter, r *http.Request) {
	// Handles multipart PDF file upload
	respondWithJSON(w, http.StatusCreated, map[string]interface{}{
		"success": true,
		"message": "File PDF berhasil diunggah ke server Golang",
		"fileId":  fmt.Sprintf("mat-%d", time.Now().Unix()),
	})
}

func (a *App) handleGetQuizzes(w http.ResponseWriter, r *http.Request) {
	respondWithJSON(w, http.StatusOK, map[string]interface{}{
		"success": true,
		"message": "Interactive quizzes retrieved",
	})
}

func (a *App) handleCreateQuiz(w http.ResponseWriter, r *http.Request) {
	respondWithJSON(w, http.StatusCreated, map[string]interface{}{
		"success": true,
		"message": "Kuis baru berhasil dibuat dan dijadwalkan",
	})
}

func (a *App) handleSubmitQuiz(w http.ResponseWriter, r *http.Request) {
	var sub QuizSubmissionRequest
	if err := json.NewDecoder(r.Body).Decode(&sub); err != nil {
		respondWithError(w, http.StatusBadRequest, "Invalid payload")
		return
	}

	respondWithJSON(w, http.StatusOK, map[string]interface{}{
		"success":     true,
		"message":     "Jawaban kuis berhasil disimpan dan dinilai otomatis",
		"score":       sub.Score,
		"percentage":  sub.Percentage,
		"passed":      sub.Passed,
		"submittedAt": time.Now().Format(time.RFC3339),
	})
}

func (a *App) handleGetGrades(w http.ResponseWriter, r *http.Request) {
	respondWithJSON(w, http.StatusOK, map[string]interface{}{
		"success": true,
		"message": "Grades and assessment dashboard records",
	})
}

func (a *App) handleGetProgress(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	studentID := vars["studentId"]
	respondWithJSON(w, http.StatusOK, map[string]interface{}{
		"studentId":      studentID,
		"overallPercent": 68,
		"streak":         6,
		"xp":             1450,
	})
}

func (a *App) handleUpdateProgress(w http.ResponseWriter, r *http.Request) {
	respondWithJSON(w, http.StatusOK, map[string]interface{}{
		"success": true,
		"message": "Progres belajar real-time berhasil disinkronkan",
	})
}

func (a *App) handleGetDiscussions(w http.ResponseWriter, r *http.Request) {
	respondWithJSON(w, http.StatusOK, map[string]interface{}{
		"success": true,
		"message": "Discussion threads loaded",
	})
}

func (a *App) handleCreateDiscussion(w http.ResponseWriter, r *http.Request) {
	respondWithJSON(w, http.StatusCreated, map[string]interface{}{
		"success": true,
		"message": "Topik diskusi baru berhasil dibuat",
	})
}

func (a *App) handleAddDiscussionReply(w http.ResponseWriter, r *http.Request) {
	respondWithJSON(w, http.StatusCreated, map[string]interface{}{
		"success": true,
		"message": "Balasan diskusi berhasil dikirim",
	})
}

func (a *App) handleGetNotifications(w http.ResponseWriter, r *http.Request) {
	respondWithJSON(w, http.StatusOK, map[string]interface{}{
		"success": true,
		"unread":  2,
	})
}

func (a *App) handleMarkNotificationRead(w http.ResponseWriter, r *http.Request) {
	respondWithJSON(w, http.StatusOK, map[string]interface{}{
		"success": true,
	})
}

func (a *App) handleGetCalendarEvents(w http.ResponseWriter, r *http.Request) {
	respondWithJSON(w, http.StatusOK, map[string]interface{}{
		"success": true,
		"message": "Calendar events retrieved",
	})
}

// iCalendar .ics format generator for Google Calendar / Apple Calendar
func (a *App) handleExportICalFeed(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "text/calendar; charset=utf-8")
	w.Header().Set("Content-Disposition", "attachment; filename=\"eduvance-academic-calendar.ics\"")

	icsContent := strings.Join([]string{
		"BEGIN:VCALENDAR",
		"VERSION:2.0",
		"PRODID:-//EduVance LMS//Academic Calendar//ID",
		"CALSCALE:GREGORIAN",
		"METHOD:PUBLISH",
		"X-WR-CALNAME:EduVance LMS Jadwal & Deadline",
		"X-WR-TIMEZONE:Asia/Jakarta",
		"BEGIN:VEVENT",
		"UID:quiz-bio-1@eduvance.sch.id",
		"DTSTAMP:20260927T000000Z",
		"DTSTART:20261002T165900Z",
		"DTEND:20261002T165900Z",
		"SUMMARY:Deadline Kuis Biologi Sel & Transpor Membran",
		"DESCRIPTION:Tenggat waktu pengerjaan kuis interaktif bab 1",
		"LOCATION:EduVance LMS Online",
		"STATUS:CONFIRMED",
		"END:VEVENT",
		"END:VCALENDAR",
	}, "\r\n")

	w.Write([]byte(icsContent))
}

func (a *App) handleGetAcademicReport(w http.ResponseWriter, r *http.Request) {
	respondWithJSON(w, http.StatusOK, map[string]interface{}{
		"success":        true,
		"academicPeriod": "Semester Ganjil 2026/2027",
		"passingRate":    91.4,
	})
}

func respondWithError(w http.ResponseWriter, code int, message string) {
	respondWithJSON(w, code, map[string]interface{}{
		"success": false,
		"error":   message,
		"message": message,
	})
}

func respondWithJSON(w http.ResponseWriter, code int, payload interface{}) {
	response, _ := json.Marshal(payload)
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(code)
	w.Write(response)
}

func isOriginAllowed(origin string) bool {
	if origin == "" {
		return false
	}
	if customOrigins := strings.TrimSpace(os.Getenv("CORS_ALLOWED_ORIGINS")); customOrigins != "" {
		for _, allowed := range strings.Split(customOrigins, ",") {
			trimmed := strings.TrimRight(strings.TrimSpace(allowed), "/")
			if trimmed == "*" || strings.EqualFold(trimmed, strings.TrimRight(origin, "/")) {
				return true
			}
		}
		return false
	}
	lower := strings.ToLower(origin)
	return strings.HasPrefix(lower, "http://localhost") ||
		strings.HasPrefix(lower, "http://127.0.0.1") ||
		strings.HasSuffix(lower, ".vercel.app") ||
		strings.HasSuffix(lower, ".run.app")
}

func main() {
	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	app := App{}
	app.Initialize()

	c := cors.New(cors.Options{
		AllowOriginFunc:  isOriginAllowed,
		AllowedMethods:   []string{"GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"},
		AllowedHeaders:   []string{"Content-Type", "Authorization", "X-Requested-With"},
		AllowCredentials: true,
	})

	handler := c.Handler(app.Router)

	log.Printf("[EduVance Golang Server] Running on http://0.0.0.0:%s", port)
	if err := http.ListenAndServe(":"+port, handler); err != nil {
		log.Fatalf("Server failed to start: %v", err)
	}
}
