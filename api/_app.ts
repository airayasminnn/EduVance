import express, { NextFunction, Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import crypto from 'crypto';
import http from 'http';
import bcrypt from 'bcryptjs';

export const IS_SERVERLESS = Boolean(
  process.env.VERCEL ||
  process.env.VERCEL_ENV ||
  process.env.VERCEL_URL ||
  process.env.AWS_LAMBDA_FUNCTION_NAME ||
  process.env.LAMBDA_TASK_ROOT
);

const getRuntimeDirname = (): string => {
  try {
    if (typeof import.meta !== 'undefined' && import.meta.url) {
      return path.dirname(fileURLToPath(import.meta.url));
    }
  } catch {
    // fallback when compiled to CommonJS in serverless environments
  }
  return process.cwd();
};

const __dirname = getRuntimeDirname();
const ROOT_DIR = path.basename(__dirname) === 'api' ? path.resolve(__dirname, '..') : __dirname;

const DATA_DIR = IS_SERVERLESS
  ? path.join('/tmp', 'schoolhub-data')
  : path.resolve(ROOT_DIR, '.data');
const DB_FILE = path.resolve(DATA_DIR, 'schoolhub-db.json');

// Robust port detection: CLI flag > APP_PORT > standard fallback 3000 (never 8080 which is reserved for nginx)
const portArgIndex = process.argv.indexOf('--port');
const cliPort = portArgIndex !== -1 && process.argv[portArgIndex + 1] ? Number(process.argv[portArgIndex + 1]) : null;
const PORT = cliPort || (process.env.APP_PORT ? Number(process.env.APP_PORT) : (process.env.PORT && process.env.PORT !== '8080' ? Number(process.env.PORT) : 3000));

const app = express();

const isOriginAllowedServer = (origin: string, reqHost?: string): boolean => {
  if (!origin) return false;
  const cleanOrigin = origin.trim().replace(/\/+$/, '');
  const lower = cleanOrigin.toLowerCase();

  // Always allow same-host origin
  if (reqHost) {
    try {
      const originHost = new URL(cleanOrigin).host.toLowerCase();
      if (originHost === reqHost.toLowerCase()) return true;
    } catch {
      // ignore invalid origin URL
    }
  }

  // Always allow local dev, Vercel deployments, and AI Studio preview origins
  if (
    lower.startsWith('http://localhost') ||
    lower.startsWith('http://127.0.0.1') ||
    lower.endsWith('.vercel.app') ||
    lower.endsWith('.run.app')
  ) {
    return true;
  }

  const customOrigins = (process.env.CORS_ALLOWED_ORIGINS || '')
    .trim()
    .replace(/^["']+|["']+$/g, '');
  if (customOrigins) {
    return customOrigins.split(',').some((item) => {
      const trimmed = item.trim().replace(/^["']+|["']+$/g, '').replace(/\/+$/, '');
      return trimmed !== '*' && trimmed.toLowerCase() === lower;
    });
  }

  return false;
};

app.use((req: Request, res: Response, next: NextFunction) => {
  // Normalize trailing slash on /api/... without 301 redirect (prevents POST -> GET downgrade)
  if (req.url && req.url.length > 1) {
    const qIdx = req.url.indexOf('?');
    const pathPart = qIdx >= 0 ? req.url.slice(0, qIdx) : req.url;
    const queryPart = qIdx >= 0 ? req.url.slice(qIdx) : '';
    if (pathPart.startsWith('/api/') && pathPart.endsWith('/')) {
      req.url = `${pathPart.replace(/\/+$/, '')}${queryPart}`;
    }
  }

  const origin = req.headers.origin;
  const reqHost = typeof req.headers.host === 'string' ? req.headers.host : undefined;
  if (origin && isOriginAllowedServer(origin, reqHost)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
  }
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
});

app.use((req, _res, next) => {
  try {
    const body = (req as { body?: unknown }).body;
    if (
      body !== undefined &&
      body !== null &&
      typeof body === 'object' &&
      !Buffer.isBuffer(body) &&
      !(req as { _body?: boolean })._body
    ) {
      (req as { _body?: boolean })._body = true;
    }
  } catch {
    // Vercel's lazy req.body getter can throw on malformed payloads; let express.json handle/report cleanly
  }
  next();
});
app.use(express.json({ limit: '15mb' }));

const cleanEnvVal = (val: string | undefined): string =>
  (val || '').trim().replace(/^["']+|["']+$/g, '').trim();

const SCHOOL_NAME = (cleanEnvVal(process.env.SCHOOL_NAME) || 'SMKN 46 Jakarta').replace(/SMK Negeri 46 Jakarta/gi, 'SMKN 46 Jakarta');
const SCHOOL_DOMAIN = cleanEnvVal(process.env.SCHOOL_DOMAIN).toLowerCase().replace(/^@+/, '') || 'smkn46jkt.sch.id';
const SESSION_SECRET_FILE = path.resolve(DATA_DIR, '.session_secret');
const ENV_SESSION_SECRET = cleanEnvVal(process.env.SESSION_SECRET || process.env.JWT_SECRET);
const loadOrCreateSessionSecret = (): string => {
  if (ENV_SESSION_SECRET) return ENV_SESSION_SECRET;
  if (IS_SERVERLESS) {
    return crypto.randomBytes(32).toString('hex');
  }
  try {
    const dir = path.dirname(SESSION_SECRET_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    if (fs.existsSync(SESSION_SECRET_FILE)) {
      const existing = fs.readFileSync(SESSION_SECRET_FILE, 'utf8').trim();
      if (existing.length >= 32) return existing;
    }
    const fresh = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(SESSION_SECRET_FILE, fresh, { encoding: 'utf8', mode: 0o600 });
    return fresh;
  } catch {
    return crypto.randomBytes(32).toString('hex');
  }
};
let SESSION_SECRET = loadOrCreateSessionSecret();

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

interface StoredTask {
  id: string;
  title: string;
  description: string;
  subject: string;
  deadline: string;
  priority: 'low' | 'medium' | 'high';
  status: 'pending' | 'completed';
  createdAt: string;
  updatedAt?: string;
  completedAt?: string;
  createdBy: string;
  creatorName: string;
  creatorRole: UserRole;
  targetGrade?: string;
  completedByStudentIds?: string[];
  clientRequestId?: string;
}

interface StoredNotification {
  id: string;
  recipientId: string;
  title: string;
  message: string;
  type: 'deadline' | 'schedule' | 'reminder' | 'announcement' | 'task_new' | 'task_updated';
  timestamp: string;
  isRead: boolean;
  relatedId?: string;
  taskTitle?: string;
  subject?: string;
  teacherName?: string;
  deadline?: string;
}

interface StoredSubmission {
  id: string;
  taskId: string;
  taskTitle: string;
  studentId: string;
  studentName: string;
  studentGrade: string;
  submittedAt: string;
  status: 'submitted' | 'late' | 'revision' | 'graded';
  file: {
    name: string;
    size: number;
    type: string;
    dataBase64?: string;
  };
  notes?: string;
  grade?: number;
  feedback?: string;
  gradedBy?: string;
  gradedAt?: string;
}

interface StoredNote {
  id: string;
  title: string;
  content: string;
  subject: string;
  categoryId: string;
  categoryName: string;
  isPinned: boolean;
  createdAt: string;
  updatedAt: string;
  colorTag: string;
  authorId: string;
  authorName: string;
  authorRole: UserRole;
}

interface DatabaseSchema {
  users: StoredUser[];
  schedules: StoredSchedule[];
  tasks: StoredTask[];
  notifications: StoredNotification[];
  submissions: StoredSubmission[];
  notes: StoredNote[];
}

// Pre-hashed initial seed for existing primary Admin account (usr_admin_001) without plaintext password literal
const SEED_ADMIN_SCRYPT_HASH =
  'scrypt$schoolhub_adm_seed_salt_46jkt$8f8dfa6a02c6949fda6012e3c9b1a9c369ad2da53c14a7ea7fb804ca427781d8bb12f979ca721f0bac1ad160113724e53fb159d5d84625f563cba7428aa4e014';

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
  return bcrypt.hashSync(plainPassword, 10);
};

const verifyStoredPassword = (plainPassword: string, storedHash?: string): boolean => {
  if (!storedHash || !plainPassword) return false;

  if (storedHash.startsWith('$2a$') || storedHash.startsWith('$2b$') || storedHash.startsWith('$2y$')) {
    try {
      return bcrypt.compareSync(plainPassword, storedHash);
    } catch {
      return false;
    }
  }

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

const defaultSeedNotes: StoredNote[] = [
  {
    id: 'not_01',
    title: 'Ringkasan Sintaks SQL JOIN & Subquery',
    subject: 'Basis Data',
    categoryId: 'cat_02',
    categoryName: 'Praktikum & Lab Coding',
    content: `Jenis-jenis JOIN penting di PostgreSQL & MySQL:
1. INNER JOIN: Mengambil baris yang cocok di kedua tabel.
2. LEFT JOIN: Mengambil semua baris tabel kiri + yang cocok di kanan.
3. RIGHT JOIN: Mengambil semua baris tabel kanan.
4. FULL OUTER JOIN: Gabungan baris kiri dan kanan.

Tips Query:
Gunakan index pada kolom Foreign Key untuk mempercepat query JOIN dengan data > 10.000 baris. Selalu gunakan alias tabel (e.g. SELECT u.name, t.title FROM users u JOIN tasks t ON u.id = t.user_id).`,
    isPinned: true,
    createdAt: '2026-08-10T08:00:00.000Z',
    updatedAt: '2026-08-12T08:00:00.000Z',
    colorTag: 'blue',
    authorId: 'usr_admin_001',
    authorName: 'Materi Resmi Sekolah',
    authorRole: 'admin',
  },
  {
    id: 'not_02',
    title: 'Rumus Cepat Matriks 2x2 & Sifat Determinan',
    subject: 'Matematika Terapan',
    categoryId: 'cat_03',
    categoryName: 'Rumus & Kaidah Cepat',
    content: `Determinan Matriks A = [[a, b], [c, d]]:
det(A) = (a * d) - (b * c)

Invers Matriks A^(-1):
(1 / det(A)) * [[d, -b], [-c, a]]
Syarat matriks memiliki invers: det(A) != 0 (Matriks non-singular).

Sifat Determinan:
- det(A * B) = det(A) * det(B)
- det(A^T) = det(A)
- det(A^(-1)) = 1 / det(A)`,
    isPinned: true,
    createdAt: '2026-08-09T08:00:00.000Z',
    updatedAt: '2026-08-11T08:00:00.000Z',
    colorTag: 'emerald',
    authorId: 'usr_admin_001',
    authorName: 'Materi Resmi Sekolah',
    authorRole: 'admin',
  },
  {
    id: 'not_03',
    title: 'Daftar Kosakata Formal Technical Interview (English)',
    subject: 'Bahasa Inggris',
    categoryId: 'cat_01',
    categoryName: 'Ringkasan Ujian',
    content: `Kata Kunci Utama:
- "Collaborate effectively in cross-functional teams"
- "Proficient in developing responsive single-page web applications"
- "Troubleshoot and debug production-level codebase"
- "Continuous improvement and eager to learn modern frameworks"

Contoh Jawaban:
"I pride myself on writing clean, modular code following SOLID principles. In my vocational projects, I designed normalized databases and developed RESTful APIs."`,
    isPinned: false,
    createdAt: '2026-08-08T08:00:00.000Z',
    updatedAt: '2026-08-10T08:00:00.000Z',
    colorTag: 'purple',
    authorId: 'usr_admin_001',
    authorName: 'Materi Resmi Sekolah',
    authorRole: 'admin',
  },
  {
    id: 'not_04',
    title: 'Aturan Validasi REST API HTTP Status Codes',
    subject: 'Pemrograman Web',
    categoryId: 'cat_02',
    categoryName: 'Praktikum & Lab Coding',
    content: `Status code yang wajib digunakan:
- 200 OK: Request sukses mengambil atau memperbarui data.
- 201 Created: Resource baru berhasil dibuat (e.g. POST /api/tasks).
- 400 Bad Request: Input data dari siswa tidak valid / ada kolom kosong.
- 401 Unauthorized: Pengguna belum login atau token JWT expired.
- 403 Forbidden: Siswa mencoba mengakses menu admin/guru tanpa izin.
- 404 Not Found: Data yang dicari tidak ada di database.
- 500 Internal Server Error: Bug atau kendala server / database mati.`,
    isPinned: false,
    createdAt: '2026-08-07T08:00:00.000Z',
    updatedAt: '2026-08-09T08:00:00.000Z',
    colorTag: 'blue',
    authorId: 'usr_admin_001',
    authorName: 'Materi Resmi Sekolah',
    authorRole: 'admin',
  },
];

const ensureDbInitialized = (): DatabaseSchema => {
  const initialData: DatabaseSchema = {
    users: [defaultSeedAdmin],
    schedules: defaultSeedSchedules,
    tasks: [],
    notifications: [],
    submissions: [],
    notes: [...defaultSeedNotes],
  };

  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(DB_FILE)) {
      fs.writeFileSync(DB_FILE, JSON.stringify(initialData, null, 2), 'utf8');
      return initialData;
    }
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
    const users = Array.isArray(parsed.users) ? parsed.users : [defaultSeedAdmin];
    if (!users.some((u) => u.id === 'usr_admin_001' || u.role === 'admin')) {
      users.unshift(defaultSeedAdmin);
    }
    const schedules = Array.isArray(parsed.schedules) ? parsed.schedules : defaultSeedSchedules;
    const tasks = Array.isArray(parsed.tasks) ? parsed.tasks : [];
    const notifications = Array.isArray(parsed.notifications) ? parsed.notifications : [];
    const submissions = Array.isArray(parsed.submissions) ? parsed.submissions : [];
    const notes = Array.isArray(parsed.notes) ? parsed.notes : [...defaultSeedNotes];
    return { users, schedules, tasks, notifications, submissions, notes };
  } catch (err) {
    console.warn('[ensureDbInitialized] Using in-memory seed fallback:', err);
    return initialData;
  }
};

let dbState: DatabaseSchema = ensureDbInitialized();

const SUPABASE_URL = cleanEnvVal(process.env.SUPABASE_URL).replace(/\/+$/, '');
const SUPABASE_SERVICE_KEY = cleanEnvVal(process.env.SUPABASE_SERVICE_ROLE_KEY);
const IS_SUPABASE_CONFIGURED = Boolean(SUPABASE_URL && SUPABASE_SERVICE_KEY);
let supabaseTableAvailable = IS_SUPABASE_CONFIGURED;
let supabaseLastError: string | null = null;
let supabaseSecretSynced = false;
let lastRemoteSyncAt = 0;

const persistLocalDiskDb = () => {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(DB_FILE, JSON.stringify(dbState, null, 2), 'utf8');
  } catch (err) {
    console.warn('[persistLocalDiskDb] Unable to write local DB file:', err);
  }
};

const syncSupabaseRuntimeSecret = async (): Promise<void> => {
  if (!supabaseTableAvailable || ENV_SESSION_SECRET || supabaseSecretSynced) return;
  try {
    const readRes = await fetch(`${SUPABASE_URL}/rest/v1/schoolhub_state?id=eq.runtime_config&select=data`, {
      headers: {
        apikey: SUPABASE_SERVICE_KEY,
        Authorization: `Bearer ${SUPABASE_SERVICE_KEY}`,
      },
      signal: AbortSignal.timeout(6000),
    });
    if (readRes.status === 404) {
      supabaseTableAvailable = false;
      return;
    }
    if (!readRes.ok) return;
    const rows = (await readRes.json()) as Array<{ data?: { sessionSecret?: string } }>;
    const remoteSecret = rows?.[0]?.data?.sessionSecret;
    if (typeof remoteSecret === 'string' && remoteSecret.length >= 32) {
      SESSION_SECRET = remoteSecret;
      supabaseSecretSynced = true;
      return;
    }
    const generated = SESSION_SECRET || crypto.randomBytes(32).toString('hex');
    await fetch(`${SUPABASE_URL}/rest/v1/schoolhub_state?on_conflict=id`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_SERVICE_KEY,
        Authorization: `Bearer ${SUPABASE_SERVICE_KEY}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=ignore-duplicates',
      },
      body: JSON.stringify({
        id: 'runtime_config',
        data: { sessionSecret: generated },
        updated_at: new Date().toISOString(),
      }),
      signal: AbortSignal.timeout(6000),
    });
    const rereadRes = await fetch(`${SUPABASE_URL}/rest/v1/schoolhub_state?id=eq.runtime_config&select=data`, {
      headers: {
        apikey: SUPABASE_SERVICE_KEY,
        Authorization: `Bearer ${SUPABASE_SERVICE_KEY}`,
      },
      signal: AbortSignal.timeout(6000),
    });
    if (rereadRes.ok) {
      const rereadRows = (await rereadRes.json()) as Array<{ data?: { sessionSecret?: string } }>;
      const finalSecret = rereadRows?.[0]?.data?.sessionSecret;
      if (typeof finalSecret === 'string' && finalSecret.length >= 32) {
        SESSION_SECRET = finalSecret;
      }
    }
    supabaseSecretSynced = true;
  } catch (err) {
    console.warn('[Supabase] Runtime secret sync warning:', err);
  }
};

const syncDbToSupabase = async (): Promise<{ ok: boolean; error?: string }> => {
  if (!supabaseTableAvailable) return { ok: true };
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/schoolhub_state?on_conflict=id`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_SERVICE_KEY,
        Authorization: `Bearer ${SUPABASE_SERVICE_KEY}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates',
      },
      body: JSON.stringify({
        id: 'main',
        data: dbState,
        updated_at: new Date().toISOString(),
      }),
      signal: AbortSignal.timeout(7500),
    });
    if (res.status === 404) {
      supabaseTableAvailable = false;
      supabaseLastError = 'Tabel schoolhub_state belum ditemukan di Supabase.';
      console.warn('[Supabase] Table schoolhub_state not found; using local/tmp storage.');
      return { ok: true };
    }
    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      supabaseLastError = `Supabase HTTP ${res.status}`;
      console.error('[Supabase] Failed to sync state:', res.status, errBody.slice(0, 300));
      return { ok: false, error: supabaseLastError };
    }
    supabaseLastError = null;
    return { ok: true };
  } catch (err) {
    supabaseLastError = err instanceof Error ? err.message : String(err);
    console.error('[Supabase] Sync error:', err);
    return { ok: false, error: supabaseLastError };
  }
};

const ensureRemoteDbLoaded = async (force = false): Promise<void> => {
  if (!supabaseTableAvailable) return;
  const ttlMs = IS_SERVERLESS ? 400 : 2000;
  if (!force && Date.now() - lastRemoteSyncAt < ttlMs) return;

  try {
    await syncSupabaseRuntimeSecret();
    const res = await fetch(`${SUPABASE_URL}/rest/v1/schoolhub_state?id=eq.main&select=data`, {
      headers: {
        apikey: SUPABASE_SERVICE_KEY,
        Authorization: `Bearer ${SUPABASE_SERVICE_KEY}`,
      },
      signal: AbortSignal.timeout(6500),
    });
    if (res.status === 404) {
      supabaseTableAvailable = false;
      supabaseLastError = 'Tabel schoolhub_state belum ditemukan di Supabase.';
      return;
    }
    if (!res.ok) {
      supabaseLastError = `Supabase HTTP ${res.status}`;
      return;
    }
    const rows = (await res.json()) as Array<{ data?: Partial<DatabaseSchema> }>;
    lastRemoteSyncAt = Date.now();
    supabaseLastError = null;
    if (Array.isArray(rows) && rows.length > 0 && rows[0]?.data) {
      const remote = rows[0].data;
      const users = Array.isArray(remote.users) ? remote.users : [defaultSeedAdmin];
      if (!users.some((u) => u.id === 'usr_admin_001' || u.role === 'admin')) {
        users.unshift(defaultSeedAdmin);
      }
      dbState = {
        users,
        schedules: Array.isArray(remote.schedules) ? remote.schedules : defaultSeedSchedules,
        tasks: Array.isArray(remote.tasks) ? remote.tasks : [],
        notifications: Array.isArray(remote.notifications) ? remote.notifications : [],
        submissions: Array.isArray(remote.submissions) ? remote.submissions : [],
        notes: Array.isArray(remote.notes)
          ? remote.notes
          : Array.isArray(dbState.notes)
          ? dbState.notes
          : [...defaultSeedNotes],
      };
      persistLocalDiskDb();
    } else if (Array.isArray(rows) && rows.length === 0) {
      await syncDbToSupabase();
    }
  } catch (err) {
    supabaseLastError = err instanceof Error ? err.message : String(err);
    console.warn('[Supabase] Load error:', err);
  }
};

const persistDbAsync = async (): Promise<void> => {
  persistLocalDiskDb();
  if (IS_SUPABASE_CONFIGURED && supabaseTableAvailable) {
    let syncRes = await syncDbToSupabase();
    if (!syncRes.ok) {
      // One fast retry for transient Supabase network/edge hiccups
      syncRes = await syncDbToSupabase();
    }
    if (!syncRes.ok && supabaseTableAvailable) {
      throw new Error(`Gagal menyimpan perubahan ke database (${syncRes.error || 'Supabase sync failed'}).`);
    }
  }
  lastRemoteSyncAt = Date.now();
};

const getStorageMode = (): 'supabase' | 'local-disk' | 'ephemeral-tmp' => {
  if (supabaseTableAvailable) return 'supabase';
  return IS_SERVERLESS ? 'ephemeral-tmp' : 'local-disk';
};

app.use('/api', async (req: Request, _res: Response, next: NextFunction) => {
  try {
    const isMutation = req.method !== 'GET' && req.method !== 'HEAD' && req.method !== 'OPTIONS';
    await ensureRemoteDbLoaded(isMutation);
  } catch (err) {
    console.warn('[API middleware] Remote DB sync error:', err);
  }
  next();
});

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

const SESSION_COOKIE_NAME = 'schoolhub_session';

const parseCookies = (cookieHeader?: string): Record<string, string> => {
  const cookies: Record<string, string> = {};
  if (!cookieHeader) return cookies;
  for (const part of cookieHeader.split(';')) {
    const eqIndex = part.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = part.slice(0, eqIndex).trim();
    const val = part.slice(eqIndex + 1).trim();
    try {
      cookies[key] = decodeURIComponent(val);
    } catch {
      cookies[key] = val;
    }
  }
  return cookies;
};

const isHttpsRequest = (req: Request): boolean => {
  const forwardedProto = req.headers['x-forwarded-proto'];
  if (typeof forwardedProto === 'string' && forwardedProto.split(',')[0].trim() === 'https') {
    return true;
  }
  return Boolean(req.secure);
};

const setSessionCookie = (res: Response, req: Request, token: string): void => {
  const isSecure = isHttpsRequest(req);
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${7 * 24 * 60 * 60}`,
    isSecure ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (isSecure) {
    attrs.push('Secure', 'Partitioned');
  }
  res.setHeader('Set-Cookie', attrs.join('; '));
};

const clearSessionCookie = (res: Response, req: Request): void => {
  const isSecure = isHttpsRequest(req);
  const attrs = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
    isSecure ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (isSecure) {
    attrs.push('Secure', 'Partitioned');
  }
  res.setHeader('Set-Cookie', attrs.join('; '));
};

interface AuthenticatedRequest extends Request {
  authUser?: StoredUser;
}

const requireAuth = (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
  const authHeader = req.headers.authorization || '';
  const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const cookies = parseCookies(req.headers.cookie);
  const cookieToken = cookies[SESSION_COOKIE_NAME] || '';
  const token = bearerToken || cookieToken;

  // CSRF guard when authenticating state-changing requests via cookie without Bearer header
  const isMutating = req.method !== 'GET' && req.method !== 'HEAD' && req.method !== 'OPTIONS';
  if (!bearerToken && cookieToken && isMutating) {
    const hasAppHeader = req.headers['x-requested-with'] === 'SchoolHub';
    if (!hasAppHeader) {
      res.status(403).json({ success: false, message: 'Permintaan tidak valid (header keamanan diperlukan).' });
      return;
    }
  }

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

// =========================================================
// REAL-TIME WEBSOCKET SERVER (/ws)
// =========================================================
const WS_OPEN_STATE = 1;
interface RealtimeSocket {
  readyState: number;
  send(data: string): void;
  ping(): void;
  on(event: string, listener: (...args: unknown[]) => void): void;
}

const wsClientsByUserId = new Map<string, Set<RealtimeSocket>>();
const wsUserInfo = new WeakMap<RealtimeSocket, { userId: string; role: UserRole; grade?: string }>();

const isTaskTargetedToStudent = (task: Pick<StoredTask, 'targetGrade'>, studentGrade?: string): boolean => {
  const target = (task.targetGrade || '').trim();
  if (!target || target.toLowerCase() === 'semua kelas') return true;
  if (!studentGrade) return false;
  return target.toLowerCase() === studentGrade.trim().toLowerCase();
};

const sendWsPayload = (ws: RealtimeSocket, payload: unknown): void => {
  if (ws.readyState === WS_OPEN_STATE) {
    try {
      ws.send(JSON.stringify(payload));
    } catch {
      // ignore send failure on closing socket
    }
  }
};

const broadcastTaskEvent = (payload: Record<string, unknown>, targetGrade?: string): void => {
  for (const socketSet of wsClientsByUserId.values()) {
    for (const ws of socketSet) {
      const info = wsUserInfo.get(ws);
      if (info?.role === 'siswa' && targetGrade && !isTaskTargetedToStudent({ targetGrade }, info.grade)) {
        continue;
      }
      sendWsPayload(ws, payload);
    }
  }
};

const sendNotificationToUser = (userId: string, notification: StoredNotification): void => {
  const socketSet = wsClientsByUserId.get(userId);
  if (!socketSet) return;
  for (const ws of socketSet) {
    sendWsPayload(ws, { type: 'notification:created', notification });
  }
};

const broadcastSubmissionEvent = (
  eventType: 'submission:saved' | 'submission:graded' | 'submission:deleted',
  data: Record<string, unknown>,
  studentId: string
): void => {
  for (const [uid, socketSet] of wsClientsByUserId.entries()) {
    for (const ws of socketSet) {
      const info = wsUserInfo.get(ws);
      if (!info) continue;
      if (uid === studentId || info.role === 'guru' || info.role === 'admin') {
        sendWsPayload(ws, { type: eventType, ...data });
      }
    }
  }
};

const formatDeadlineIndonesian = (deadlineStr: string): string => {
  if (!deadlineStr) return '-';
  const parsed = new Date(deadlineStr);
  if (Number.isNaN(parsed.getTime())) return deadlineStr;
  const months = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
  ];
  const day = parsed.getDate();
  const month = months[parsed.getMonth()];
  const year = parsed.getFullYear();
  const hh = String(parsed.getHours()).padStart(2, '0');
  const mm = String(parsed.getMinutes()).padStart(2, '0');
  return `${day} ${month} ${year}, ${hh}:${mm}`;
};

// Health check endpoints (/health & /api/health)
const buildHealthPayload = async () => {
  let supabaseConnected = false;
  if (IS_SUPABASE_CONFIGURED) {
    try {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/schoolhub_state?id=eq.main&select=id`, {
        headers: {
          apikey: SUPABASE_SERVICE_KEY,
          Authorization: `Bearer ${SUPABASE_SERVICE_KEY}`,
        },
      });
      if (res.status === 404) {
        supabaseTableAvailable = false;
        supabaseConnected = false;
        supabaseLastError = 'Tabel schoolhub_state belum ditemukan di Supabase.';
      } else if (res.ok) {
        supabaseTableAvailable = true;
        supabaseConnected = true;
        supabaseLastError = null;
      } else {
        supabaseLastError = `Supabase HTTP ${res.status}`;
      }
    } catch (err) {
      supabaseLastError = err instanceof Error ? err.message : String(err);
    }
  }
  return {
    status: 'ok',
    service: 'schoolhub-vercel-express-api',
    runtime: IS_SERVERLESS ? 'vercel-serverless' : 'node-express',
    storageMode: getStorageMode(),
    supabaseConfigured: IS_SUPABASE_CONFIGURED,
    supabaseConnected,
    dbError: supabaseLastError || undefined,
    school: SCHOOL_NAME,
    emailDomain: `@${SCHOOL_DOMAIN}`,
    allowedScheduleDays: ALLOWED_WEEKDAYS,
    port: PORT,
  };
};

app.get('/health', async (_req, res) => {
  const payload = await buildHealthPayload();
  res.status(payload.status === 'ok' ? 200 : 503).json(payload);
});

app.get('/api/health', async (_req, res) => {
  const payload = await buildHealthPayload();
  res.status(payload.status === 'ok' ? 200 : 503).json(payload);
});

// Non-destructive client-server sync on startup (preserves existing accounts, passwords & legacy weekend schedules)
app.post('/api/sync/bootstrap', async (req: Request, res: Response): Promise<void> => {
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
      await persistDbAsync();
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
app.post('/api/auth/admin/login', async (req: Request, res: Response): Promise<void> => {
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

  // Upgrade legacy hash without altering user's password
  if (!user.passwordHash.startsWith('$2a$') && !user.passwordHash.startsWith('$2b$') && !user.passwordHash.startsWith('scrypt$')) {
    user.passwordHash = hashPasswordScrypt(password);
    await persistDbAsync();
  }

  const token = signAuthToken(user);
  setSessionCookie(res, req, token);
  res.json({
    success: true,
    token,
    user: sanitizeUser(user),
    message: `Selamat datang Administrator ${user.name}.`,
  });
});

// API Endpoint: Guru & Siswa Login (Admin accounts rejected here to enforce strict separation)
app.post('/api/auth/login', async (req: Request, res: Response): Promise<void> => {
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

  if (!user.passwordHash.startsWith('$2a$') && !user.passwordHash.startsWith('$2b$') && !user.passwordHash.startsWith('scrypt$')) {
    user.passwordHash = hashPasswordScrypt(password);
    await persistDbAsync();
  }

  const token = signAuthToken(user);
  setSessionCookie(res, req, token);
  res.json({
    success: true,
    token,
    user: sanitizeUser(user),
    message: `Selamat datang kembali, ${user.name}!`,
  });
});

// API Endpoint: Public Registration (Guru & Siswa ONLY — Admin registration strictly forbidden)
app.post('/api/auth/register', async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      name,
      username,
      email,
      password,
      confirmPassword,
      role,
      grade,
      major,
      subjectTaught,
      nisn,
      nip,
    } = req.body || {};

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
      const status = typeof username === 'string' && isReservedAdminUsername(username) ? 403 : 400;
      res.status(status).json({ success: false, message: usernameCheck.error });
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

    if (confirmPassword !== undefined && confirmPassword !== password) {
      res.status(400).json({ success: false, message: 'Konfirmasi kata sandi tidak cocok.' });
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
      id: `usr_${validRole}_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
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
      nisn: role === 'siswa' ? (typeof nisn === 'string' && nisn.trim() ? nisn.trim() : `00${Math.floor(10000000 + Math.random() * 90000000)}`) : undefined,
      streakDays: role === 'siswa' ? 1 : undefined,
      totalStudyHours: role === 'siswa' ? 0 : undefined,
      completedTasksCount: 0,
      pomodoroSessionsCount: 0,
      subjectTaught: role === 'guru' && typeof subjectTaught === 'string' && subjectTaught.trim() ? subjectTaught.trim() : undefined,
      nip: role === 'guru' && typeof nip === 'string' && nip.trim() ? nip.trim() : undefined,
      notificationsEnabled: {
        email: true,
        deadlineReminder: true,
        scheduleAlert: true,
        schoolInfo: true,
      },
    };

    dbState.users.push(newUser);
    await persistDbAsync();

    const token = signAuthToken(newUser);
    setSessionCookie(res, req, token);
    res.status(201).json({
      success: true,
      token,
      user: sanitizeUser(newUser),
      message: `Registrasi berhasil! Akun ${role.toUpperCase()} telah aktif.`,
    });
  } catch (err) {
    console.error('[POST /api/auth/register] Failed to register user:', err);
    res.status(500).json({
      success: false,
      message: 'Terjadi kesalahan pada server database saat mendaftarkan akun. Silakan coba kembali.',
    });
  }
});

// API Endpoint: Authenticated Profile Update (Prevents role escalation & Admin username hijacking)
app.put('/api/auth/profile', requireAuth, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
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

  await persistDbAsync();
  res.json({
    success: true,
    user: sanitizeUser(user),
    message: 'Profil berhasil diperbarui.',
  });
});

// API Endpoint: Authenticated Change Password
app.post('/api/auth/change-password', requireAuth, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const user = req.authUser!;
  const { newPassword } = req.body || {};

  if (!newPassword || typeof newPassword !== 'string' || newPassword.length < 6) {
    res.status(400).json({ success: false, message: 'Kata sandi baru minimal 6 karakter.' });
    return;
  }

  user.passwordHash = hashPasswordScrypt(newPassword);
  await persistDbAsync();
  res.json({ success: true, message: 'Kata sandi berhasil diperbarui dengan aman!' });
});

// API Endpoint: Logout (clear HttpOnly session cookie)
app.post('/api/auth/logout', (req: Request, res: Response): void => {
  clearSessionCookie(res, req);
  res.json({ success: true, message: 'Berhasil keluar dari sesi.' });
});

// API Endpoint: Verify Authenticated Session & Role (also refreshes Bearer token for client memory)
app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  const user = req.authUser!;
  const refreshedToken = signAuthToken(user);
  res.json({
    success: true,
    token: refreshedToken,
    user: sanitizeUser(user),
  });
});

// API Endpoint: Admin-Only Account Management (Create Admin / Guru / Siswa securely)
app.get('/api/admin/accounts', requireAdminAuth, (_req: AuthenticatedRequest, res: Response): void => {
  res.json({
    success: true,
    accounts: dbState.users.map(sanitizeUser),
  });
});

app.post('/api/admin/accounts', requireAdminAuth, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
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
  await persistDbAsync();

  res.status(201).json({
    success: true,
    user: sanitizeUser(newUser),
    message: `Akun ${role.toUpperCase()} "${newUser.name}" (@${newUser.username}) berhasil dibuat oleh Admin.`,
  });
});

app.delete('/api/admin/accounts/:id', requireAdminAuth, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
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
  dbState.notifications = dbState.notifications.filter((n) => n.recipientId !== targetId);
  await persistDbAsync();
  res.json({ success: true, message: 'Akun pengguna berhasil dihapus.' });
});

