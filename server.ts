import express, { NextFunction, Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import crypto from 'crypto';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Robust port detection: CLI flag > APP_PORT > standard fallback 3000 (never 8080 which is reserved for nginx)
const portArgIndex = process.argv.indexOf('--port');
const cliPort = portArgIndex !== -1 && process.argv[portArgIndex + 1] ? Number(process.argv[portArgIndex + 1]) : null;
const PORT = cliPort || (process.env.APP_PORT ? Number(process.env.APP_PORT) : (process.env.PORT && process.env.PORT !== '8080' ? Number(process.env.PORT) : 3000));

const app = express();
app.use(express.json({ limit: '10mb' }));

const SCHOOL_NAME = (process.env.SCHOOL_NAME || 'SMKN 46 Jakarta').trim().replace(/SMK Negeri 46 Jakarta/gi, 'SMKN 46 Jakarta');
const SCHOOL_DOMAIN = (process.env.SCHOOL_DOMAIN || 'smkn46jkt.sch.id').trim().toLowerCase().replace(/^@+/, '') || 'smkn46jkt.sch.id';
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

const ALLOWED_WEEKDAYS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'] as const;
type Weekday = (typeof ALLOWED_WEEKDAYS)[number];

const RESERVED_ADMIN_USERNAMES = new Set([
  'admin',
  'administrator',
  'superadmin',
  'root',
  'sysadmin',
  'adm',
  'operator',
  'staffadmin',
]);
const ADMIN_USERNAME_PREFIXES = ['admin.', 'admin_', 'admin-', 'adm.', 'adm_', 'adm-'] as const;

type UserRole = 'admin' | 'guru' | 'siswa';

interface StoredUser {
  id: string;
  name: string;
  username: string;
  email: string;
  passwordHash: string;
  avatar: string;
  customAvatar?: string | null;
  role: UserRole;
  createdAt: string;
  grade?: string;
  major?: string;
  school?: string;
  nisn?: string;
  streakDays?: number;
  totalStudyHours?: number;
  completedTasksCount?: number;
  pomodoroSessionsCount?: number;
  subjectTaught?: string;
  nip?: string;
  phone?: string;
  accessLevel?: string;
  notificationsEnabled: {
    email: boolean;
    deadlineReminder: boolean;
    scheduleAlert: boolean;
    schoolInfo: boolean;
  };
}

interface StoredSchedule {
  id: string;
  subject: string;
  teacher: string;
  day: string;
  startTime: string;
  endTime: string;
  room: string;
  color: string;
  grade?: string;
  notes?: string;
  createdBy?: string;
}

interface DatabaseSchema {
  users: StoredUser[];
  schedules: StoredSchedule[];
}

// Pre-hashed initial seed for existing primary Admin account (usr_admin_001) without plaintext password literal
const SEED_ADMIN_SCRYPT_HASH =
  'scrypt$schoolhub_adm_seed_salt_46jkt$8f8dfa6a02c6949fda6012e3c9b1a9c369ad2da53c14a7ea7fb804ca427781d8bb12f979ca721f0bac1ad160113724e53fb159d5d84625f563cba7428aa4e014';

const DATA_DIR = path.resolve(__dirname, '.data');
const DB_FILE = path.resolve(DATA_DIR, 'schoolhub-db.json');

const CURRENT_LEGACY_SALT = 'smkn46jkt_schoolhub_2026_sec_salt!';
const PREV_LEGACY_SALT_B64 = 'c21rbjFqa3Rfc2Nob29saHViXzIwMjZfc2VjX3NhbHQh';

const computeLegacyHash = (plainPassword: string, salt: string): string => {
  const input = plainPassword + salt;
  let hash1 = 0x811c9dc5;
  let hash2 = 0x55aa55aa;

  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    hash1 ^= code;
    hash1 = (hash1 * 16777619) >>> 0;
    hash2 = ((hash2 << 5) - hash2 + code) >>> 0;
  }

  return `sh_sec_${hash1.toString(16).padStart(8, '0')}${hash2.toString(16).padStart(8, '0')}`;
};

const hashPasswordScrypt = (plainPassword: string): string => {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plainPassword, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
};

const verifyStoredPassword = (plainPassword: string, storedHash?: string): boolean => {
  if (!storedHash || !plainPassword) return false;

  if (storedHash.startsWith('scrypt$')) {
    const parts = storedHash.split('$');
    if (parts.length !== 3) return false;
    const [, salt, expectedHex] = parts;
    const derived = crypto.scryptSync(plainPassword, salt, 64);
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(derived, expectedBuf);
  }

  if (computeLegacyHash(plainPassword, CURRENT_LEGACY_SALT) === storedHash) {
    return true;
  }

  try {
    const prevSalt = Buffer.from(PREV_LEGACY_SALT_B64, 'base64').toString('utf8');
    if (computeLegacyHash(plainPassword, prevSalt) === storedHash) {
      return true;
    }
  } catch {
    // ignore
  }

  return false;
};

const defaultSeedAdmin: StoredUser = {
  id: 'usr_admin_001',
  name: 'Pak Ahmad Surya, S.Pd',
  username: 'admin.ahmad',
  email: 'admin@schoolhub.sch.id',
  passwordHash: SEED_ADMIN_SCRYPT_HASH,
  avatar: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=300&q=80',
  customAvatar: null,
  role: 'admin',
  createdAt: '2024-01-01T08:00:00.000Z',
  accessLevel: 'Super Administrator',
  school: SCHOOL_NAME,
  notificationsEnabled: {
    email: true,
    deadlineReminder: true,
    scheduleAlert: true,
    schoolInfo: true,
  },
};

const defaultSeedSchedules: StoredSchedule[] = [
  {
    id: 'sch_sen_1',
    day: 'Senin',
    startTime: '07:00',
    endTime: '07:45',
    subject: 'Upacara Bendera',
    teacher: 'Kepala Sekolah & Tim Kesiswaan',
    room: 'Lapangan Utama',
    color: 'slate',
    notes: 'Seragam putih abu-abu lengkap dengan dasi dan topi.',
  },
  {
    id: 'sch_sen_2',
    day: 'Senin',
    startTime: '08:00',
    endTime: '09:30',
    subject: 'Pemrograman Web',
    teacher: 'Pak Budi Hartono, S.Kom',
    room: 'Lab Komputer 2',
    color: 'blue',
    notes: 'Bawa laptop sendiri atau gunakan PC Lab no. urut absen.',
  },
  {
    id: 'sch_sen_3',
    day: 'Senin',
    startTime: '09:45',
    endTime: '11:15',
    subject: 'Bahasa Inggris',
    teacher: 'Ibu Ratna Dewi, M.Pd',
    room: 'Ruang Teori 302',
    color: 'purple',
    notes: 'Presentasi percakapan simulasi wawancara kerja.',
  },
  {
    id: 'sch_sen_4',
    day: 'Senin',
    startTime: '11:30',
    endTime: '13:00',
    subject: 'Matematika Terapan',
    teacher: 'Pak Hendra Kusuma, M.Si',
    room: 'Ruang Teori 302',
    color: 'emerald',
    notes: 'Kuis Bab 2: Matriks dan Determinan.',
  },
  {
    id: 'sch_sel_1',
    day: 'Selasa',
    startTime: '07:30',
    endTime: '10:00',
    subject: 'Basis Data',
    teacher: 'Ibu Siti Rahmawati, M.Kom',
    room: 'Lab Komputer 1',
    color: 'amber',
    notes: 'Praktik DDL & DML PostgreSQL dan indexing tabel.',
  },
  {
    id: 'sch_sel_2',
    day: 'Selasa',
    startTime: '10:15',
    endTime: '12:30',
    subject: 'Pemrograman Berorientasi Objek',
    teacher: 'Pak Deni Ardiansyah, S.T',
    room: 'Lab Software',
    color: 'indigo',
    notes: 'Implementasi konsep Polymorphism & Interface.',
  },
  {
    id: 'sch_rab_1',
    day: 'Rabu',
    startTime: '07:30',
    endTime: '09:45',
    subject: 'Produk Kreatif & Kewirausahaan',
    teacher: 'Ibu Sri Wahyuni, S.E',
    room: 'Ruang Teori 302',
    color: 'rose',
    notes: 'Evaluasi business plan startup digital kelompok.',
  },
  {
    id: 'sch_rab_2',
    day: 'Rabu',
    startTime: '10:00',
    endTime: '12:00',
    subject: 'Bahasa Indonesia',
    teacher: 'Pak Joko Prasetyo, M.Pd',
    room: 'Ruang Teori 302',
    color: 'cyan',
    notes: 'Teknik penulisan laporan ilmiah hasil riset.',
  },
  {
    id: 'sch_kam_1',
    day: 'Kamis',
    startTime: '07:30',
    endTime: '10:00',
    subject: 'Pemodelan Perangkat Lunak',
    teacher: 'Pak Budi Hartono, S.Kom',
    room: 'Lab Komputer 2',
    color: 'purple',
    notes: 'Diagram Use Case, Activity Diagram, dan Sequence Diagram.',
  },
  {
    id: 'sch_kam_2',
    day: 'Kamis',
    startTime: '10:15',
    endTime: '12:00',
    subject: 'Pendidikan Agama & Budi Pekerti',
    teacher: 'Ustadz Ahmad Fauzi, S.Pd.I',
    room: 'Masjid Sekolah / R. Agama',
    color: 'emerald',
  },
  {
    id: 'sch_jum_1',
    day: 'Jumat',
    startTime: '07:00',
    endTime: '08:30',
    subject: 'Senam Pagi & Literasi',
    teacher: 'Guru PJOK & Tim Kesiswaan',
    room: 'Halaman Olahraga',
    color: 'cyan',
  },
  {
    id: 'sch_jum_2',
    day: 'Jumat',
    startTime: '08:45',
    endTime: '11:00',
    subject: 'Pendidikan Pancasila',
    teacher: 'Ibu Mega Suryani, S.Pd',
    room: 'Ruang Teori 302',
    color: 'amber',
  },
];

const ensureDbInitialized = (): DatabaseSchema => {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_FILE)) {
    const initialData: DatabaseSchema = {
      users: [defaultSeedAdmin],
      schedules: defaultSeedSchedules,
    };
    fs.writeFileSync(DB_FILE, JSON.stringify(initialData, null, 2), 'utf8');
    return initialData;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
    const users = Array.isArray(parsed.users) ? parsed.users : [defaultSeedAdmin];
    if (!users.some((u) => u.id === 'usr_admin_001' || u.role === 'admin')) {
      users.unshift(defaultSeedAdmin);
    }
    const schedules = Array.isArray(parsed.schedules) ? parsed.schedules : defaultSeedSchedules;
    return { users, schedules };
  } catch {
    const fallback: DatabaseSchema = {
      users: [defaultSeedAdmin],
      schedules: defaultSeedSchedules,
    };
    fs.writeFileSync(DB_FILE, JSON.stringify(fallback, null, 2), 'utf8');
    return fallback;
  }
};

let dbState: DatabaseSchema = ensureDbInitialized();

const persistDb = () => {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(DB_FILE, JSON.stringify(dbState, null, 2), 'utf8');
};

const sanitizeUser = (user: StoredUser) => {
  const { passwordHash: _removed, ...safeUser } = user;
  return safeUser;
};

const isReservedAdminUsername = (username: string): boolean => {
  const clean = username.trim().toLowerCase();
  if (!clean) return false;
  if (RESERVED_ADMIN_USERNAMES.has(clean)) return true;
  return ADMIN_USERNAME_PREFIXES.some((prefix) => clean.startsWith(prefix));
};

const validateBackendUsernameForRole = (
  username: unknown,
  role: UserRole
): { isValid: boolean; cleanUsername: string; error?: string } => {
  if (typeof username !== 'string' || !username.trim()) {
    return { isValid: false, cleanUsername: '', error: 'Username wajib diisi.' };
  }
  const cleanUsername = username.trim().toLowerCase();
  if (!/^[a-z0-9._-]{3,32}$/.test(cleanUsername)) {
    return {
      isValid: false,
      cleanUsername,
      error: 'Username harus 3–32 karakter (hanya huruf kecil, angka, titik, underscore, atau tanda hubung).',
    };
  }
  const isAdminPattern = isReservedAdminUsername(cleanUsername);
  if (role === 'admin' && !isAdminPattern) {
    return {
      isValid: false,
      cleanUsername,
      error: 'Username Admin wajib menggunakan format khusus Admin (diawali admin., admin_, admin-, adm., adm_, atau adm-).',
    };
  }
  if (role !== 'admin' && isAdminPattern) {
    return {
      isValid: false,
      cleanUsername,
      error: `Username "${cleanUsername}" dikhususkan untuk Admin dan tidak boleh digunakan oleh akun Guru atau Siswa.`,
    };
  }
  return { isValid: true, cleanUsername };
};