app.post('/api/admin/accounts/bulk-delete', requireAdminAuth, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const { ids } = req.body || {};
  if (!Array.isArray(ids) || ids.length === 0) {
    res.status(400).json({ success: false, message: 'Daftar ID akun wajib diisi.' });
    return;
  }
  const protectedIds = new Set([req.authUser!.id, 'usr_admin_001', 'adm_schoolhub_01']);
  const deleteSet = new Set(ids.filter((id: unknown): id is string => typeof id === 'string' && !protectedIds.has(id)));
  const deletedIds = dbState.users.filter((u) => deleteSet.has(u.id)).map((u) => u.id);

  if (deletedIds.length === 0) {
    res.status(403).json({
      success: false,
      message: 'Tidak ada akun valid yang dapat dihapus. Akun Admin utama dan akun aktif dilindungi.',
    });
    return;
  }

  const actualDeleteSet = new Set(deletedIds);
  dbState.users = dbState.users.filter((u) => !actualDeleteSet.has(u.id));
  dbState.notifications = dbState.notifications.filter((n) => !actualDeleteSet.has(n.recipientId));
  await persistDbAsync();
  res.json({
    success: true,
    deletedIds,
    deletedCount: deletedIds.length,
    message: `Berhasil menghapus ${deletedIds.length} akun.`,
  });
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

app.post('/api/schedules', requireAuth, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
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
  await persistDbAsync();

  res.status(201).json({
    success: true,
    schedule: newSchedule,
    message: `Jadwal "${newSchedule.subject}" (${newSchedule.day}) berhasil ditambahkan.`,
  });
});

app.put('/api/schedules/:id', requireAuth, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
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

  await persistDbAsync();

  res.json({
    success: true,
    schedule,
    message: 'Jadwal pelajaran berhasil diperbarui.',
  });
});

app.delete('/api/schedules/:id', requireAuth, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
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
  await persistDbAsync();

  res.json({
    success: true,
    message: `Jadwal "${target.subject}" berhasil dihapus.`,
  });
});

app.post('/api/schedules/bulk-delete', requireAuth, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const user = req.authUser!;
  if (user.role === 'siswa') {
    res.status(403).json({
      success: false,
      message: 'Akses ditolak: Siswa tidak diperbolehkan menghapus jadwal pelajaran.',
    });
    return;
  }

  const { ids } = req.body || {};
  if (!Array.isArray(ids) || ids.length === 0) {
    res.status(400).json({ success: false, message: 'Daftar ID jadwal wajib diisi.' });
    return;
  }

  const requestedSet = new Set(ids.filter((id: unknown): id is string => typeof id === 'string'));
  const authorizedIds = dbState.schedules
    .filter((s) => requestedSet.has(s.id) && canManageScheduleBackend(user, s))
    .map((s) => s.id);

  if (authorizedIds.length === 0) {
    res.status(403).json({
      success: false,
      message: 'Tidak ada jadwal yang diizinkan untuk dihapus dengan hak akses Anda.',
    });
    return;
  }

  const deleteSet = new Set(authorizedIds);
  dbState.schedules = dbState.schedules.filter((s) => !deleteSet.has(s.id));
  await persistDbAsync();

  res.json({
    success: true,
    deletedIds: authorizedIds,
    deletedCount: authorizedIds.length,
    message: `Berhasil menghapus ${authorizedIds.length} jadwal pelajaran.`,
  });
});