const validateBackendSchoolEmail = (email: string): { isValid: boolean; cleanEmail: string; error?: string } => {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail) {
    return { isValid: false, cleanEmail, error: 'Alamat email wajib diisi.' };
  }
  const generalEmailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  if (!generalEmailRegex.test(cleanEmail)) {
    return {
      isValid: false,
      cleanEmail,
      error: `Format email tidak valid (contoh: nama@${SCHOOL_DOMAIN}).`,
    };
  }
  const parts = cleanEmail.split('@');
  if (parts.length !== 2 || parts[0].length < 2) {
    return { isValid: false, cleanEmail, error: 'Format alamat email tidak valid.' };
  }
  const [, domainPart] = parts;
  if (domainPart !== SCHOOL_DOMAIN) {
    return {
      isValid: false,
      cleanEmail,
      error: `Email wajib menggunakan domain resmi ${SCHOOL_NAME} (@${SCHOOL_DOMAIN}). Domain "${domainPart}" ditolak.`,
    };
  }
  return { isValid: true, cleanEmail };
};

const isAllowedWeekday = (day: unknown): day is Weekday => {
  return typeof day === 'string' && (ALLOWED_WEEKDAYS as readonly string[]).includes(day);
};

const canManageScheduleBackend = (user: StoredUser, schedule?: StoredSchedule): boolean => {
  if (user.role === 'admin') return true;
  if (user.role !== 'guru') return false;
  if (!schedule) return true;
  if (schedule.createdBy && schedule.createdBy === user.id) return true;
  const teacherLower = (schedule.teacher || '').trim().toLowerCase();
  const userNameLower = (user.name || '').trim().toLowerCase();
  if (userNameLower && teacherLower && (teacherLower === userNameLower || teacherLower.includes(userNameLower))) {
    return true;
  }
  if (
    user.subjectTaught &&
    schedule.subject &&
    schedule.subject.trim().toLowerCase() === user.subjectTaught.trim().toLowerCase()
  ) {
    return true;
  }
  return false;
};

// Token signing & verification (HMAC-SHA256)
interface SessionTokenPayload {
  userId: string;
  role: UserRole;
  username: string;
  exp: number;
}

const signAuthToken = (user: StoredUser): string => {
  const payload: SessionTokenPayload = {
    userId: user.id,
    role: user.role,
    username: user.username,
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000, // 7 days
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
};

const verifyAuthToken = (token?: string): SessionTokenPayload | null => {
  if (!token || !token.includes('.')) return null;
  const [encoded, sig] = token.split('.');
  if (!encoded || !sig) return null;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionTokenPayload;
    if (!payload.userId || !payload.role || Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
};

interface AuthenticatedRequest extends Request {
  authUser?: StoredUser;
}

const requireAuth = (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const payload = verifyAuthToken(token);
  if (!payload) {
    res.status(401).json({ success: false, message: 'Sesi otentikasi tidak valid atau telah berakhir. Silakan login kembali.' });
    return;
  }
  const user = dbState.users.find((u) => u.id === payload.userId);
  if (!user || user.role !== payload.role) {
    res.status(401).json({ success: false, message: 'Akun pengguna tidak ditemukan atau hak akses berubah.' });
    return;
  }
  req.authUser = user;
  next();
};

const requireAdminAuth = (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
  requireAuth(req, res, () => {
    if (!req.authUser || req.authUser.role !== 'admin') {
      res.status(403).json({
        success: false,
        message: 'Akses ditolak: Hanya Administrator terotorisasi yang dapat mengakses fitur ini.',
      });
      return;
    }
    next();
  });
};

// Health check endpoint
app.get('/health', (_req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'schoolhub-server',
    school: SCHOOL_NAME,
    emailDomain: `@${SCHOOL_DOMAIN}`,
    allowedScheduleDays: ALLOWED_WEEKDAYS,
    port: PORT,
  });
});

// Non-destructive client-server sync on startup (preserves existing accounts, passwords & legacy weekend schedules)
app.post('/api/sync/bootstrap', (req: Request, res: Response): void => {
  try {
    const { accounts = [], schedules = [] } = req.body || {};
    let changed = false;

    if (Array.isArray(accounts)) {
      for (const acc of accounts) {
        if (!acc || typeof acc.id !== 'string' || typeof acc.username !== 'string' || typeof acc.email !== 'string') {
          continue;
        }
        const exists = dbState.users.some(
          (u) =>
            u.id === acc.id ||
            u.username.toLowerCase() === acc.username.trim().toLowerCase() ||
            u.email.toLowerCase() === acc.email.trim().toLowerCase()
        );
        if (exists) continue;

        // Protect admin namespace against non-admin sync injection
        const role: UserRole = acc.role === 'admin' || acc.role === 'guru' || acc.role === 'siswa' ? acc.role : 'siswa';
        const cleanUsername = acc.username.trim().toLowerCase();
        if (role !== 'admin' && isReservedAdminUsername(cleanUsername)) {
          continue;
        }
        if (role === 'admin') {
          // Do not auto-seed unknown admins from unauthenticated bootstrap payloads
          continue;
        }

        let passwordHash = '';
        if (typeof acc.password === 'string' && acc.password.trim()) {
          if (acc.password.startsWith('scrypt$') || acc.password.startsWith('sh_sec_')) {
            passwordHash = acc.password;
          } else {
            passwordHash = hashPasswordScrypt(acc.password);
          }
        } else {
          passwordHash = hashPasswordScrypt(crypto.randomBytes(12).toString('hex'));
        }

        dbState.users.push({
          id: acc.id,
          name: String(acc.name || cleanUsername),
          username: cleanUsername,
          email: acc.email.trim().toLowerCase(),
          passwordHash,
          avatar: String(acc.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80'),
          customAvatar: acc.customAvatar || null,
          role,
          createdAt: acc.createdAt || new Date().toISOString(),
          grade: acc.grade,
          major: acc.major,
          school: acc.school || SCHOOL_NAME,
          nisn: acc.nisn,
          streakDays: acc.streakDays,
          totalStudyHours: acc.totalStudyHours,
          completedTasksCount: acc.completedTasksCount,
          pomodoroSessionsCount: acc.pomodoroSessionsCount,
          subjectTaught: acc.subjectTaught,
          nip: acc.nip,
          phone: acc.phone,
          notificationsEnabled: acc.notificationsEnabled || {
            email: true,
            deadlineReminder: true,
            scheduleAlert: true,
            schoolInfo: true,
          },
        });
        changed = true;
      }
    }

    if (Array.isArray(schedules)) {
      for (const sch of schedules) {
        if (!sch || typeof sch.id !== 'string' || typeof sch.subject !== 'string' || typeof sch.day !== 'string') {
          continue;
        }
        const exists = dbState.schedules.some((s) => s.id === sch.id);
        if (!exists) {
          // Preserve existing user schedules (including any legacy Sabtu/Minggu items) without deletion
          dbState.schedules.push({
            id: sch.id,
            subject: sch.subject,
            teacher: String(sch.teacher || ''),
            day: sch.day,
            startTime: String(sch.startTime || '08:00'),
            endTime: String(sch.endTime || '09:30'),
            room: String(sch.room || 'Ruang Teori'),
            color: String(sch.color || 'amber'),
            grade: sch.grade,
            notes: sch.notes,
            createdBy: sch.createdBy,
          });
          changed = true;
        }
      }
    }

    if (changed) {
      persistDb();
    }

    res.json({
      success: true,
      schedules: dbState.schedules,
    });
  } catch (err) {
    console.error('Error in bootstrap sync:', err);
    res.status(500).json({ success: false, message: 'Gagal menyinkronkan data server.' });
  }
});

// API Endpoint: Verify official school email domain (@smkn46jkt.sch.id)
app.post('/api/auth/validate-email', (req: Request, res: Response): void => {
  const { email } = req.body || {};
  if (!email || typeof email !== 'string') {
    res.status(400).json({ valid: false, message: 'Alamat email wajib diisi.' });
    return;
  }
  const check = validateBackendSchoolEmail(email);
  if (!check.isValid) {
    res.status(400).json({ valid: false, message: check.error });
    return;
  }
  res.json({
    valid: true,
    email: check.cleanEmail,
    domain: SCHOOL_DOMAIN,
    school: SCHOOL_NAME,
  });
});

// API Endpoint: Dedicated Admin Login (Username Admin + Password ONLY)
app.post('/api/auth/admin/login', (req: Request, res: Response): void => {
  const { username, password } = req.body || {};
  if (!username || typeof username !== 'string' || !password || typeof password !== 'string') {
    res.status(400).json({
      success: false,
      message: 'Username khusus Admin dan kata sandi wajib diisi.',
    });
    return;
  }

  const cleanUsername = username.trim().toLowerCase();
  if (cleanUsername.includes('@')) {
    res.status(400).json({
      success: false,
      message: 'Login Admin wajib menggunakan Username khusus Admin, bukan alamat email.',
    });
    return;
  }

  const user = dbState.users.find((u) => u.username.toLowerCase() === cleanUsername);
  if (!user) {
    res.status(401).json({
      success: false,
      message: 'Username Admin atau kata sandi salah.',
    });
    return;
  }

  if (user.role !== 'admin') {
    res.status(403).json({
      success: false,
      message: 'Akses ditolak: Akun Guru/Siswa tidak dapat login melalui portal khusus Admin.',
    });
    return;
  }

  if (!verifyStoredPassword(password, user.passwordHash)) {
    res.status(401).json({
      success: false,
      message: 'Kata sandi Admin salah.',
    });
    return;
  }

  // Upgrade legacy hash to scrypt silently if needed without altering user's password
  if (!user.passwordHash.startsWith('scrypt$')) {
    user.passwordHash = hashPasswordScrypt(password);
    persistDb();
  }

  const token = signAuthToken(user);
  res.json({
    success: true,
    token,
    user: sanitizeUser(user),
    message: `Selamat datang Administrator ${user.name}.`,
  });
});

// API Endpoint: Guru & Siswa Login (Admin accounts rejected here to enforce strict separation)
app.post('/api/auth/login', (req: Request, res: Response): void => {
  const { identifier, password } = req.body || {};
  if (!identifier || typeof identifier !== 'string' || !password || typeof password !== 'string') {
    res.status(400).json({
      success: false,
      message: 'Email sekolah / username dan kata sandi wajib diisi.',
    });
    return;
  }

  const cleanId = identifier.trim().toLowerCase();

  const user = dbState.users.find(
    (u) => u.email.toLowerCase() === cleanId || u.username.toLowerCase() === cleanId
  );

  if (!user) {
    res.status(404).json({
      success: false,
      message: 'Akun belum terdaftar. Silakan registrasi terlebih dahulu sebagai Guru atau Siswa.',
    });
    return;
  }

  if (!verifyStoredPassword(password, user.passwordHash)) {
    res.status(401).json({
      success: false,
      message: 'Kata sandi yang Anda masukkan salah.',
    });
    return;
  }

  if (!user.passwordHash.startsWith('scrypt$')) {
    user.passwordHash = hashPasswordScrypt(password);
    persistDb();
  }

  const token = signAuthToken(user);
  res.json({
    success: true,
    token,
    user: sanitizeUser(user),
    message: `Selamat datang kembali, ${user.name}!`,
  });
});

// API Endpoint: Public Registration (Guru & Siswa ONLY — Admin registration strictly forbidden)
app.post('/api/auth/register', (req: Request, res: Response): void => {
  const { name, username, email, password, role, grade, major, subjectTaught, nisn, nip } = req.body || {};

  if (role === 'admin' || (role !== 'guru' && role !== 'siswa')) {
    res.status(403).json({
      success: false,
      message: 'Akses ditolak: Registrasi publik hanya tersedia untuk role Guru dan Siswa. Akun Admin tidak dapat didaftarkan melalui formulir publik.',
    });
    return;
  }

  if (!name || typeof name !== 'string' || !name.trim()) {
    res.status(400).json({ success: false, message: 'Nama lengkap wajib diisi.' });
    return;
  }

  const usernameCheck = validateBackendUsernameForRole(username, role);
  if (!usernameCheck.isValid) {
    res.status(403).json({ success: false, message: usernameCheck.error });
    return;
  }

  if (typeof email !== 'string') {
    res.status(400).json({ success: false, message: 'Alamat email wajib diisi.' });
    return;
  }
  const emailCheck = validateBackendSchoolEmail(email);
  if (!emailCheck.isValid) {
    res.status(400).json({ success: false, message: emailCheck.error });
    return;
  }

  if (!password || typeof password !== 'string' || password.length < 6) {
    res.status(400).json({ success: false, message: 'Kata sandi minimal 6 karakter.' });
    return;
  }

  // Prevent collision with any existing username (especially Admin usernames) or email
  const adminCollision = dbState.users.some(
    (u) => u.role === 'admin' && u.username.toLowerCase() === usernameCheck.cleanUsername
  );
  if (adminCollision) {
    res.status(403).json({
      success: false,
      message: 'Username tersebut milik akun Admin dan tidak boleh digunakan oleh Guru atau Siswa.',
    });
    return;
  }

  const usernameExists = dbState.users.some(
    (u) => u.username.toLowerCase() === usernameCheck.cleanUsername
  );
  if (usernameExists) {
    res.status(409).json({
      success: false,
      message: 'Username sudah digunakan oleh pengguna lain. Silakan pilih username lain.',
    });
    return;
  }

  const emailExists = dbState.users.some(
    (u) => u.email.toLowerCase() === emailCheck.cleanEmail
  );
  if (emailExists) {
    res.status(409).json({
      success: false,
      message: 'Email sudah terdaftar. Silakan gunakan email lain atau login.',
    });
    return;
  }

  const validRole: 'guru' | 'siswa' = role;

  const defaultAvatars: Record<'guru' | 'siswa', string> = {
    siswa: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80',
    guru: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=300&q=80',
  };

  const newUser: StoredUser = {
    id: `usr_${validRole}_${Date.now()}`,
    name: name.trim(),
    username: usernameCheck.cleanUsername,
    email: emailCheck.cleanEmail,
    passwordHash: hashPasswordScrypt(password),
    avatar: defaultAvatars[validRole],
    customAvatar: null,
    role: validRole,
    createdAt: new Date().toISOString(),
    grade: role === 'siswa' ? (typeof grade === 'string' && grade.trim() ? grade.trim() : 'X RPL 1') : undefined,
    major: role === 'siswa' ? (typeof major === 'string' && major.trim() ? major.trim() : 'Rekayasa Perangkat Lunak') : undefined,
    school: SCHOOL_NAME,
    nisn: role === 'siswa' ? (nisn || `00${Math.floor(10000000 + Math.random() * 90000000)}`) : undefined,
    streakDays: role === 'siswa' ? 1 : undefined,
    totalStudyHours: role === 'siswa' ? 0 : undefined,
    completedTasksCount: 0,
    pomodoroSessionsCount: 0,
    subjectTaught: role === 'guru' && typeof subjectTaught === 'string' ? subjectTaught.trim() : undefined,
    nip: role === 'guru' ? nip : undefined,
    notificationsEnabled: {
      email: true,
      deadlineReminder: true,
      scheduleAlert: true,
      schoolInfo: true,
    },
  };

  dbState.users.push(newUser);
  persistDb();

  const token = signAuthToken(newUser);
  res.status(201).json({
    success: true,
    token,
    user: sanitizeUser(newUser),
    message: `Registrasi berhasil! Akun ${role.toUpperCase()} telah aktif.`,
  });
});

// API Endpoint: Authenticated Profile Update (Prevents role escalation & Admin username hijacking)
app.put('/api/auth/profile', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  const user = req.authUser!;
  const body = req.body || {};

  // Reject attempts to change own role
  if (body.role !== undefined && body.role !== user.role) {
    res.status(403).json({
      success: false,
      message: 'Akses ditolak: Anda tidak diperbolehkan mengubah role akun Anda sendiri.',
    });
    return;
  }

  let nextUsername = user.username;
  if (typeof body.username === 'string' && body.username.trim().toLowerCase() !== user.username.toLowerCase()) {
    const usernameCheck = validateBackendUsernameForRole(body.username, user.role);
    if (!usernameCheck.isValid) {
      res.status(400).json({ success: false, message: usernameCheck.error });
      return;
    }
    const collision = dbState.users.some(
      (u) => u.id !== user.id && u.username.toLowerCase() === usernameCheck.cleanUsername
    );
    if (collision) {
      res.status(409).json({ success: false, message: 'Username tersebut sudah digunakan oleh akun lain.' });
      return;
    }
    nextUsername = usernameCheck.cleanUsername;
  }

  let nextEmail = user.email;
  if (typeof body.email === 'string' && body.email.trim().toLowerCase() !== user.email.toLowerCase()) {
    const emailCheck = validateBackendSchoolEmail(body.email);
    if (!emailCheck.isValid) {
      res.status(400).json({ success: false, message: emailCheck.error });
      return;
    }
    const duplicateEmail = dbState.users.some(
      (u) => u.id !== user.id && u.email.toLowerCase() === emailCheck.cleanEmail
    );
    if (duplicateEmail) {
      res.status(409).json({ success: false, message: 'Email tersebut sudah digunakan oleh akun lain.' });
      return;
    }
    nextEmail = emailCheck.cleanEmail;
  }

  user.name = typeof body.name === 'string' && body.name.trim() ? body.name.trim() : user.name;
  user.username = nextUsername;
  user.email = nextEmail;
  if (typeof body.school === 'string' && body.school.trim()) {
    user.school = body.school.trim();
  }
  if (typeof body.avatar === 'string' && body.avatar.trim()) {
    user.avatar = body.avatar.trim();
  }
  if (user.role === 'siswa') {
    if (typeof body.grade === 'string') user.grade = body.grade.trim();
    if (typeof body.major === 'string') user.major = body.major.trim();
    if (typeof body.nisn === 'string') user.nisn = body.nisn.trim();
  }
  if (user.role === 'guru') {
    if (typeof body.subjectTaught === 'string') user.subjectTaught = body.subjectTaught.trim();
  }

  persistDb();
  res.json({
    success: true,
    user: sanitizeUser(user),
    message: 'Profil berhasil diperbarui.',
  });
});