// =========================================================
// TASKS (TUGAS & PR), NOTIFICATIONS & SUBMISSIONS API
// =========================================================
app.get('/api/tasks', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  try {
    const user = req.authUser!;
    const filtered =
      user.role === 'siswa'
        ? dbState.tasks.filter((t) => isTaskTargetedToStudent(t, user.grade))
        : dbState.tasks;
    const sorted = [...filtered].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    res.json({ success: true, tasks: sorted });
  } catch (err) {
    console.error('[GET /api/tasks] Failed to fetch tasks:', err);
    res.status(500).json({ success: false, message: 'Gagal memuat daftar tugas dari database.' });
  }
});

app.post('/api/tasks', requireAuth, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const user = req.authUser!;
    if (user.role === 'siswa') {
      console.warn(`[POST /api/tasks] Forbidden: Siswa (${user.id}) attempted to create task.`);
      res.status(403).json({
        success: false,
        message: 'Akses ditolak: Hanya akun Guru atau Admin yang dapat membuat tugas baru.',
      });
      return;
    }

    const { title, description, subject, deadline, priority, targetGrade, clientRequestId } = req.body || {};

    if (typeof title !== 'string' || !title.trim()) {
      console.warn(`[POST /api/tasks] Validation error by ${user.id}: missing title`);
      res.status(400).json({ success: false, message: 'Judul tugas wajib diisi.' });
      return;
    }
    if (typeof subject !== 'string' || !subject.trim()) {
      console.warn(`[POST /api/tasks] Validation error by ${user.id}: missing subject`);
      res.status(400).json({ success: false, message: 'Mata pelajaran wajib dipilih.' });
      return;
    }
    if (typeof deadline !== 'string' || !deadline.trim() || Number.isNaN(new Date(deadline).getTime())) {
      console.warn(`[POST /api/tasks] Validation error by ${user.id}: invalid deadline "${String(deadline)}"`);
      res.status(400).json({ success: false, message: 'Batas pengumpulan (deadline) wajib valid.' });
      return;
    }

    const cleanTitle = title.trim();
    const cleanSubject = subject.trim();
    const cleanDeadline = new Date(deadline.trim()).toISOString();
    const cleanTargetGrade = typeof targetGrade === 'string' && targetGrade.trim() ? targetGrade.trim() : 'Semua Kelas';
    const cleanRequestId = typeof clientRequestId === 'string' && clientRequestId.trim() ? clientRequestId.trim() : undefined;

    // Idempotency / anti-double-click guard
    const nowMs = Date.now();
    const duplicateTask = dbState.tasks.find((t) => {
      if (cleanRequestId && t.clientRequestId && t.clientRequestId === cleanRequestId) return true;
      const ageMs = nowMs - new Date(t.createdAt).getTime();
      return (
        ageMs >= 0 &&
        ageMs < 10000 &&
        t.createdBy === user.id &&
        t.title === cleanTitle &&
        t.subject === cleanSubject &&
        t.deadline === cleanDeadline
      );
    });

    if (duplicateTask) {
      const existingNotifCount = dbState.notifications.filter(
        (n) => n.relatedId === duplicateTask.id && n.type === 'task_new'
      ).length;
      res.status(200).json({
        success: true,
        task: duplicateTask,
        notifiedStudentsCount: existingNotifCount,
        message: 'Tugas berhasil ditambahkan.',
      });
      return;
    }

    const cleanPriority: 'low' | 'medium' | 'high' =
      priority === 'low' || priority === 'high' || priority === 'medium' ? priority : 'medium';

    const nowIso = new Date().toISOString();
    const newTask: StoredTask = {
      id: `tsk_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      title: cleanTitle,
      description: typeof description === 'string' ? description.trim() : '',
      subject: cleanSubject,
      deadline: cleanDeadline,
      priority: cleanPriority,
      status: 'pending',
      createdAt: nowIso,
      updatedAt: nowIso,
      createdBy: user.id,
      creatorName: user.name,
      creatorRole: user.role,
      targetGrade: cleanTargetGrade,
      completedByStudentIds: [],
      clientRequestId: cleanRequestId,
    };

    // Step 1: Save & persist task FIRST before generating any notifications
    dbState.tasks.unshift(newTask);

    // Step 2: Generate persistent notifications for targeted Siswa accounts without duplicates
    const studentUsers = dbState.users.filter(
      (u) => u.role === 'siswa' && isTaskTargetedToStudent(newTask, u.grade)
    );
    const formattedDeadline = formatDeadlineIndonesian(newTask.deadline);
    const createdNotifications: StoredNotification[] = [];

    for (const student of studentUsers) {
      const alreadyExists = dbState.notifications.some(
        (n) => n.recipientId === student.id && n.relatedId === newTask.id && n.type === 'task_new'
      );
      if (alreadyExists) continue;

      const notif: StoredNotification = {
        id: `notif_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
        recipientId: student.id,
        title: 'Tugas Baru!',
        message: `${user.name} telah memberikan tugas baru.\nMata Pelajaran: ${newTask.subject}\nJudul: ${newTask.title}\nDeadline: ${formattedDeadline}\nKlik untuk melihat detail tugas.`,
        type: 'task_new',
        timestamp: nowIso,
        isRead: false,
        relatedId: newTask.id,
        taskTitle: newTask.title,
        subject: newTask.subject,
        teacherName: user.name,
        deadline: newTask.deadline,
      };

      dbState.notifications.unshift(notif);
      createdNotifications.push(notif);
    }

    try {
      await persistDbAsync();
    } catch (persistErr) {
      // Atomic rollback so unsaved task & notifications never remain in memory or reach students
      const createdNotifIds = new Set(createdNotifications.map((n) => n.id));
      dbState.tasks = dbState.tasks.filter((t) => t.id !== newTask.id);
      dbState.notifications = dbState.notifications.filter((n) => !createdNotifIds.has(n.id));
      persistLocalDiskDb();
      throw persistErr;
    }

    // Step 3: Push real-time WebSocket updates to connected targeted clients
    broadcastTaskEvent({ type: 'task:created', task: newTask }, newTask.targetGrade);
    for (const notif of createdNotifications) {
      sendNotificationToUser(notif.recipientId, notif);
    }

    res.status(201).json({
      success: true,
      task: newTask,
      notifiedStudentsCount: createdNotifications.length,
      message: `Tugas "${newTask.title}" berhasil ditambahkan dan dikirim ke ${createdNotifications.length} akun Siswa.`,
    });
  } catch (err) {
    console.error('[POST /api/tasks] Failed to store task:', err);
    res.status(500).json({
      success: false,
      message: 'Terjadi kesalahan pada database server saat menyimpan tugas. Silakan coba kembali.',
    });
  }
});