// API Endpoint: Authenticated Change Password
app.post('/api/auth/change-password', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  const user = req.authUser!;
  const { newPassword } = req.body || {};

  if (!newPassword || typeof newPassword !== 'string' || newPassword.length < 6) {
    res.status(400).json({ success: false, message: 'Kata sandi baru minimal 6 karakter.' });
    return;
  }

  user.passwordHash = hashPasswordScrypt(newPassword);
  persistDb();
  res.json({ success: true, message: 'Kata sandi berhasil diperbarui dengan aman!' });
});

// API Endpoint: Verify Authenticated Session & Role
app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  res.json({
    success: true,
    user: sanitizeUser(req.authUser!),
  });
});

// API Endpoint: Admin-Only Account Management (Create Admin / Guru / Siswa securely)
app.get('/api/admin/accounts', requireAdminAuth, (_req: AuthenticatedRequest, res: Response): void => {
  res.json({
    success: true,
    accounts: dbState.users.map(sanitizeUser),
  });
});

app.post('/api/admin/accounts', requireAdminAuth, (req: AuthenticatedRequest, res: Response): void => {
  const { name, username, email, password, role, grade, major, subjectTaught, accessLevel } = req.body || {};

  if (role !== 'admin' && role !== 'guru' && role !== 'siswa') {
    res.status(400).json({ success: false, message: 'Role akun tidak valid.' });
    return;
  }

  if (!name || typeof name !== 'string' || !name.trim()) {
    res.status(400).json({ success: false, message: 'Nama lengkap wajib diisi.' });
    return;
  }

  const usernameCheck = validateBackendUsernameForRole(username, role);
  if (!usernameCheck.isValid) {
    res.status(400).json({ success: false, message: usernameCheck.error });
    return;
  }

  if (typeof email !== 'string' || !email.trim()) {
    res.status(400).json({ success: false, message: 'Email wajib diisi.' });
    return;
  }

  const emailCheck = validateBackendSchoolEmail(email);
  if (!emailCheck.isValid) {
    res.status(400).json({ success: false, message: emailCheck.error });
    return;
  }

  if (!password || typeof password !== 'string' || password.length < 6) {
    res.status(400).json({ success: false, message: 'Kata sandi minimal 6 karakter.' });
    return;
  }

  const usernameCollision = dbState.users.some(
    (u) => u.username.toLowerCase() === usernameCheck.cleanUsername
  );
  if (usernameCollision) {
    res.status(409).json({ success: false, message: 'Username sudah terdaftar di sistem.' });
    return;
  }

  const emailCollision = dbState.users.some(
    (u) => u.email.toLowerCase() === emailCheck.cleanEmail
  );
  if (emailCollision) {
    res.status(409).json({ success: false, message: 'Email sudah terdaftar di sistem.' });
    return;
  }

  const validRole: UserRole = role;

  const defaultAvatars: Record<UserRole, string> = {
    siswa: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80',
    guru: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=300&q=80',
    admin: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=300&q=80',
  };

  const newUser: StoredUser = {
    id: `usr_${validRole}_${Date.now()}`,
    name: name.trim(),
    username: usernameCheck.cleanUsername,
    email: emailCheck.cleanEmail,
    passwordHash: hashPasswordScrypt(password),
    avatar: defaultAvatars[validRole],
    customAvatar: null,
    role: validRole,
    createdAt: new Date().toISOString(),
    grade: role === 'siswa' ? (typeof grade === 'string' && grade.trim() ? grade.trim() : 'XII RPL 1') : undefined,
    major: role === 'siswa' ? (typeof major === 'string' && major.trim() ? major.trim() : 'Rekayasa Perangkat Lunak') : undefined,
    school: SCHOOL_NAME,
    nisn: role === 'siswa' ? `00${Math.floor(10000000 + Math.random() * 90000000)}` : undefined,
    streakDays: role === 'siswa' ? 1 : undefined,
    totalStudyHours: role === 'siswa' ? 0 : undefined,
    completedTasksCount: 0,
    pomodoroSessionsCount: 0,
    subjectTaught: role === 'guru' ? (typeof subjectTaught === 'string' && subjectTaught.trim() ? subjectTaught.trim() : 'Pemrograman Web') : undefined,
    nip: role === 'guru' ? `1985${Math.floor(10000000000000 + Math.random() * 90000000000000)}` : undefined,
    accessLevel: role === 'admin' ? (typeof accessLevel === 'string' && accessLevel.trim() ? accessLevel.trim() : 'Administrator Sekolah') : undefined,
    notificationsEnabled: {
      email: true,
      deadlineReminder: true,
      scheduleAlert: true,
      schoolInfo: true,
    },
  };

  dbState.users.push(newUser);
  persistDb();

  res.status(201).json({
    success: true,
    user: sanitizeUser(newUser),
    message: `Akun ${role.toUpperCase()} "${newUser.name}" (@${newUser.username}) berhasil dibuat oleh Admin.`,
  });
});