app.put('/api/tasks/:id', requireAuth, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const user = req.authUser!;
    if (user.role === 'siswa') {
      res.status(403).json({
        success: false,
        message: 'Akses ditolak: Siswa tidak boleh mengubah tugas yang dibuat Guru.',
      });
      return;
    }

    const task = dbState.tasks.find((t) => t.id === req.params.id);
    if (!task) {
      res.status(404).json({ success: false, message: 'Tugas tidak ditemukan.' });
      return;
    }

    if (user.role !== 'admin' && task.createdBy !== user.id) {
      res.status(403).json({
        success: false,
        message: 'Akses ditolak: Anda hanya dapat mengubah tugas yang Anda buat sendiri.',
      });
      return;
    }

    const { title, description, subject, deadline, priority, targetGrade, status } = req.body || {};
    if (title !== undefined) {
      if (typeof title !== 'string' || !title.trim()) {
        res.status(400).json({ success: false, message: 'Judul tugas tidak boleh kosong.' });
        return;
      }
      task.title = title.trim();
    }
    if (description !== undefined && typeof description === 'string') {
      task.description = description.trim();
    }
    if (subject !== undefined) {
      if (typeof subject !== 'string' || !subject.trim()) {
        res.status(400).json({ success: false, message: 'Mata pelajaran tidak boleh kosong.' });
        return;
      }
      task.subject = subject.trim();
    }
    if (deadline !== undefined) {
      if (typeof deadline !== 'string' || !deadline.trim() || Number.isNaN(new Date(deadline).getTime())) {
        res.status(400).json({ success: false, message: 'Format deadline tidak valid.' });
        return;
      }
      task.deadline = new Date(deadline.trim()).toISOString();
    }
    if (priority === 'low' || priority === 'medium' || priority === 'high') {
      task.priority = priority;
    }
    if (typeof targetGrade === 'string' && targetGrade.trim()) {
      task.targetGrade = targetGrade.trim();
    }
    if (status === 'pending' || status === 'completed') {
      task.status = status;
      task.completedAt = status === 'completed' ? new Date().toISOString() : undefined;
    }

    task.updatedAt = new Date().toISOString();

    // Keep any linked notification metadata synchronized with updated task info
    const formattedDeadline = formatDeadlineIndonesian(task.deadline);
    for (const notif of dbState.notifications) {
      if (notif.relatedId === task.id && notif.type === 'task_new') {
        notif.taskTitle = task.title;
        notif.subject = task.subject;
        notif.deadline = task.deadline;
        notif.message = `${task.creatorName} telah memberikan tugas baru.\nMata Pelajaran: ${task.subject}\nJudul: ${task.title}\nDeadline: ${formattedDeadline}\nKlik untuk melihat detail tugas.`;
      }
    }

    await persistDbAsync();
    broadcastTaskEvent({ type: 'task:updated', task }, task.targetGrade);

    res.json({
      success: true,
      task,
      message: `Tugas "${task.title}" berhasil diperbarui.`,
    });
  } catch (err) {
    console.error('[PUT /api/tasks/:id] Failed to update task:', err);
    res.status(500).json({
      success: false,
      message: 'Terjadi kesalahan pada database server saat memperbarui tugas.',
    });
  }
});

app.post('/api/tasks/:id/toggle-complete', requireAuth, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const user = req.authUser!;
  const task = dbState.tasks.find((t) => t.id === req.params.id);
  if (!task) {
    res.status(404).json({ success: false, message: 'Tugas tidak ditemukan.' });
    return;
  }

  if (user.role === 'siswa') {
    const completedSet = new Set(task.completedByStudentIds || []);
    if (completedSet.has(user.id)) {
      completedSet.delete(user.id);
    } else {
      completedSet.add(user.id);
    }
    task.completedByStudentIds = Array.from(completedSet);
  } else {
    if (user.role !== 'admin' && task.createdBy !== user.id) {
      res.status(403).json({
        success: false,
        message: 'Akses ditolak: Anda hanya dapat mengubah status tugas milik Anda sendiri.',
      });
      return;
    }
    const nextStatus = task.status === 'completed' ? 'pending' : 'completed';
    task.status = nextStatus;
    task.completedAt = nextStatus === 'completed' ? new Date().toISOString() : undefined;
  }

  task.updatedAt = new Date().toISOString();
  await persistDbAsync();
  broadcastTaskEvent({ type: 'task:updated', task });

  res.json({ success: true, task });
});