app.delete('/api/admin/accounts/:id', requireAdminAuth, (req: AuthenticatedRequest, res: Response): void => {
  const targetId = req.params.id;
  if (targetId === req.authUser!.id || targetId === 'usr_admin_001' || targetId === 'adm_schoolhub_01') {
    res.status(403).json({
      success: false,
      message: 'Akun Admin utama dan akun yang sedang aktif dilindungi dari penghapusan.',
    });
    return;
  }

  const idx = dbState.users.findIndex((u) => u.id === targetId);
  if (idx === -1) {
    res.status(404).json({ success: false, message: 'Akun pengguna tidak ditemukan.' });
    return;
  }

  dbState.users.splice(idx, 1);
  persistDb();
  res.json({ success: true, message: 'Akun pengguna berhasil dihapus.' });
});

app.post('/api/admin/accounts/bulk-delete', requireAdminAuth, (req: AuthenticatedRequest, res: Response): void => {
  const { ids } = req.body || {};
  if (!Array.isArray(ids) || ids.length === 0) {
    res.status(400).json({ success: false, message: 'Daftar ID akun wajib diisi.' });
    return;
  }
  const protectedIds = new Set([req.authUser!.id, 'usr_admin_001', 'adm_schoolhub_01']);
  const deleteSet = new Set(ids.filter((id: unknown): id is string => typeof id === 'string' && !protectedIds.has(id)));
  const beforeCount = dbState.users.length;
  dbState.users = dbState.users.filter((u) => !deleteSet.has(u.id));
  const deletedCount = beforeCount - dbState.users.length;
  if (deletedCount > 0) persistDb();
  res.json({ success: true, deletedCount, message: `Berhasil menghapus ${deletedCount} akun.` });
});

// =========================================================
// SCHEDULES API (Senin-Jumat strictly enforced on create/update)
// =========================================================
app.get('/api/schedules', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  const user = req.authUser!;
  if (user.role === 'siswa') {
    const studentGrade = user.grade || 'XII RPL 1';
    const filtered = dbState.schedules.filter(
      (s) => !s.grade || s.grade === 'Semua Kelas' || s.grade === studentGrade
    );
    res.json({ success: true, schedules: filtered });
    return;
  }
  res.json({ success: true, schedules: dbState.schedules });
});

app.post('/api/schedules', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  const user = req.authUser!;
  if (user.role === 'siswa') {
    res.status(403).json({
      success: false,
      message: 'Akses ditolak: Siswa hanya dapat melihat jadwal kelas dan tidak diizinkan menambah jadwal.',
    });
    return;
  }

  const { day, subject, teacher, startTime, endTime, room, color, grade, notes } = req.body || {};

  if (!isAllowedWeekday(day)) {
    res.status(400).json({
      success: false,
      message: 'Jadwal hanya diperbolehkan untuk hari Senin sampai Jumat. Hari Sabtu dan Minggu tidak diizinkan.',
    });
    return;
  }

  if (!subject || typeof subject !== 'string' || !subject.trim() || !room || typeof room !== 'string' || !room.trim()) {
    res.status(400).json({ success: false, message: 'Mata pelajaran dan ruangan wajib diisi.' });
    return;
  }

  if (typeof startTime !== 'string' || typeof endTime !== 'string' || !startTime || !endTime || startTime >= endTime) {
    res.status(400).json({ success: false, message: 'Jam mulai harus lebih awal daripada jam selesai.' });
    return;
  }

  const effectiveTeacher =
    user.role === 'guru'
      ? (typeof teacher === 'string' && teacher.trim() ? teacher.trim() : user.name)
      : (typeof teacher === 'string' && teacher.trim() ? teacher.trim() : '');

  if (!effectiveTeacher) {
    res.status(400).json({ success: false, message: 'Nama guru pengampu wajib diisi.' });
    return;
  }

  if (
    user.role === 'guru' &&
    !canManageScheduleBackend(user, {
      id: '',
      subject: subject.trim(),
      teacher: effectiveTeacher,
      day,
      startTime,
      endTime,
      room: room.trim(),
      color: String(color || 'amber'),
      createdBy: user.id,
    })
  ) {
    res.status(403).json({
      success: false,
      message: 'Guru hanya dapat menambahkan jadwal mengajar sesuai nama atau mata pelajaran yang diampunya.',
    });
    return;
  }

  const newSchedule: StoredSchedule = {
    id: `sch_${Date.now()}`,
    day,
    subject: subject.trim(),
    teacher: effectiveTeacher,
    startTime,
    endTime,
    room: room.trim(),
    color: String(color || 'amber'),
    grade: typeof grade === 'string' && grade.trim() ? grade.trim() : 'Semua Kelas',
    notes: typeof notes === 'string' && notes.trim() ? notes.trim() : undefined,
    createdBy: user.id,
  };

  dbState.schedules.push(newSchedule);
  persistDb();

  res.status(201).json({
    success: true,
    schedule: newSchedule,
    message: `Jadwal "${newSchedule.subject}" (${newSchedule.day}) berhasil ditambahkan.`,
  });
});

app.put('/api/schedules/:id', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  const user = req.authUser!;
  if (user.role === 'siswa') {
    res.status(403).json({
      success: false,
      message: 'Akses ditolak: Siswa tidak diizinkan mengubah jadwal.',
    });
    return;
  }

  const schedule = dbState.schedules.find((s) => s.id === req.params.id);
  if (!schedule) {
    res.status(404).json({ success: false, message: 'Jadwal tidak ditemukan.' });
    return;
  }

  if (!canManageScheduleBackend(user, schedule)) {
    res.status(403).json({
      success: false,
      message: 'Akses ditolak: Anda hanya dapat mengubah jadwal mengajar yang sesuai dengan kewenangan Anda.',
    });
    return;
  }

  const { day, subject, teacher, startTime, endTime, room, color, grade, notes } = req.body || {};
  const nextDay = day !== undefined ? day : schedule.day;

  if (!isAllowedWeekday(nextDay)) {
    res.status(400).json({
      success: false,
      message: 'Jadwal hanya diperbolehkan untuk hari Senin sampai Jumat. Hari Sabtu dan Minggu tidak diizinkan.',
    });
    return;
  }

  const nextStart = typeof startTime === 'string' && startTime ? startTime : schedule.startTime;
  const nextEnd = typeof endTime === 'string' && endTime ? endTime : schedule.endTime;
  if (nextStart >= nextEnd) {
    res.status(400).json({ success: false, message: 'Jam mulai harus lebih awal daripada jam selesai.' });
    return;
  }

  schedule.day = nextDay;
  if (typeof subject === 'string' && subject.trim()) schedule.subject = subject.trim();
  if (typeof teacher === 'string' && teacher.trim()) schedule.teacher = teacher.trim();
  schedule.startTime = nextStart;
  schedule.endTime = nextEnd;
  if (typeof room === 'string' && room.trim()) schedule.room = room.trim();
  if (typeof color === 'string' && color.trim()) schedule.color = color.trim();
  if (typeof grade === 'string' && grade.trim()) schedule.grade = grade.trim();
  if (notes !== undefined) schedule.notes = typeof notes === 'string' && notes.trim() ? notes.trim() : undefined;

  persistDb();

  res.json({
    success: true,
    schedule,
    message: 'Jadwal pelajaran berhasil diperbarui.',
  });
});