app.delete('/api/tasks/:id', requireAuth, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const user = req.authUser!;
  if (user.role === 'siswa') {
    res.status(403).json({
      success: false,
      message: 'Akses ditolak: Siswa tidak diperbolehkan menghapus tugas yang dibuat Guru.',
    });
    return;
  }

  const idx = dbState.tasks.findIndex((t) => t.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ success: false, message: 'Tugas tidak ditemukan.' });
    return;
  }

  const target = dbState.tasks[idx];
  if (user.role !== 'admin' && target.createdBy !== user.id) {
    res.status(403).json({
      success: false,
      message: 'Akses ditolak: Anda hanya dapat menghapus tugas yang Anda buat sendiri.',
    });
    return;
  }

  dbState.tasks.splice(idx, 1);
  dbState.notifications = dbState.notifications.filter((n) => n.relatedId !== target.id);
  dbState.submissions = dbState.submissions.filter((s) => s.taskId !== target.id);
  await persistDbAsync();

  broadcastTaskEvent({ type: 'task:deleted', taskId: target.id });

  res.json({
    success: true,
    taskId: target.id,
    message: `Tugas "${target.title}" berhasil dihapus.`,
  });
});

app.post('/api/tasks/bulk-delete', requireAuth, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const user = req.authUser!;
  if (user.role === 'siswa') {
    res.status(403).json({
      success: false,
      message: 'Akses ditolak: Siswa tidak diperbolehkan menghapus tugas.',
    });
    return;
  }

  const { ids } = req.body || {};
  if (!Array.isArray(ids) || ids.length === 0) {
    res.status(400).json({ success: false, message: 'Daftar ID tugas wajib diisi.' });
    return;
  }

  const requestedSet = new Set(ids.filter((id: unknown): id is string => typeof id === 'string'));
  const authorizedIds = dbState.tasks
    .filter((t) => requestedSet.has(t.id) && (user.role === 'admin' || t.createdBy === user.id))
    .map((t) => t.id);

  if (authorizedIds.length === 0) {
    res.status(403).json({
      success: false,
      message: 'Tidak ada tugas yang diizinkan untuk dihapus dengan hak akses Anda.',
    });
    return;
  }

  const deleteSet = new Set(authorizedIds);
  dbState.tasks = dbState.tasks.filter((t) => !deleteSet.has(t.id));
  dbState.notifications = dbState.notifications.filter((n) => !n.relatedId || !deleteSet.has(n.relatedId));
  dbState.submissions = dbState.submissions.filter((s) => !deleteSet.has(s.taskId));
  await persistDbAsync();

  broadcastTaskEvent({ type: 'tasks:bulk_deleted', taskIds: authorizedIds });

  res.json({
    success: true,
    deletedIds: authorizedIds,
    message: `Berhasil menghapus ${authorizedIds.length} tugas.`,
  });
});

// =========================================================
// NOTIFICATIONS API (Per-User Persistent History)
// =========================================================
app.get('/api/notifications', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  const user = req.authUser!;
  const userNotifications = dbState.notifications
    .filter((n) => n.recipientId === user.id)
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  res.json({
    success: true,
    notifications: userNotifications,
  });
});

app.patch('/api/notifications/:id/read', requireAuth, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const user = req.authUser!;
  const notif = dbState.notifications.find((n) => n.id === req.params.id);
  if (!notif) {
    res.status(404).json({ success: false, message: 'Notifikasi tidak ditemukan.' });
    return;
  }
  if (notif.recipientId !== user.id) {
    res.status(403).json({ success: false, message: 'Akses ditolak untuk notifikasi ini.' });
    return;
  }

  if (!notif.isRead) {
    notif.isRead = true;
    await persistDbAsync();
  }

  res.json({ success: true, notification: notif });
});

app.post('/api/notifications/read-all', requireAuth, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const user = req.authUser!;
  let changed = false;
  for (const notif of dbState.notifications) {
    if (notif.recipientId === user.id && !notif.isRead) {
      notif.isRead = true;
      changed = true;
    }
  }
  if (changed) await persistDbAsync();
  res.json({ success: true, message: 'Semua notifikasi ditandai sudah dibaca.' });
});

app.delete('/api/notifications', requireAuth, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const user = req.authUser!;
  const before = dbState.notifications.length;
  dbState.notifications = dbState.notifications.filter((n) => n.recipientId !== user.id);
  if (dbState.notifications.length !== before) await persistDbAsync();
  res.json({ success: true, message: 'Riwayat notifikasi berhasil dibersihkan.' });
});

// =========================================================
// SUBMISSIONS API (Strict Per-Student Isolation & Authenticated Preview)
// =========================================================
const canTeacherOrAdminAccessSubmission = (
  user: StoredUser,
  submission: StoredSubmission,
  parentTask?: StoredTask
): boolean => {
  if (user.role === 'admin') return true;
  if (user.role === 'siswa') return submission.studentId === user.id;
  if (user.role === 'guru') {
    if (!parentTask) return true;
    if (parentTask.createdBy === user.id) return true;
    if (user.subjectTaught && parentTask.subject.toLowerCase() === user.subjectTaught.toLowerCase()) {
      return true;
    }
    return false;
  }
  return false;
};

const toSubmissionClientDto = (sub: StoredSubmission) => ({
  id: sub.id,
  taskId: sub.taskId,
  taskTitle: sub.taskTitle,
  studentId: sub.studentId,
  studentName: sub.studentName,
  studentGrade: sub.studentGrade,
  submittedAt: sub.submittedAt,
  status: sub.status,
  file: {
    name: sub.file.name,
    size: sub.file.size,
    type: sub.file.type,
    hasFile: Boolean(sub.file.dataBase64),
  },
  notes: sub.notes,
  grade: sub.grade,
  feedback: sub.feedback,
  gradedBy: sub.gradedBy,
  gradedAt: sub.gradedAt,
});

const resolveSafePreviewMimeType = (fileName: string, declaredMime?: string): { mime: string; forceAttachment: boolean } => {
  const lowerName = fileName.toLowerCase();
  const cleanMime = (declaredMime || '').toLowerCase().split(';')[0].trim();

  // Never serve active HTML/SVG inline to prevent stored XSS
  if (
    cleanMime === 'text/html' ||
    cleanMime === 'application/xhtml+xml' ||
    cleanMime === 'image/svg+xml' ||
    lowerName.endsWith('.html') ||
    lowerName.endsWith('.htm') ||
    lowerName.endsWith('.svg')
  ) {
    return { mime: 'application/octet-stream', forceAttachment: true };
  }

  if (lowerName.endsWith('.pdf') || cleanMime === 'application/pdf') {
    return { mime: 'application/pdf', forceAttachment: false };
  }
  if (lowerName.endsWith('.png') || cleanMime === 'image/png') {
    return { mime: 'image/png', forceAttachment: false };
  }
  if (lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg') || cleanMime === 'image/jpeg') {
    return { mime: 'image/jpeg', forceAttachment: false };
  }
  if (lowerName.endsWith('.webp') || cleanMime === 'image/webp') {
    return { mime: 'image/webp', forceAttachment: false };
  }
  if (lowerName.endsWith('.gif') || cleanMime === 'image/gif') {
    return { mime: 'image/gif', forceAttachment: false };
  }
  if (lowerName.endsWith('.txt') || lowerName.endsWith('.csv') || lowerName.endsWith('.md') || cleanMime === 'text/plain') {
    return { mime: 'text/plain; charset=utf-8', forceAttachment: false };
  }

  return {
    mime: cleanMime || 'application/octet-stream',
    forceAttachment: false,
  };
};

app.get('/api/submissions', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  const user = req.authUser!;
  const list = dbState.submissions.filter((sub) => {
    const parentTask = dbState.tasks.find((t) => t.id === sub.taskId);
    return canTeacherOrAdminAccessSubmission(user, sub, parentTask);
  });

  const sorted = [...list]
    .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime())
    .map(toSubmissionClientDto);
  res.json({ success: true, submissions: sorted });
});

app.get('/api/submissions/:id/file', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  const user = req.authUser!;
  const submission = dbState.submissions.find((s) => s.id === req.params.id);
  if (!submission) {
    res.status(404).json({ success: false, message: 'Data pengumpulan tugas tidak ditemukan.' });
    return;
  }

  const parentTask = dbState.tasks.find((t) => t.id === submission.taskId);
  if (!canTeacherOrAdminAccessSubmission(user, submission, parentTask)) {
    res.status(403).json({
      success: false,
      message: 'Akses ditolak: Anda tidak memiliki izin untuk melihat dokumen tugas ini.',
    });
    return;
  }

  const rawData = submission.file?.dataBase64;
  if (!rawData || typeof rawData !== 'string') {
    res.status(404).json({
      success: false,
      message: 'Berkas dokumen tidak tersedia di server.',
    });
    return;
  }

  let base64Body = rawData;
  let dataUrlMime = '';
  const dataUrlMatch = rawData.match(/^data:([^;]+);base64,(.+)$/);
  if (dataUrlMatch) {
    dataUrlMime = dataUrlMatch[1];
    base64Body = dataUrlMatch[2];
  }

  let fileBuffer: Buffer;
  try {
    fileBuffer = Buffer.from(base64Body, 'base64');
  } catch {
    res.status(500).json({ success: false, message: 'Format data berkas tidak valid.' });
    return;
  }

  if (fileBuffer.length === 0) {
    res.status(404).json({ success: false, message: 'Isi berkas kosong atau rusak.' });
    return;
  }

  const { mime, forceAttachment } = resolveSafePreviewMimeType(
    submission.file.name,
    submission.file.type || dataUrlMime
  );

  const safeFilename = path
    .basename(submission.file.name || 'dokumen')
    .replace(/[\r\n"\\]/g, '_')
    .trim() || 'dokumen';
  const wantsDownload = req.query.download === '1' || req.query.download === 'true';
  const dispositionType = forceAttachment || wantsDownload ? 'attachment' : 'inline';

  res.setHeader('Content-Type', mime);
  res.setHeader('Content-Length', String(fileBuffer.length));
  res.setHeader(
    'Content-Disposition',
    `${dispositionType}; filename="${safeFilename}"; filename*=UTF-8''${encodeURIComponent(safeFilename)}`
  );
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'private, no-store, max-age=0');
  res.status(200).send(fileBuffer);
});