app.delete('/api/schedules/:id', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  const user = req.authUser!;
  if (user.role === 'siswa') {
    res.status(403).json({
      success: false,
      message: 'Akses ditolak: Siswa tidak diizinkan menghapus jadwal.',
    });
    return;
  }

  const idx = dbState.schedules.findIndex((s) => s.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ success: false, message: 'Jadwal tidak ditemukan.' });
    return;
  }

  const target = dbState.schedules[idx];
  if (!canManageScheduleBackend(user, target)) {
    res.status(403).json({
      success: false,
      message: 'Akses ditolak: Anda hanya dapat menghapus jadwal mengajar yang sesuai dengan kewenangan Anda.',
    });
    return;
  }

  dbState.schedules.splice(idx, 1);
  persistDb();

  res.json({
    success: true,
    message: `Jadwal "${target.subject}" berhasil dihapus.`,
  });
});

// =========================================================
// PASSWORD RESET FLOW
// =========================================================
interface ResetTokenRecord {
  token: string;
  email: string;
  expiresAt: number;
  used: boolean;
}

const resetTokenStore = new Map<string, ResetTokenRecord>();

app.post('/api/auth/forgot-password', (req: Request, res: Response): void => {
  try {
    const { email } = req.body || {};
    if (!email || typeof email !== 'string') {
      res.status(400).json({ success: false, message: 'Alamat email wajib diisi.' });
      return;
    }

    const emailCheck = validateBackendSchoolEmail(email);
    if (!emailCheck.isValid) {
      res.status(400).json({
        success: false,
        message: emailCheck.error || `Email wajib menggunakan domain resmi @${SCHOOL_DOMAIN}.`,
      });
      return;
    }

    const cleanEmail = emailCheck.cleanEmail;
    const token = crypto.randomBytes(32).toString('hex');
    const expiresInMinutes = 15;
    const expiresAt = Date.now() + expiresInMinutes * 60 * 1000;

    resetTokenStore.set(token, {
      token,
      email: cleanEmail,
      expiresAt,
      used: false,
    });

    const isSmtpConfigured = Boolean(
      process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS
    );

    const protocol = req.headers['x-forwarded-proto'] || req.protocol || 'http';
    const host = req.get('host') || `localhost:${PORT}`;
    const resetUrl = `${protocol}://${host}/?reset_token=${token}`;

    if (isSmtpConfigured) {
      res.json({
        success: true,
        emailServiceConfigured: true,
        message: `Jika email ${SCHOOL_NAME} terdaftar, tautan pemulihan kata sandi telah dikirimkan ke kotak masuk email Anda.`,
        expiresInMinutes,
      });
    } else {
      res.json({
        success: true,
        emailServiceConfigured: false,
        message: `Tautan pemulihan kata sandi aman ${SCHOOL_NAME} telah berhasil dibuat.`,
        resetToken: token,
        resetUrl,
        expiresInMinutes,
        configGuide:
          `Layanan email SMTP belum dikonfigurasi di server ${SCHOOL_NAME}. Untuk mengirimkan email sungguhan ke alamat @${SCHOOL_DOMAIN}, konfigurasikan SMTP_HOST, SMTP_PORT, SMTP_USER, dan SMTP_PASS di environment server. Untuk pengujian, gunakan token atau tautan reset yang disediakan.`,
      });
    }
  } catch (err) {
    console.error('Error in forgot-password endpoint:', err);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan sistem saat memproses permintaan.' });
  }
});

app.post('/api/auth/verify-reset-token', (req: Request, res: Response): void => {
  const { token } = req.body || {};
  if (!token || typeof token !== 'string') {
    res.status(400).json({ valid: false, message: 'Token reset tidak valid.' });
    return;
  }

  const record = resetTokenStore.get(token);
  if (!record) {
    res.status(404).json({ valid: false, message: 'Tautan reset tidak ditemukan atau sudah tidak berlaku.' });
    return;
  }

  if (record.used) {
    res.status(400).json({ valid: false, message: 'Tautan reset ini sudah pernah digunakan sebelumnya (hanya berlaku sekali pakai).' });
    return;
  }

  if (Date.now() > record.expiresAt) {
    resetTokenStore.delete(token);
    res.status(400).json({ valid: false, message: 'Tautan reset telah kadaluarsa (melewati batas 15 menit). Silakan minta tautan baru.' });
    return;
  }

  res.json({
    valid: true,
    email: record.email,
    expiresAt: record.expiresAt,
  });
});

app.post('/api/auth/reset-password', (req: Request, res: Response): void => {
  const { token, newPassword } = req.body || {};
  if (!token || !newPassword) {
    res.status(400).json({ success: false, message: 'Token dan kata sandi baru wajib diisi.' });
    return;
  }

  if (typeof newPassword !== 'string' || newPassword.length < 6) {
    res.status(400).json({ success: false, message: 'Kata sandi minimal 6 karakter.' });
    return;
  }

  const record = resetTokenStore.get(token);
  if (!record) {
    res.status(404).json({ success: false, message: 'Token reset tidak valid atau tidak ditemukan.' });
    return;
  }

  if (record.used) {
    res.status(400).json({ success: false, message: 'Token reset ini sudah pernah digunakan.' });
    return;
  }

  if (Date.now() > record.expiresAt) {
    resetTokenStore.delete(token);
    res.status(400).json({ success: false, message: 'Token reset telah kadaluarsa.' });
    return;
  }

  // Mark token as used immediately (single-use only)
  record.used = true;
  resetTokenStore.set(token, record);

  const user = dbState.users.find((u) => u.email.toLowerCase() === record.email.toLowerCase());
  if (user) {
    user.passwordHash = hashPasswordScrypt(newPassword);
    persistDb();
  }

  res.json({
    success: true,
    email: record.email,
    message: 'Kata sandi Anda berhasil diperbarui. Silakan login kembali dengan kata sandi baru.',
  });
});

async function startServer() {
  const isProduction = process.env.NODE_ENV === 'production';

  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(Number(PORT), '0.0.0.0', () => {
    console.log(`SchoolHub server is running on http://localhost:${PORT}`);
  });
}

startServer();