app.post('/api/submissions', requireAuth, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const user = req.authUser!;
  if (user.role !== 'siswa') {
    res.status(403).json({
      success: false,
      message: 'Hanya akun Siswa yang dapat mengumpulkan jawaban tugas.',
    });
    return;
  }

  const { taskId, file, notes } = req.body || {};
  if (typeof taskId !== 'string' || !taskId.trim()) {
    res.status(400).json({ success: false, message: 'ID tugas wajib diisi.' });
    return;
  }

  const task = dbState.tasks.find((t) => t.id === taskId);
  if (!task) {
    res.status(404).json({ success: false, message: 'Tugas tidak ditemukan atau telah dihapus.' });
    return;
  }

  if (!file || typeof file.name !== 'string' || !file.name.trim() || typeof file.size !== 'number') {
    res.status(400).json({ success: false, message: 'File tugas wajib dilampirkan.' });
    return;
  }

  const sanitizedName = path.basename(file.name.trim()).slice(0, 180) || 'lampiran';
  const nowIso = new Date().toISOString();
  const isLate = new Date(task.deadline).getTime() < Date.now();
  const cleanFile = {
    name: sanitizedName,
    size: file.size,
    type: typeof file.type === 'string' ? file.type : 'application/octet-stream',
    dataBase64: typeof file.dataBase64 === 'string' ? file.dataBase64 : undefined,
  };

  let submission = dbState.submissions.find((s) => s.taskId === task.id && s.studentId === user.id);
  if (submission) {
    submission.taskTitle = task.title;
    submission.studentName = user.name;
    submission.studentGrade = user.grade || 'XII RPL 1';
    submission.submittedAt = nowIso;
    submission.status = isLate ? 'late' : 'submitted';
    submission.file = cleanFile;
    submission.notes = typeof notes === 'string' && notes.trim() ? notes.trim() : undefined;
    submission.grade = undefined;
    submission.feedback = undefined;
    submission.gradedBy = undefined;
    submission.gradedAt = undefined;
  } else {
    submission = {
      id: `sub_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      taskId: task.id,
      taskTitle: task.title,
      studentId: user.id,
      studentName: user.name,
      studentGrade: user.grade || 'XII RPL 1',
      submittedAt: nowIso,
      status: isLate ? 'late' : 'submitted',
      file: cleanFile,
      notes: typeof notes === 'string' && notes.trim() ? notes.trim() : undefined,
    };
    dbState.submissions.unshift(submission);
  }

  const completedSet = new Set(task.completedByStudentIds || []);
  completedSet.add(user.id);
  task.completedByStudentIds = Array.from(completedSet);
  task.updatedAt = nowIso;

  await persistDbAsync();
  const submissionDto = toSubmissionClientDto(submission);
  broadcastSubmissionEvent('submission:saved', { submission: submissionDto, task }, user.id);
  broadcastTaskEvent({ type: 'task:updated', task });

  res.status(201).json({
    success: true,
    submission: submissionDto,
    task,
    message: 'Tugas berhasil dikumpulkan ke sistem.',
  });
});

app.post('/api/submissions/:id/grade', requireAuth, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const user = req.authUser!;
  if (user.role === 'siswa') {
    res.status(403).json({ success: false, message: 'Akses ditolak: Siswa tidak dapat memberi nilai.' });
    return;
  }

  const submission = dbState.submissions.find((s) => s.id === req.params.id);
  if (!submission) {
    res.status(404).json({ success: false, message: 'Pengumpulan tugas tidak ditemukan.' });
    return;
  }

  const parentTask = dbState.tasks.find((t) => t.id === submission.taskId);
  if (!canTeacherOrAdminAccessSubmission(user, submission, parentTask)) {
    res.status(403).json({
      success: false,
      message: 'Akses ditolak: Anda hanya dapat menilai pengumpulan pada tugas yang Anda buat atau mata pelajaran Anda.',
    });
    return;
  }

  const { grade, feedback } = req.body || {};
  const numericGrade = Number(grade);
  if (Number.isNaN(numericGrade) || numericGrade < 0 || numericGrade > 100) {
    res.status(400).json({ success: false, message: 'Nilai harus berupa angka antara 0 sampai 100.' });
    return;
  }

  const nowIso = new Date().toISOString();
  submission.grade = Math.round(numericGrade);
  submission.feedback = typeof feedback === 'string' && feedback.trim() ? feedback.trim() : undefined;
  submission.status = 'graded';
  submission.gradedBy = user.name;
  submission.gradedAt = nowIso;

  const gradeNotif: StoredNotification = {
    id: `notif_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
    recipientId: submission.studentId,
    title: 'Tugas Dinilai',
    message: `${user.name} telah menilai pengumpulan "${submission.taskTitle}" Anda dengan nilai ${submission.grade}/100.`,
    type: 'task_updated',
    timestamp: nowIso,
    isRead: false,
    relatedId: submission.taskId,
    taskTitle: submission.taskTitle,
    subject: parentTask?.subject,
    teacherName: user.name,
  };
  dbState.notifications.unshift(gradeNotif);

  await persistDbAsync();
  const submissionDto = toSubmissionClientDto(submission);
  broadcastSubmissionEvent('submission:graded', { submission: submissionDto }, submission.studentId);
  sendNotificationToUser(submission.studentId, gradeNotif);

  res.json({
    success: true,
    submission: submissionDto,
    message: `Nilai untuk ${submission.studentName} berhasil disimpan.`,
  });
});

app.delete('/api/submissions/:id', requireAuth, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const user = req.authUser!;
  const idx = dbState.submissions.findIndex((s) => s.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ success: false, message: 'Data pengumpulan tidak ditemukan.' });
    return;
  }

  const target = dbState.submissions[idx];
  const parentTask = dbState.tasks.find((t) => t.id === target.taskId);

  if (user.role === 'siswa') {
    if (target.studentId !== user.id) {
      res.status(403).json({
        success: false,
        message: 'Akses ditolak: Anda hanya dapat menghapus pengumpulan tugas milik Anda sendiri.',
      });
      return;
    }
  } else if (user.role !== 'admin' && parentTask && parentTask.createdBy !== user.id) {
    res.status(403).json({
      success: false,
      message: 'Akses ditolak untuk menghapus pengumpulan tugas ini.',
    });
    return;
  }

  dbState.submissions.splice(idx, 1);

  if (parentTask) {
    parentTask.completedByStudentIds = (parentTask.completedByStudentIds || []).filter(
      (sid) => sid !== target.studentId
    );
    parentTask.updatedAt = new Date().toISOString();
  }

  await persistDbAsync();
  broadcastSubmissionEvent('submission:deleted', { submissionId: target.id, task: parentTask }, target.studentId);
  if (parentTask) {
    broadcastTaskEvent({ type: 'task:updated', task: parentTask });
  }

  res.json({ success: true, submissionId: target.id, message: 'Pengumpulan tugas berhasil dihapus.' });
});

// =========================================================
// NOTES (CATATAN BELAJAR) API (Persistent + RBAC Protected)
// =========================================================
const canUserModifyNote = (user: StoredUser, note: StoredNote): boolean => {
  return user.role === 'admin' || note.authorId === user.id;
};

app.get('/api/notes', requireAuth, (req: AuthenticatedRequest, res: Response): void => {
  try {
    const user = req.authUser!;
    const visibleNotes =
      user.role === 'admin'
        ? dbState.notes
        : dbState.notes.filter((n) => n.authorId === user.id || n.authorRole === 'admin');

    const sorted = [...visibleNotes].sort((a, b) => {
      if (a.isPinned && !b.isPinned) return -1;
      if (!a.isPinned && b.isPinned) return 1;
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });

    res.json({ success: true, notes: sorted });
  } catch (err) {
    console.error('[GET /api/notes] Error:', err);
    res.status(500).json({ success: false, message: 'Gagal memuat daftar catatan belajar dari database.' });
  }
});

app.post('/api/notes', requireAuth, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const user = req.authUser!;
    const { title, content, subject, categoryId, categoryName, colorTag, isPinned } = req.body || {};

    if (typeof title !== 'string' || !title.trim()) {
      res.status(400).json({ success: false, message: 'Judul catatan wajib diisi.' });
      return;
    }
    if (typeof content !== 'string' || !content.trim()) {
      res.status(400).json({ success: false, message: 'Isi catatan wajib diisi.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const newNote: StoredNote = {
      id: `not_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      title: title.trim(),
      content: content.trim(),
      subject: typeof subject === 'string' && subject.trim() ? subject.trim() : 'Umum',
      categoryId: typeof categoryId === 'string' && categoryId.trim() ? categoryId.trim() : 'cat_general',
      categoryName: typeof categoryName === 'string' && categoryName.trim() ? categoryName.trim() : 'Catatan Pelajaran',
      colorTag: typeof colorTag === 'string' && colorTag.trim() ? colorTag.trim() : 'amber',
      isPinned: Boolean(isPinned),
      createdAt: nowIso,
      updatedAt: nowIso,
      authorId: user.id,
      authorName: user.name,
      authorRole: user.role,
    };

    const previousNotes = [...dbState.notes];
    dbState.notes.unshift(newNote);
    try {
      await persistDbAsync();
    } catch (persistErr) {
      dbState.notes = previousNotes;
      persistLocalDiskDb();
      throw persistErr;
    }

    res.status(201).json({
      success: true,
      note: newNote,
      message: `Catatan "${newNote.title}" berhasil disimpan.`,
    });
  } catch (err) {
    console.error('[POST /api/notes] Failed:', err);
    res.status(500).json({ success: false, message: 'Gagal menyimpan catatan ke database.' });
  }
});

app.put('/api/notes/:id', requireAuth, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const user = req.authUser!;
    const noteIndex = dbState.notes.findIndex((n) => n.id === req.params.id);
    if (noteIndex === -1) {
      res.status(404).json({ success: false, message: 'Catatan tidak ditemukan.' });
      return;
    }

    const target = dbState.notes[noteIndex];
    if (!canUserModifyNote(user, target)) {
      res.status(403).json({
        success: false,
        message: 'Akses ditolak: Anda hanya dapat mengubah catatan yang Anda buat sendiri.',
      });
      return;
    }

    const { title, content, subject, categoryId, categoryName, colorTag, isPinned } = req.body || {};
    const updatedNote: StoredNote = {
      ...target,
      title: typeof title === 'string' && title.trim() ? title.trim() : target.title,
      content: typeof content === 'string' && content.trim() ? content.trim() : target.content,
      subject: typeof subject === 'string' && subject.trim() ? subject.trim() : target.subject,
      categoryId: typeof categoryId === 'string' && categoryId.trim() ? categoryId.trim() : target.categoryId,
      categoryName: typeof categoryName === 'string' && categoryName.trim() ? categoryName.trim() : target.categoryName,
      colorTag: typeof colorTag === 'string' && colorTag.trim() ? colorTag.trim() : target.colorTag,
      isPinned: typeof isPinned === 'boolean' ? isPinned : target.isPinned,
      updatedAt: new Date().toISOString(),
    };

    const previousNotes = [...dbState.notes];
    dbState.notes[noteIndex] = updatedNote;
    try {
      await persistDbAsync();
    } catch (persistErr) {
      dbState.notes = previousNotes;
      persistLocalDiskDb();
      throw persistErr;
    }

    res.json({
      success: true,
      note: updatedNote,
      message: 'Catatan berhasil diperbarui.',
    });
  } catch (err) {
    console.error('[PUT /api/notes/:id] Failed:', err);
    res.status(500).json({ success: false, message: 'Gagal memperbarui catatan di database.' });
  }
});

app.delete('/api/notes/:id', requireAuth, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const user = req.authUser!;
    const idx = dbState.notes.findIndex((n) => n.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ success: false, message: 'Catatan tidak ditemukan.' });
      return;
    }

    const target = dbState.notes[idx];
    if (!canUserModifyNote(user, target)) {
      res.status(403).json({
        success: false,
        message: 'Akses ditolak: Anda hanya dapat menghapus catatan yang Anda buat sendiri.',
      });
      return;
    }

    const previousNotes = [...dbState.notes];
    dbState.notes.splice(idx, 1);
    try {
      await persistDbAsync();
    } catch (persistErr) {
      dbState.notes = previousNotes;
      persistLocalDiskDb();
      throw persistErr;
    }

    res.json({
      success: true,
      noteId: target.id,
      message: `Catatan "${target.title}" berhasil dihapus.`,
    });
  } catch (err) {
    console.error('[DELETE /api/notes/:id] Failed:', err);
    res.status(500).json({ success: false, message: 'Gagal menghapus catatan dari database.' });
  }
});

app.post('/api/notes/bulk-delete', requireAuth, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const user = req.authUser!;
    const { ids } = req.body || {};
    if (!Array.isArray(ids) || ids.length === 0) {
      res.status(400).json({ success: false, message: 'Daftar ID catatan yang dipilih wajib diisi.' });
      return;
    }

    const requestedIds = Array.from(
      new Set(ids.filter((id: unknown): id is string => typeof id === 'string' && id.trim().length > 0))
    );
    if (requestedIds.length === 0) {
      res.status(400).json({ success: false, message: 'Tidak ada ID catatan yang valid untuk dihapus.' });
      return;
    }

    const requestedSet = new Set(requestedIds);
    const matchingNotes = dbState.notes.filter((n) => requestedSet.has(n.id));
    if (matchingNotes.length === 0) {
      res.status(404).json({ success: false, message: 'Catatan yang dipilih tidak ditemukan di database.' });
      return;
    }

    const authorizedIds = matchingNotes
      .filter((n) => canUserModifyNote(user, n))
      .map((n) => n.id);

    if (authorizedIds.length === 0) {
      res.status(403).json({
        success: false,
        message: 'Akses ditolak: Anda hanya dapat menghapus catatan yang Anda buat sendiri.',
      });
      return;
    }

    const deleteSet = new Set(authorizedIds);
    const previousNotes = [...dbState.notes];
    dbState.notes = dbState.notes.filter((n) => !deleteSet.has(n.id));

    try {
      await persistDbAsync();
    } catch (persistErr) {
      dbState.notes = previousNotes;
      persistLocalDiskDb();
      throw persistErr;
    }

    const skippedCount = matchingNotes.length - authorizedIds.length;
    res.json({
      success: true,
      deletedIds: authorizedIds,
      deletedCount: authorizedIds.length,
      skippedUnauthorizedCount: skippedCount,
      message:
        skippedCount > 0
          ? `Berhasil menghapus ${authorizedIds.length} catatan milik Anda (${skippedCount} catatan milik pengguna lain dilewati).`
          : `Berhasil menghapus ${authorizedIds.length} catatan belajar.`,
    });
  } catch (err) {
    console.error('[POST /api/notes/bulk-delete] Failed:', err);
    res.status(500).json({
      success: false,
      message: 'Terjadi kesalahan saat menghapus catatan dari database. Silakan coba kembali.',
    });
  }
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

app.post('/api/auth/reset-password', async (req: Request, res: Response): Promise<void> => {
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
    await persistDbAsync();
  }

  res.json({
    success: true,
    email: record.email,
    message: 'Kata sandi Anda berhasil diperbarui. Silakan login kembali dengan kata sandi baru.',
  });
});

// JSON 404 catch-all for unmatched /api/* endpoints (never return HTML 404 for API paths)
app.use('/api', (req: Request, res: Response): void => {
  res.status(404).json({
    success: false,
    code: 'ENDPOINT_NOT_FOUND',
    message: `Endpoint API ${req.method} ${req.originalUrl || req.url} tidak ditemukan di server.`,
  });
});

// Express JSON error boundary
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction): void => {
  console.error('[Express Error]', err);
  if (!res.headersSent) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Terjadi kesalahan internal pada server.',
    });
  }
});

export async function startServer() {
  if (!IS_SERVERLESS) {
    try {
      const dotenvPkg = 'dotenv';
      const dotenvMod = await import(dotenvPkg);
      dotenvMod.default?.config?.();
    } catch {
      // ignore missing .env
    }
  }
  const isProduction = process.env.NODE_ENV === 'production';

  if (!isProduction) {
    const vitePkg = 'vite';
    const { createServer: createViteServer } = await import(vitePkg);
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(ROOT_DIR, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(ROOT_DIR, 'dist', 'index.html'));
    });
  }

  const httpServer = http.createServer(app);
  const wsPkg = 'ws';
  const { WebSocketServer } = await import(wsPkg);
  const wss = new WebSocketServer({ noServer: true });

  httpServer.on('upgrade', (request, socket, head) => {
    try {
      const parsedUrl = new URL(request.url || '/', 'http://localhost');
      if (parsedUrl.pathname !== '/ws') {
        return;
      }

      const queryToken = parsedUrl.searchParams.get('token') || '';
      const cookies = parseCookies(request.headers.cookie);
      const cookieToken = cookies[SESSION_COOKIE_NAME] || '';
      const token = queryToken || cookieToken;
      const payload = verifyAuthToken(token);

      if (!payload) {
        socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
        socket.destroy();
        return;
      }

      const user = dbState.users.find((u) => u.id === payload.userId);
      if (!user || user.role !== payload.role) {
        socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
        socket.destroy();
        return;
      }

      wss.handleUpgrade(request, socket, head, (ws: RealtimeSocket) => {
        wss.emit('connection', ws, user);
      });
    } catch {
      socket.destroy();
    }
  });

  wss.on('connection', (ws: RealtimeSocket, user: StoredUser) => {
    let userSockets = wsClientsByUserId.get(user.id);
    if (!userSockets) {
      userSockets = new Set<RealtimeSocket>();
      wsClientsByUserId.set(user.id, userSockets);
    }
    userSockets.add(ws);
    wsUserInfo.set(ws, { userId: user.id, role: user.role, grade: user.grade });

    sendWsPayload(ws, {
      type: 'ws:connected',
      userId: user.id,
      role: user.role,
    });

    ws.on('close', () => {
      const set = wsClientsByUserId.get(user.id);
      if (set) {
        set.delete(ws);
        if (set.size === 0) {
          wsClientsByUserId.delete(user.id);
        }
      }
    });

    ws.on('error', () => {
      // handled cleanly on close
    });
  });

  const heartbeatInterval = setInterval(() => {
    for (const socketSet of wsClientsByUserId.values()) {
      for (const ws of socketSet) {
        if (ws.readyState === WS_OPEN_STATE) {
          ws.ping();
        }
      }
    }
  }, 30000);

  httpServer.on('close', () => {
    clearInterval(heartbeatInterval);
  });

  httpServer.listen(Number(PORT), '0.0.0.0', () => {
    console.log(`SchoolHub server is running on http://localhost:${PORT}`);
  });
}

export default app;
