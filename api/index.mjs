// api/_app.ts
import express from "express";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import crypto from "crypto";
import bcrypt from "bcryptjs";
var IS_SERVERLESS = Boolean(
  process.env.VERCEL || process.env.VERCEL_ENV || process.env.VERCEL_URL || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.LAMBDA_TASK_ROOT
);
var getRuntimeDirname = () => {
  try {
    if (typeof import.meta !== "undefined" && import.meta.url) {
      return path.dirname(fileURLToPath(import.meta.url));
    }
  } catch {
  }
  return process.cwd();
};
var __dirname = getRuntimeDirname();
var ROOT_DIR = path.basename(__dirname) === "api" ? path.resolve(__dirname, "..") : __dirname;
var DATA_DIR = IS_SERVERLESS ? path.join("/tmp", "schoolhub-data") : path.resolve(ROOT_DIR, ".data");
var DB_FILE = path.resolve(DATA_DIR, "schoolhub-db.json");
var portArgIndex = process.argv.indexOf("--port");
var cliPort = portArgIndex !== -1 && process.argv[portArgIndex + 1] ? Number(process.argv[portArgIndex + 1]) : null;
var PORT = cliPort || (process.env.APP_PORT ? Number(process.env.APP_PORT) : process.env.PORT && process.env.PORT !== "8080" ? Number(process.env.PORT) : 3e3);
var app = express();
var isOriginAllowedServer = (origin) => {
  if (!origin) return false;
  const customOrigins = (process.env.CORS_ALLOWED_ORIGINS || "").trim();
  if (customOrigins) {
    return customOrigins.split(",").some((item) => {
      const trimmed = item.trim().replace(/\/+$/, "");
      return trimmed !== "*" && trimmed.toLowerCase() === origin.replace(/\/+$/, "").toLowerCase();
    });
  }
  const lower = origin.toLowerCase();
  return lower.startsWith("http://localhost") || lower.startsWith("http://127.0.0.1") || lower.endsWith(".vercel.app") || lower.endsWith(".run.app");
};
app.use((req, res, next) => {
  if (req.url && req.url.length > 1) {
    const qIdx = req.url.indexOf("?");
    const pathPart = qIdx >= 0 ? req.url.slice(0, qIdx) : req.url;
    const queryPart = qIdx >= 0 ? req.url.slice(qIdx) : "";
    if (pathPart.startsWith("/api/") && pathPart.endsWith("/")) {
      req.url = `${pathPart.replace(/\/+$/, "")}${queryPart}`;
    }
  }
  const origin = req.headers.origin;
  if (origin && isOriginAllowedServer(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Credentials", "true");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Requested-With");
  }
  if (req.method === "OPTIONS") {
    res.status(204).end();
    return;
  }
  next();
});
app.use((req, _res, next) => {
  try {
    const body = req.body;
    if (body !== void 0 && body !== null && typeof body === "object" && !Buffer.isBuffer(body) && !req._body) {
      req._body = true;
    }
  } catch {
  }
  next();
});
app.use(express.json({ limit: "15mb" }));
var cleanEnvVal = (val) => (val || "").trim().replace(/^["']+|["']+$/g, "").trim();
var SCHOOL_NAME = (cleanEnvVal(process.env.SCHOOL_NAME) || "SMKN 46 Jakarta").replace(/SMK Negeri 46 Jakarta/gi, "SMKN 46 Jakarta");
var SCHOOL_DOMAIN = cleanEnvVal(process.env.SCHOOL_DOMAIN).toLowerCase().replace(/^@+/, "") || "smkn46jkt.sch.id";
var SESSION_SECRET_FILE = path.resolve(DATA_DIR, ".session_secret");
var ENV_SESSION_SECRET = cleanEnvVal(process.env.SESSION_SECRET || process.env.JWT_SECRET);
var loadOrCreateSessionSecret = () => {
  if (ENV_SESSION_SECRET) return ENV_SESSION_SECRET;
  if (IS_SERVERLESS) {
    return crypto.randomBytes(32).toString("hex");
  }
  try {
    const dir = path.dirname(SESSION_SECRET_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    if (fs.existsSync(SESSION_SECRET_FILE)) {
      const existing = fs.readFileSync(SESSION_SECRET_FILE, "utf8").trim();
      if (existing.length >= 32) return existing;
    }
    const fresh = crypto.randomBytes(32).toString("hex");
    fs.writeFileSync(SESSION_SECRET_FILE, fresh, { encoding: "utf8", mode: 384 });
    return fresh;
  } catch {
    return crypto.randomBytes(32).toString("hex");
  }
};
var SESSION_SECRET = loadOrCreateSessionSecret();
var ALLOWED_WEEKDAYS = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat"];
var RESERVED_ADMIN_USERNAMES = /* @__PURE__ */ new Set([
  "admin",
  "administrator",
  "superadmin",
  "root",
  "sysadmin",
  "adm",
  "operator",
  "staffadmin"
]);
var ADMIN_USERNAME_PREFIXES = ["admin.", "admin_", "admin-", "adm.", "adm_", "adm-"];
var SEED_ADMIN_SCRYPT_HASH = "scrypt$schoolhub_adm_seed_salt_46jkt$8f8dfa6a02c6949fda6012e3c9b1a9c369ad2da53c14a7ea7fb804ca427781d8bb12f979ca721f0bac1ad160113724e53fb159d5d84625f563cba7428aa4e014";
var CURRENT_LEGACY_SALT = "smkn46jkt_schoolhub_2026_sec_salt!";
var PREV_LEGACY_SALT_B64 = "c21rbjFqa3Rfc2Nob29saHViXzIwMjZfc2VjX3NhbHQh";
var computeLegacyHash = (plainPassword, salt) => {
  const input = plainPassword + salt;
  let hash1 = 2166136261;
  let hash2 = 1437226410;
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    hash1 ^= code;
    hash1 = hash1 * 16777619 >>> 0;
    hash2 = (hash2 << 5) - hash2 + code >>> 0;
  }
  return `sh_sec_${hash1.toString(16).padStart(8, "0")}${hash2.toString(16).padStart(8, "0")}`;
};
var hashPasswordScrypt = (plainPassword) => {
  return bcrypt.hashSync(plainPassword, 10);
};
var verifyStoredPassword = (plainPassword, storedHash) => {
  if (!storedHash || !plainPassword) return false;
  if (storedHash.startsWith("$2a$") || storedHash.startsWith("$2b$") || storedHash.startsWith("$2y$")) {
    try {
      return bcrypt.compareSync(plainPassword, storedHash);
    } catch {
      return false;
    }
  }
  if (storedHash.startsWith("scrypt$")) {
    const parts = storedHash.split("$");
    if (parts.length !== 3) return false;
    const [, salt, expectedHex] = parts;
    const derived = crypto.scryptSync(plainPassword, salt, 64);
    const expectedBuf = Buffer.from(expectedHex, "hex");
    if (derived.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(derived, expectedBuf);
  }
  if (computeLegacyHash(plainPassword, CURRENT_LEGACY_SALT) === storedHash) {
    return true;
  }
  try {
    const prevSalt = Buffer.from(PREV_LEGACY_SALT_B64, "base64").toString("utf8");
    if (computeLegacyHash(plainPassword, prevSalt) === storedHash) {
      return true;
    }
  } catch {
  }
  return false;
};
var defaultSeedAdmin = {
  id: "usr_admin_001",
  name: "Pak Ahmad Surya, S.Pd",
  username: "admin.ahmad",
  email: "admin@schoolhub.sch.id",
  passwordHash: SEED_ADMIN_SCRYPT_HASH,
  avatar: "https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=300&q=80",
  customAvatar: null,
  role: "admin",
  createdAt: "2024-01-01T08:00:00.000Z",
  accessLevel: "Super Administrator",
  school: SCHOOL_NAME,
  notificationsEnabled: {
    email: true,
    deadlineReminder: true,
    scheduleAlert: true,
    schoolInfo: true
  }
};
var defaultSeedSchedules = [
  {
    id: "sch_sen_1",
    day: "Senin",
    startTime: "07:00",
    endTime: "07:45",
    subject: "Upacara Bendera",
    teacher: "Kepala Sekolah & Tim Kesiswaan",
    room: "Lapangan Utama",
    color: "slate",
    notes: "Seragam putih abu-abu lengkap dengan dasi dan topi."
  },
  {
    id: "sch_sen_2",
    day: "Senin",
    startTime: "08:00",
    endTime: "09:30",
    subject: "Pemrograman Web",
    teacher: "Pak Budi Hartono, S.Kom",
    room: "Lab Komputer 2",
    color: "blue",
    notes: "Bawa laptop sendiri atau gunakan PC Lab no. urut absen."
  },
  {
    id: "sch_sen_3",
    day: "Senin",
    startTime: "09:45",
    endTime: "11:15",
    subject: "Bahasa Inggris",
    teacher: "Ibu Ratna Dewi, M.Pd",
    room: "Ruang Teori 302",
    color: "purple",
    notes: "Presentasi percakapan simulasi wawancara kerja."
  },
  {
    id: "sch_sen_4",
    day: "Senin",
    startTime: "11:30",
    endTime: "13:00",
    subject: "Matematika Terapan",
    teacher: "Pak Hendra Kusuma, M.Si",
    room: "Ruang Teori 302",
    color: "emerald",
    notes: "Kuis Bab 2: Matriks dan Determinan."
  },
  {
    id: "sch_sel_1",
    day: "Selasa",
    startTime: "07:30",
    endTime: "10:00",
    subject: "Basis Data",
    teacher: "Ibu Siti Rahmawati, M.Kom",
    room: "Lab Komputer 1",
    color: "amber",
    notes: "Praktik DDL & DML PostgreSQL dan indexing tabel."
  },
  {
    id: "sch_sel_2",
    day: "Selasa",
    startTime: "10:15",
    endTime: "12:30",
    subject: "Pemrograman Berorientasi Objek",
    teacher: "Pak Deni Ardiansyah, S.T",
    room: "Lab Software",
    color: "indigo",
    notes: "Implementasi konsep Polymorphism & Interface."
  },
  {
    id: "sch_rab_1",
    day: "Rabu",
    startTime: "07:30",
    endTime: "09:45",
    subject: "Produk Kreatif & Kewirausahaan",
    teacher: "Ibu Sri Wahyuni, S.E",
    room: "Ruang Teori 302",
    color: "rose",
    notes: "Evaluasi business plan startup digital kelompok."
  },
  {
    id: "sch_rab_2",
    day: "Rabu",
    startTime: "10:00",
    endTime: "12:00",
    subject: "Bahasa Indonesia",
    teacher: "Pak Joko Prasetyo, M.Pd",
    room: "Ruang Teori 302",
    color: "cyan",
    notes: "Teknik penulisan laporan ilmiah hasil riset."
  },
  {
    id: "sch_kam_1",
    day: "Kamis",
    startTime: "07:30",
    endTime: "10:00",
    subject: "Pemodelan Perangkat Lunak",
    teacher: "Pak Budi Hartono, S.Kom",
    room: "Lab Komputer 2",
    color: "purple",
    notes: "Diagram Use Case, Activity Diagram, dan Sequence Diagram."
  },
  {
    id: "sch_kam_2",
    day: "Kamis",
    startTime: "10:15",
    endTime: "12:00",
    subject: "Pendidikan Agama & Budi Pekerti",
    teacher: "Ustadz Ahmad Fauzi, S.Pd.I",
    room: "Masjid Sekolah / R. Agama",
    color: "emerald"
  },
  {
    id: "sch_jum_1",
    day: "Jumat",
    startTime: "07:00",
    endTime: "08:30",
    subject: "Senam Pagi & Literasi",
    teacher: "Guru PJOK & Tim Kesiswaan",
    room: "Halaman Olahraga",
    color: "cyan"
  },
  {
    id: "sch_jum_2",
    day: "Jumat",
    startTime: "08:45",
    endTime: "11:00",
    subject: "Pendidikan Pancasila",
    teacher: "Ibu Mega Suryani, S.Pd",
    room: "Ruang Teori 302",
    color: "amber"
  }
];
var ensureDbInitialized = () => {
  const initialData = {
    users: [defaultSeedAdmin],
    schedules: defaultSeedSchedules,
    tasks: [],
    notifications: [],
    submissions: []
  };
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(DB_FILE)) {
      fs.writeFileSync(DB_FILE, JSON.stringify(initialData, null, 2), "utf8");
      return initialData;
    }
    const raw = fs.readFileSync(DB_FILE, "utf8");
    const parsed = JSON.parse(raw);
    const users = Array.isArray(parsed.users) ? parsed.users : [defaultSeedAdmin];
    if (!users.some((u) => u.id === "usr_admin_001" || u.role === "admin")) {
      users.unshift(defaultSeedAdmin);
    }
    const schedules = Array.isArray(parsed.schedules) ? parsed.schedules : defaultSeedSchedules;
    const tasks = Array.isArray(parsed.tasks) ? parsed.tasks : [];
    const notifications = Array.isArray(parsed.notifications) ? parsed.notifications : [];
    const submissions = Array.isArray(parsed.submissions) ? parsed.submissions : [];
    return { users, schedules, tasks, notifications, submissions };
  } catch (err) {
    console.warn("[ensureDbInitialized] Using in-memory seed fallback:", err);
    return initialData;
  }
};
var dbState = ensureDbInitialized();
var SUPABASE_URL = cleanEnvVal(process.env.SUPABASE_URL).replace(/\/+$/, "");
var SUPABASE_SERVICE_KEY = cleanEnvVal(process.env.SUPABASE_SERVICE_ROLE_KEY);
var IS_SUPABASE_CONFIGURED = Boolean(SUPABASE_URL && SUPABASE_SERVICE_KEY);
var supabaseTableAvailable = IS_SUPABASE_CONFIGURED;
var supabaseLastError = null;
var supabaseSecretSynced = false;
var lastRemoteSyncAt = 0;
var persistLocalDiskDb = () => {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(DB_FILE, JSON.stringify(dbState, null, 2), "utf8");
  } catch (err) {
    console.warn("[persistLocalDiskDb] Unable to write local DB file:", err);
  }
};
var syncSupabaseRuntimeSecret = async () => {
  if (!supabaseTableAvailable || ENV_SESSION_SECRET || supabaseSecretSynced) return;
  try {
    const readRes = await fetch(`${SUPABASE_URL}/rest/v1/schoolhub_state?id=eq.runtime_config&select=data`, {
      headers: {
        apikey: SUPABASE_SERVICE_KEY,
        Authorization: `Bearer ${SUPABASE_SERVICE_KEY}`
      }
    });
    if (readRes.status === 404) {
      supabaseTableAvailable = false;
      return;
    }
    if (!readRes.ok) return;
    const rows = await readRes.json();
    const remoteSecret = rows?.[0]?.data?.sessionSecret;
    if (typeof remoteSecret === "string" && remoteSecret.length >= 32) {
      SESSION_SECRET = remoteSecret;
      supabaseSecretSynced = true;
      return;
    }
    const generated = SESSION_SECRET || crypto.randomBytes(32).toString("hex");
    await fetch(`${SUPABASE_URL}/rest/v1/schoolhub_state?on_conflict=id`, {
      method: "POST",
      headers: {
        apikey: SUPABASE_SERVICE_KEY,
        Authorization: `Bearer ${SUPABASE_SERVICE_KEY}`,
        "Content-Type": "application/json",
        Prefer: "resolution=ignore-duplicates"
      },
      body: JSON.stringify({
        id: "runtime_config",
        data: { sessionSecret: generated },
        updated_at: (/* @__PURE__ */ new Date()).toISOString()
      })
    });
    const rereadRes = await fetch(`${SUPABASE_URL}/rest/v1/schoolhub_state?id=eq.runtime_config&select=data`, {
      headers: {
        apikey: SUPABASE_SERVICE_KEY,
        Authorization: `Bearer ${SUPABASE_SERVICE_KEY}`
      }
    });
    if (rereadRes.ok) {
      const rereadRows = await rereadRes.json();
      const finalSecret = rereadRows?.[0]?.data?.sessionSecret;
      if (typeof finalSecret === "string" && finalSecret.length >= 32) {
        SESSION_SECRET = finalSecret;
      }
    }
    supabaseSecretSynced = true;
  } catch (err) {
    console.warn("[Supabase] Runtime secret sync warning:", err);
  }
};
var syncDbToSupabase = async () => {
  if (!supabaseTableAvailable) return;
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/schoolhub_state?on_conflict=id`, {
      method: "POST",
      headers: {
        apikey: SUPABASE_SERVICE_KEY,
        Authorization: `Bearer ${SUPABASE_SERVICE_KEY}`,
        "Content-Type": "application/json",
        Prefer: "resolution=merge-duplicates"
      },
      body: JSON.stringify({
        id: "main",
        data: dbState,
        updated_at: (/* @__PURE__ */ new Date()).toISOString()
      })
    });
    if (res.status === 404) {
      supabaseTableAvailable = false;
      supabaseLastError = "Tabel schoolhub_state belum ditemukan di Supabase.";
      console.warn("[Supabase] Table schoolhub_state not found; using local/tmp storage.");
    } else if (!res.ok) {
      supabaseLastError = `Supabase HTTP ${res.status}`;
      console.warn("[Supabase] Failed to sync state:", res.status);
    } else {
      supabaseLastError = null;
    }
  } catch (err) {
    supabaseLastError = err instanceof Error ? err.message : String(err);
    console.warn("[Supabase] Sync error:", err);
  }
};
var ensureRemoteDbLoaded = async (force = false) => {
  if (!supabaseTableAvailable) return;
  const ttlMs = IS_SERVERLESS ? 400 : 2e3;
  if (!force && Date.now() - lastRemoteSyncAt < ttlMs) return;
  try {
    await syncSupabaseRuntimeSecret();
    const res = await fetch(`${SUPABASE_URL}/rest/v1/schoolhub_state?id=eq.main&select=data`, {
      headers: {
        apikey: SUPABASE_SERVICE_KEY,
        Authorization: `Bearer ${SUPABASE_SERVICE_KEY}`
      }
    });
    if (res.status === 404) {
      supabaseTableAvailable = false;
      supabaseLastError = "Tabel schoolhub_state belum ditemukan di Supabase.";
      return;
    }
    if (!res.ok) {
      supabaseLastError = `Supabase HTTP ${res.status}`;
      return;
    }
    const rows = await res.json();
    lastRemoteSyncAt = Date.now();
    supabaseLastError = null;
    if (Array.isArray(rows) && rows.length > 0 && rows[0]?.data) {
      const remote = rows[0].data;
      const users = Array.isArray(remote.users) ? remote.users : [defaultSeedAdmin];
      if (!users.some((u) => u.id === "usr_admin_001" || u.role === "admin")) {
        users.unshift(defaultSeedAdmin);
      }
      dbState = {
        users,
        schedules: Array.isArray(remote.schedules) ? remote.schedules : defaultSeedSchedules,
        tasks: Array.isArray(remote.tasks) ? remote.tasks : [],
        notifications: Array.isArray(remote.notifications) ? remote.notifications : [],
        submissions: Array.isArray(remote.submissions) ? remote.submissions : []
      };
      persistLocalDiskDb();
    } else if (Array.isArray(rows) && rows.length === 0) {
      await syncDbToSupabase();
    }
  } catch (err) {
    supabaseLastError = err instanceof Error ? err.message : String(err);
    console.warn("[Supabase] Load error:", err);
  }
};
var persistDbAsync = async () => {
  persistLocalDiskDb();
  await syncDbToSupabase();
  lastRemoteSyncAt = Date.now();
};
var getStorageMode = () => {
  if (supabaseTableAvailable) return "supabase";
  return IS_SERVERLESS ? "ephemeral-tmp" : "local-disk";
};
app.use("/api", async (req, _res, next) => {
  try {
    const isMutation = req.method !== "GET" && req.method !== "HEAD" && req.method !== "OPTIONS";
    await ensureRemoteDbLoaded(isMutation);
  } catch (err) {
    console.warn("[API middleware] Remote DB sync error:", err);
  }
  next();
});
var sanitizeUser = (user) => {
  const { passwordHash: _removed, ...safeUser } = user;
  return safeUser;
};
var isReservedAdminUsername = (username) => {
  const clean = username.trim().toLowerCase();
  if (!clean) return false;
  if (RESERVED_ADMIN_USERNAMES.has(clean)) return true;
  return ADMIN_USERNAME_PREFIXES.some((prefix) => clean.startsWith(prefix));
};
var validateBackendUsernameForRole = (username, role) => {
  if (typeof username !== "string" || !username.trim()) {
    return { isValid: false, cleanUsername: "", error: "Username wajib diisi." };
  }
  const cleanUsername = username.trim().toLowerCase();
  if (!/^[a-z0-9._-]{3,32}$/.test(cleanUsername)) {
    return {
      isValid: false,
      cleanUsername,
      error: "Username harus 3\u201332 karakter (hanya huruf kecil, angka, titik, underscore, atau tanda hubung)."
    };
  }
  const isAdminPattern = isReservedAdminUsername(cleanUsername);
  if (role === "admin" && !isAdminPattern) {
    return {
      isValid: false,
      cleanUsername,
      error: "Username Admin wajib menggunakan format khusus Admin (diawali admin., admin_, admin-, adm., adm_, atau adm-)."
    };
  }
  if (role !== "admin" && isAdminPattern) {
    return {
      isValid: false,
      cleanUsername,
      error: `Username "${cleanUsername}" dikhususkan untuk Admin dan tidak boleh digunakan oleh akun Guru atau Siswa.`
    };
  }
  return { isValid: true, cleanUsername };
};
var validateBackendSchoolEmail = (email) => {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail) {
    return { isValid: false, cleanEmail, error: "Alamat email wajib diisi." };
  }
  const generalEmailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  if (!generalEmailRegex.test(cleanEmail)) {
    return {
      isValid: false,
      cleanEmail,
      error: `Format email tidak valid (contoh: nama@${SCHOOL_DOMAIN}).`
    };
  }
  const parts = cleanEmail.split("@");
  if (parts.length !== 2 || parts[0].length < 2) {
    return { isValid: false, cleanEmail, error: "Format alamat email tidak valid." };
  }
  const [, domainPart] = parts;
  if (domainPart !== SCHOOL_DOMAIN) {
    return {
      isValid: false,
      cleanEmail,
      error: `Email wajib menggunakan domain resmi ${SCHOOL_NAME} (@${SCHOOL_DOMAIN}). Domain "${domainPart}" ditolak.`
    };
  }
  return { isValid: true, cleanEmail };
};
var isAllowedWeekday = (day) => {
  return typeof day === "string" && ALLOWED_WEEKDAYS.includes(day);
};
var canManageScheduleBackend = (user, schedule) => {
  if (user.role === "admin") return true;
  if (user.role !== "guru") return false;
  if (!schedule) return true;
  if (schedule.createdBy && schedule.createdBy === user.id) return true;
  const teacherLower = (schedule.teacher || "").trim().toLowerCase();
  const userNameLower = (user.name || "").trim().toLowerCase();
  if (userNameLower && teacherLower && (teacherLower === userNameLower || teacherLower.includes(userNameLower))) {
    return true;
  }
  if (user.subjectTaught && schedule.subject && schedule.subject.trim().toLowerCase() === user.subjectTaught.trim().toLowerCase()) {
    return true;
  }
  return false;
};
var signAuthToken = (user) => {
  const payload = {
    userId: user.id,
    role: user.role,
    username: user.username,
    exp: Date.now() + 7 * 24 * 60 * 60 * 1e3
    // 7 days
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto.createHmac("sha256", SESSION_SECRET).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
};
var verifyAuthToken = (token) => {
  if (!token || !token.includes(".")) return null;
  const [encoded, sig] = token.split(".");
  if (!encoded || !sig) return null;
  const expectedSig = crypto.createHmac("sha256", SESSION_SECRET).update(encoded).digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    if (!payload.userId || !payload.role || Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
};
var SESSION_COOKIE_NAME = "schoolhub_session";
var parseCookies = (cookieHeader) => {
  const cookies = {};
  if (!cookieHeader) return cookies;
  for (const part of cookieHeader.split(";")) {
    const eqIndex = part.indexOf("=");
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
var isHttpsRequest = (req) => {
  const forwardedProto = req.headers["x-forwarded-proto"];
  if (typeof forwardedProto === "string" && forwardedProto.split(",")[0].trim() === "https") {
    return true;
  }
  return Boolean(req.secure);
};
var setSessionCookie = (res, req, token) => {
  const isSecure = isHttpsRequest(req);
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    `Max-Age=${7 * 24 * 60 * 60}`,
    isSecure ? "SameSite=None" : "SameSite=Lax"
  ];
  if (isSecure) {
    attrs.push("Secure", "Partitioned");
  }
  res.setHeader("Set-Cookie", attrs.join("; "));
};
var clearSessionCookie = (res, req) => {
  const isSecure = isHttpsRequest(req);
  const attrs = [
    `${SESSION_COOKIE_NAME}=`,
    "Path=/",
    "HttpOnly",
    "Max-Age=0",
    isSecure ? "SameSite=None" : "SameSite=Lax"
  ];
  if (isSecure) {
    attrs.push("Secure", "Partitioned");
  }
  res.setHeader("Set-Cookie", attrs.join("; "));
};
var requireAuth = (req, res, next) => {
  const authHeader = req.headers.authorization || "";
  const bearerToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  const cookies = parseCookies(req.headers.cookie);
  const cookieToken = cookies[SESSION_COOKIE_NAME] || "";
  const token = bearerToken || cookieToken;
  const isMutating = req.method !== "GET" && req.method !== "HEAD" && req.method !== "OPTIONS";
  if (!bearerToken && cookieToken && isMutating) {
    const hasAppHeader = req.headers["x-requested-with"] === "SchoolHub";
    if (!hasAppHeader) {
      res.status(403).json({ success: false, message: "Permintaan tidak valid (header keamanan diperlukan)." });
      return;
    }
  }
  const payload = verifyAuthToken(token);
  if (!payload) {
    res.status(401).json({ success: false, message: "Sesi otentikasi tidak valid atau telah berakhir. Silakan login kembali." });
    return;
  }
  const user = dbState.users.find((u) => u.id === payload.userId);
  if (!user || user.role !== payload.role) {
    res.status(401).json({ success: false, message: "Akun pengguna tidak ditemukan atau hak akses berubah." });
    return;
  }
  req.authUser = user;
  next();
};
var requireAdminAuth = (req, res, next) => {
  requireAuth(req, res, () => {
    if (!req.authUser || req.authUser.role !== "admin") {
      res.status(403).json({
        success: false,
        message: "Akses ditolak: Hanya Administrator terotorisasi yang dapat mengakses fitur ini."
      });
      return;
    }
    next();
  });
};
var WS_OPEN_STATE = 1;
var wsClientsByUserId = /* @__PURE__ */ new Map();
var wsUserInfo = /* @__PURE__ */ new WeakMap();
var isTaskTargetedToStudent = (task, studentGrade) => {
  const target = (task.targetGrade || "").trim();
  if (!target || target.toLowerCase() === "semua kelas") return true;
  if (!studentGrade) return false;
  return target.toLowerCase() === studentGrade.trim().toLowerCase();
};
var sendWsPayload = (ws, payload) => {
  if (ws.readyState === WS_OPEN_STATE) {
    try {
      ws.send(JSON.stringify(payload));
    } catch {
    }
  }
};
var broadcastTaskEvent = (payload, targetGrade) => {
  for (const socketSet of wsClientsByUserId.values()) {
    for (const ws of socketSet) {
      const info = wsUserInfo.get(ws);
      if (info?.role === "siswa" && targetGrade && !isTaskTargetedToStudent({ targetGrade }, info.grade)) {
        continue;
      }
      sendWsPayload(ws, payload);
    }
  }
};
var sendNotificationToUser = (userId, notification) => {
  const socketSet = wsClientsByUserId.get(userId);
  if (!socketSet) return;
  for (const ws of socketSet) {
    sendWsPayload(ws, { type: "notification:created", notification });
  }
};
var broadcastSubmissionEvent = (eventType, data, studentId) => {
  for (const [uid, socketSet] of wsClientsByUserId.entries()) {
    for (const ws of socketSet) {
      const info = wsUserInfo.get(ws);
      if (!info) continue;
      if (uid === studentId || info.role === "guru" || info.role === "admin") {
        sendWsPayload(ws, { type: eventType, ...data });
      }
    }
  }
};
var formatDeadlineIndonesian = (deadlineStr) => {
  if (!deadlineStr) return "-";
  const parsed = new Date(deadlineStr);
  if (Number.isNaN(parsed.getTime())) return deadlineStr;
  const months = [
    "Januari",
    "Februari",
    "Maret",
    "April",
    "Mei",
    "Juni",
    "Juli",
    "Agustus",
    "September",
    "Oktober",
    "November",
    "Desember"
  ];
  const day = parsed.getDate();
  const month = months[parsed.getMonth()];
  const year = parsed.getFullYear();
  const hh = String(parsed.getHours()).padStart(2, "0");
  const mm = String(parsed.getMinutes()).padStart(2, "0");
  return `${day} ${month} ${year}, ${hh}:${mm}`;
};
var buildHealthPayload = async () => {
  let supabaseConnected = false;
  if (IS_SUPABASE_CONFIGURED) {
    try {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/schoolhub_state?id=eq.main&select=id`, {
        headers: {
          apikey: SUPABASE_SERVICE_KEY,
          Authorization: `Bearer ${SUPABASE_SERVICE_KEY}`
        }
      });
      if (res.status === 404) {
        supabaseTableAvailable = false;
        supabaseConnected = false;
        supabaseLastError = "Tabel schoolhub_state belum ditemukan di Supabase.";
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
    status: "ok",
    service: "schoolhub-vercel-express-api",
    runtime: IS_SERVERLESS ? "vercel-serverless" : "node-express",
    storageMode: getStorageMode(),
    supabaseConfigured: IS_SUPABASE_CONFIGURED,
    supabaseConnected,
    dbError: supabaseLastError || void 0,
    school: SCHOOL_NAME,
    emailDomain: `@${SCHOOL_DOMAIN}`,
    allowedScheduleDays: ALLOWED_WEEKDAYS,
    port: PORT
  };
};
app.get("/health", async (_req, res) => {
  const payload = await buildHealthPayload();
  res.status(payload.status === "ok" ? 200 : 503).json(payload);
});
app.get("/api/health", async (_req, res) => {
  const payload = await buildHealthPayload();
  res.status(payload.status === "ok" ? 200 : 503).json(payload);
});
app.post("/api/sync/bootstrap", async (req, res) => {
  try {
    const { accounts = [], schedules = [] } = req.body || {};
    let changed = false;
    if (Array.isArray(accounts)) {
      for (const acc of accounts) {
        if (!acc || typeof acc.id !== "string" || typeof acc.username !== "string" || typeof acc.email !== "string") {
          continue;
        }
        const exists = dbState.users.some(
          (u) => u.id === acc.id || u.username.toLowerCase() === acc.username.trim().toLowerCase() || u.email.toLowerCase() === acc.email.trim().toLowerCase()
        );
        if (exists) continue;
        const role = acc.role === "admin" || acc.role === "guru" || acc.role === "siswa" ? acc.role : "siswa";
        const cleanUsername = acc.username.trim().toLowerCase();
        if (role !== "admin" && isReservedAdminUsername(cleanUsername)) {
          continue;
        }
        if (role === "admin") {
          continue;
        }
        let passwordHash = "";
        if (typeof acc.password === "string" && acc.password.trim()) {
          if (acc.password.startsWith("scrypt$") || acc.password.startsWith("sh_sec_")) {
            passwordHash = acc.password;
          } else {
            passwordHash = hashPasswordScrypt(acc.password);
          }
        } else {
          passwordHash = hashPasswordScrypt(crypto.randomBytes(12).toString("hex"));
        }
        dbState.users.push({
          id: acc.id,
          name: String(acc.name || cleanUsername),
          username: cleanUsername,
          email: acc.email.trim().toLowerCase(),
          passwordHash,
          avatar: String(acc.avatar || "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80"),
          customAvatar: acc.customAvatar || null,
          role,
          createdAt: acc.createdAt || (/* @__PURE__ */ new Date()).toISOString(),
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
            schoolInfo: true
          }
        });
        changed = true;
      }
    }
    if (Array.isArray(schedules)) {
      for (const sch of schedules) {
        if (!sch || typeof sch.id !== "string" || typeof sch.subject !== "string" || typeof sch.day !== "string") {
          continue;
        }
        const exists = dbState.schedules.some((s) => s.id === sch.id);
        if (!exists) {
          dbState.schedules.push({
            id: sch.id,
            subject: sch.subject,
            teacher: String(sch.teacher || ""),
            day: sch.day,
            startTime: String(sch.startTime || "08:00"),
            endTime: String(sch.endTime || "09:30"),
            room: String(sch.room || "Ruang Teori"),
            color: String(sch.color || "amber"),
            grade: sch.grade,
            notes: sch.notes,
            createdBy: sch.createdBy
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
      schedules: dbState.schedules
    });
  } catch (err) {
    console.error("Error in bootstrap sync:", err);
    res.status(500).json({ success: false, message: "Gagal menyinkronkan data server." });
  }
});
app.post("/api/auth/validate-email", (req, res) => {
  const { email } = req.body || {};
  if (!email || typeof email !== "string") {
    res.status(400).json({ valid: false, message: "Alamat email wajib diisi." });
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
    school: SCHOOL_NAME
  });
});
app.post("/api/auth/admin/login", async (req, res) => {
  const { username, password } = req.body || {};
  if (!username || typeof username !== "string" || !password || typeof password !== "string") {
    res.status(400).json({
      success: false,
      message: "Username khusus Admin dan kata sandi wajib diisi."
    });
    return;
  }
  const cleanUsername = username.trim().toLowerCase();
  if (cleanUsername.includes("@")) {
    res.status(400).json({
      success: false,
      message: "Login Admin wajib menggunakan Username khusus Admin, bukan alamat email."
    });
    return;
  }
  const user = dbState.users.find((u) => u.username.toLowerCase() === cleanUsername);
  if (!user) {
    res.status(401).json({
      success: false,
      message: "Username Admin atau kata sandi salah."
    });
    return;
  }
  if (user.role !== "admin") {
    res.status(403).json({
      success: false,
      message: "Akses ditolak: Akun Guru/Siswa tidak dapat login melalui portal khusus Admin."
    });
    return;
  }
  if (!verifyStoredPassword(password, user.passwordHash)) {
    res.status(401).json({
      success: false,
      message: "Kata sandi Admin salah."
    });
    return;
  }
  if (!user.passwordHash.startsWith("$2a$") && !user.passwordHash.startsWith("$2b$") && !user.passwordHash.startsWith("scrypt$")) {
    user.passwordHash = hashPasswordScrypt(password);
    await persistDbAsync();
  }
  const token = signAuthToken(user);
  setSessionCookie(res, req, token);
  res.json({
    success: true,
    token,
    user: sanitizeUser(user),
    message: `Selamat datang Administrator ${user.name}.`
  });
});
app.post("/api/auth/login", async (req, res) => {
  const { identifier, password } = req.body || {};
  if (!identifier || typeof identifier !== "string" || !password || typeof password !== "string") {
    res.status(400).json({
      success: false,
      message: "Email sekolah / username dan kata sandi wajib diisi."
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
      message: "Akun belum terdaftar. Silakan registrasi terlebih dahulu sebagai Guru atau Siswa."
    });
    return;
  }
  if (!verifyStoredPassword(password, user.passwordHash)) {
    res.status(401).json({
      success: false,
      message: "Kata sandi yang Anda masukkan salah."
    });
    return;
  }
  if (!user.passwordHash.startsWith("$2a$") && !user.passwordHash.startsWith("$2b$") && !user.passwordHash.startsWith("scrypt$")) {
    user.passwordHash = hashPasswordScrypt(password);
    await persistDbAsync();
  }
  const token = signAuthToken(user);
  setSessionCookie(res, req, token);
  res.json({
    success: true,
    token,
    user: sanitizeUser(user),
    message: `Selamat datang kembali, ${user.name}!`
  });
});
app.post("/api/auth/register", async (req, res) => {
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
      nip
    } = req.body || {};
    if (role === "admin" || role !== "guru" && role !== "siswa") {
      res.status(403).json({
        success: false,
        message: "Akses ditolak: Registrasi publik hanya tersedia untuk role Guru dan Siswa. Akun Admin tidak dapat didaftarkan melalui formulir publik."
      });
      return;
    }
    if (!name || typeof name !== "string" || !name.trim()) {
      res.status(400).json({ success: false, message: "Nama lengkap wajib diisi." });
      return;
    }
    const usernameCheck = validateBackendUsernameForRole(username, role);
    if (!usernameCheck.isValid) {
      const status = typeof username === "string" && isReservedAdminUsername(username) ? 403 : 400;
      res.status(status).json({ success: false, message: usernameCheck.error });
      return;
    }
    if (typeof email !== "string") {
      res.status(400).json({ success: false, message: "Alamat email wajib diisi." });
      return;
    }
    const emailCheck = validateBackendSchoolEmail(email);
    if (!emailCheck.isValid) {
      res.status(400).json({ success: false, message: emailCheck.error });
      return;
    }
    if (!password || typeof password !== "string" || password.length < 6) {
      res.status(400).json({ success: false, message: "Kata sandi minimal 6 karakter." });
      return;
    }
    if (confirmPassword !== void 0 && confirmPassword !== password) {
      res.status(400).json({ success: false, message: "Konfirmasi kata sandi tidak cocok." });
      return;
    }
    const adminCollision = dbState.users.some(
      (u) => u.role === "admin" && u.username.toLowerCase() === usernameCheck.cleanUsername
    );
    if (adminCollision) {
      res.status(403).json({
        success: false,
        message: "Username tersebut milik akun Admin dan tidak boleh digunakan oleh Guru atau Siswa."
      });
      return;
    }
    const usernameExists = dbState.users.some(
      (u) => u.username.toLowerCase() === usernameCheck.cleanUsername
    );
    if (usernameExists) {
      res.status(409).json({
        success: false,
        message: "Username sudah digunakan oleh pengguna lain. Silakan pilih username lain."
      });
      return;
    }
    const emailExists = dbState.users.some(
      (u) => u.email.toLowerCase() === emailCheck.cleanEmail
    );
    if (emailExists) {
      res.status(409).json({
        success: false,
        message: "Email sudah terdaftar. Silakan gunakan email lain atau login."
      });
      return;
    }
    const validRole = role;
    const defaultAvatars = {
      siswa: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80",
      guru: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=300&q=80"
    };
    const newUser = {
      id: `usr_${validRole}_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`,
      name: name.trim(),
      username: usernameCheck.cleanUsername,
      email: emailCheck.cleanEmail,
      passwordHash: hashPasswordScrypt(password),
      avatar: defaultAvatars[validRole],
      customAvatar: null,
      role: validRole,
      createdAt: (/* @__PURE__ */ new Date()).toISOString(),
      grade: role === "siswa" ? typeof grade === "string" && grade.trim() ? grade.trim() : "X RPL 1" : void 0,
      major: role === "siswa" ? typeof major === "string" && major.trim() ? major.trim() : "Rekayasa Perangkat Lunak" : void 0,
      school: SCHOOL_NAME,
      nisn: role === "siswa" ? typeof nisn === "string" && nisn.trim() ? nisn.trim() : `00${Math.floor(1e7 + Math.random() * 9e7)}` : void 0,
      streakDays: role === "siswa" ? 1 : void 0,
      totalStudyHours: role === "siswa" ? 0 : void 0,
      completedTasksCount: 0,
      pomodoroSessionsCount: 0,
      subjectTaught: role === "guru" && typeof subjectTaught === "string" && subjectTaught.trim() ? subjectTaught.trim() : void 0,
      nip: role === "guru" && typeof nip === "string" && nip.trim() ? nip.trim() : void 0,
      notificationsEnabled: {
        email: true,
        deadlineReminder: true,
        scheduleAlert: true,
        schoolInfo: true
      }
    };
    dbState.users.push(newUser);
    await persistDbAsync();
    const token = signAuthToken(newUser);
    setSessionCookie(res, req, token);
    res.status(201).json({
      success: true,
      token,
      user: sanitizeUser(newUser),
      message: `Registrasi berhasil! Akun ${role.toUpperCase()} telah aktif.`
    });
  } catch (err) {
    console.error("[POST /api/auth/register] Failed to register user:", err);
    res.status(500).json({
      success: false,
      message: "Terjadi kesalahan pada server database saat mendaftarkan akun. Silakan coba kembali."
    });
  }
});
app.put("/api/auth/profile", requireAuth, async (req, res) => {
  const user = req.authUser;
  const body = req.body || {};
  if (body.role !== void 0 && body.role !== user.role) {
    res.status(403).json({
      success: false,
      message: "Akses ditolak: Anda tidak diperbolehkan mengubah role akun Anda sendiri."
    });
    return;
  }
  let nextUsername = user.username;
  if (typeof body.username === "string" && body.username.trim().toLowerCase() !== user.username.toLowerCase()) {
    const usernameCheck = validateBackendUsernameForRole(body.username, user.role);
    if (!usernameCheck.isValid) {
      res.status(400).json({ success: false, message: usernameCheck.error });
      return;
    }
    const collision = dbState.users.some(
      (u) => u.id !== user.id && u.username.toLowerCase() === usernameCheck.cleanUsername
    );
    if (collision) {
      res.status(409).json({ success: false, message: "Username tersebut sudah digunakan oleh akun lain." });
      return;
    }
    nextUsername = usernameCheck.cleanUsername;
  }
  let nextEmail = user.email;
  if (typeof body.email === "string" && body.email.trim().toLowerCase() !== user.email.toLowerCase()) {
    const emailCheck = validateBackendSchoolEmail(body.email);
    if (!emailCheck.isValid) {
      res.status(400).json({ success: false, message: emailCheck.error });
      return;
    }
    const duplicateEmail = dbState.users.some(
      (u) => u.id !== user.id && u.email.toLowerCase() === emailCheck.cleanEmail
    );
    if (duplicateEmail) {
      res.status(409).json({ success: false, message: "Email tersebut sudah digunakan oleh akun lain." });
      return;
    }
    nextEmail = emailCheck.cleanEmail;
  }
  user.name = typeof body.name === "string" && body.name.trim() ? body.name.trim() : user.name;
  user.username = nextUsername;
  user.email = nextEmail;
  if (typeof body.school === "string" && body.school.trim()) {
    user.school = body.school.trim();
  }
  if (typeof body.avatar === "string" && body.avatar.trim()) {
    user.avatar = body.avatar.trim();
  }
  if (user.role === "siswa") {
    if (typeof body.grade === "string") user.grade = body.grade.trim();
    if (typeof body.major === "string") user.major = body.major.trim();
    if (typeof body.nisn === "string") user.nisn = body.nisn.trim();
  }
  if (user.role === "guru") {
    if (typeof body.subjectTaught === "string") user.subjectTaught = body.subjectTaught.trim();
  }
  await persistDbAsync();
  res.json({
    success: true,
    user: sanitizeUser(user),
    message: "Profil berhasil diperbarui."
  });
});
app.post("/api/auth/change-password", requireAuth, async (req, res) => {
  const user = req.authUser;
  const { newPassword } = req.body || {};
  if (!newPassword || typeof newPassword !== "string" || newPassword.length < 6) {
    res.status(400).json({ success: false, message: "Kata sandi baru minimal 6 karakter." });
    return;
  }
  user.passwordHash = hashPasswordScrypt(newPassword);
  await persistDbAsync();
  res.json({ success: true, message: "Kata sandi berhasil diperbarui dengan aman!" });
});
app.post("/api/auth/logout", (req, res) => {
  clearSessionCookie(res, req);
  res.json({ success: true, message: "Berhasil keluar dari sesi." });
});
app.get("/api/auth/me", requireAuth, (req, res) => {
  const user = req.authUser;
  const refreshedToken = signAuthToken(user);
  res.json({
    success: true,
    token: refreshedToken,
    user: sanitizeUser(user)
  });
});
app.get("/api/admin/accounts", requireAdminAuth, (_req, res) => {
  res.json({
    success: true,
    accounts: dbState.users.map(sanitizeUser)
  });
});
app.post("/api/admin/accounts", requireAdminAuth, async (req, res) => {
  const { name, username, email, password, role, grade, major, subjectTaught, accessLevel } = req.body || {};
  if (role !== "admin" && role !== "guru" && role !== "siswa") {
    res.status(400).json({ success: false, message: "Role akun tidak valid." });
    return;
  }
  if (!name || typeof name !== "string" || !name.trim()) {
    res.status(400).json({ success: false, message: "Nama lengkap wajib diisi." });
    return;
  }
  const usernameCheck = validateBackendUsernameForRole(username, role);
  if (!usernameCheck.isValid) {
    res.status(400).json({ success: false, message: usernameCheck.error });
    return;
  }
  if (typeof email !== "string" || !email.trim()) {
    res.status(400).json({ success: false, message: "Email wajib diisi." });
    return;
  }
  const emailCheck = validateBackendSchoolEmail(email);
  if (!emailCheck.isValid) {
    res.status(400).json({ success: false, message: emailCheck.error });
    return;
  }
  if (!password || typeof password !== "string" || password.length < 6) {
    res.status(400).json({ success: false, message: "Kata sandi minimal 6 karakter." });
    return;
  }
  const usernameCollision = dbState.users.some(
    (u) => u.username.toLowerCase() === usernameCheck.cleanUsername
  );
  if (usernameCollision) {
    res.status(409).json({ success: false, message: "Username sudah terdaftar di sistem." });
    return;
  }
  const emailCollision = dbState.users.some(
    (u) => u.email.toLowerCase() === emailCheck.cleanEmail
  );
  if (emailCollision) {
    res.status(409).json({ success: false, message: "Email sudah terdaftar di sistem." });
    return;
  }
  const validRole = role;
  const defaultAvatars = {
    siswa: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80",
    guru: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=300&q=80",
    admin: "https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=300&q=80"
  };
  const newUser = {
    id: `usr_${validRole}_${Date.now()}`,
    name: name.trim(),
    username: usernameCheck.cleanUsername,
    email: emailCheck.cleanEmail,
    passwordHash: hashPasswordScrypt(password),
    avatar: defaultAvatars[validRole],
    customAvatar: null,
    role: validRole,
    createdAt: (/* @__PURE__ */ new Date()).toISOString(),
    grade: role === "siswa" ? typeof grade === "string" && grade.trim() ? grade.trim() : "XII RPL 1" : void 0,
    major: role === "siswa" ? typeof major === "string" && major.trim() ? major.trim() : "Rekayasa Perangkat Lunak" : void 0,
    school: SCHOOL_NAME,
    nisn: role === "siswa" ? `00${Math.floor(1e7 + Math.random() * 9e7)}` : void 0,
    streakDays: role === "siswa" ? 1 : void 0,
    totalStudyHours: role === "siswa" ? 0 : void 0,
    completedTasksCount: 0,
    pomodoroSessionsCount: 0,
    subjectTaught: role === "guru" ? typeof subjectTaught === "string" && subjectTaught.trim() ? subjectTaught.trim() : "Pemrograman Web" : void 0,
    nip: role === "guru" ? `1985${Math.floor(1e13 + Math.random() * 9e13)}` : void 0,
    accessLevel: role === "admin" ? typeof accessLevel === "string" && accessLevel.trim() ? accessLevel.trim() : "Administrator Sekolah" : void 0,
    notificationsEnabled: {
      email: true,
      deadlineReminder: true,
      scheduleAlert: true,
      schoolInfo: true
    }
  };
  dbState.users.push(newUser);
  await persistDbAsync();
  res.status(201).json({
    success: true,
    user: sanitizeUser(newUser),
    message: `Akun ${role.toUpperCase()} "${newUser.name}" (@${newUser.username}) berhasil dibuat oleh Admin.`
  });
});
app.delete("/api/admin/accounts/:id", requireAdminAuth, async (req, res) => {
  const targetId = req.params.id;
  if (targetId === req.authUser.id || targetId === "usr_admin_001" || targetId === "adm_schoolhub_01") {
    res.status(403).json({
      success: false,
      message: "Akun Admin utama dan akun yang sedang aktif dilindungi dari penghapusan."
    });
    return;
  }
  const idx = dbState.users.findIndex((u) => u.id === targetId);
  if (idx === -1) {
    res.status(404).json({ success: false, message: "Akun pengguna tidak ditemukan." });
    return;
  }
  dbState.users.splice(idx, 1);
  await persistDbAsync();
  res.json({ success: true, message: "Akun pengguna berhasil dihapus." });
});
app.post("/api/admin/accounts/bulk-delete", requireAdminAuth, async (req, res) => {
  const { ids } = req.body || {};
  if (!Array.isArray(ids) || ids.length === 0) {
    res.status(400).json({ success: false, message: "Daftar ID akun wajib diisi." });
    return;
  }
  const protectedIds = /* @__PURE__ */ new Set([req.authUser.id, "usr_admin_001", "adm_schoolhub_01"]);
  const deleteSet = new Set(ids.filter((id) => typeof id === "string" && !protectedIds.has(id)));
  const beforeCount = dbState.users.length;
  dbState.users = dbState.users.filter((u) => !deleteSet.has(u.id));
  const deletedCount = beforeCount - dbState.users.length;
  if (deletedCount > 0) await persistDbAsync();
  res.json({ success: true, deletedCount, message: `Berhasil menghapus ${deletedCount} akun.` });
});
app.get("/api/schedules", requireAuth, (req, res) => {
  const user = req.authUser;
  if (user.role === "siswa") {
    const studentGrade = user.grade || "XII RPL 1";
    const filtered = dbState.schedules.filter(
      (s) => !s.grade || s.grade === "Semua Kelas" || s.grade === studentGrade
    );
    res.json({ success: true, schedules: filtered });
    return;
  }
  res.json({ success: true, schedules: dbState.schedules });
});
app.post("/api/schedules", requireAuth, async (req, res) => {
  const user = req.authUser;
  if (user.role === "siswa") {
    res.status(403).json({
      success: false,
      message: "Akses ditolak: Siswa hanya dapat melihat jadwal kelas dan tidak diizinkan menambah jadwal."
    });
    return;
  }
  const { day, subject, teacher, startTime, endTime, room, color, grade, notes } = req.body || {};
  if (!isAllowedWeekday(day)) {
    res.status(400).json({
      success: false,
      message: "Jadwal hanya diperbolehkan untuk hari Senin sampai Jumat. Hari Sabtu dan Minggu tidak diizinkan."
    });
    return;
  }
  if (!subject || typeof subject !== "string" || !subject.trim() || !room || typeof room !== "string" || !room.trim()) {
    res.status(400).json({ success: false, message: "Mata pelajaran dan ruangan wajib diisi." });
    return;
  }
  if (typeof startTime !== "string" || typeof endTime !== "string" || !startTime || !endTime || startTime >= endTime) {
    res.status(400).json({ success: false, message: "Jam mulai harus lebih awal daripada jam selesai." });
    return;
  }
  const effectiveTeacher = user.role === "guru" ? typeof teacher === "string" && teacher.trim() ? teacher.trim() : user.name : typeof teacher === "string" && teacher.trim() ? teacher.trim() : "";
  if (!effectiveTeacher) {
    res.status(400).json({ success: false, message: "Nama guru pengampu wajib diisi." });
    return;
  }
  if (user.role === "guru" && !canManageScheduleBackend(user, {
    id: "",
    subject: subject.trim(),
    teacher: effectiveTeacher,
    day,
    startTime,
    endTime,
    room: room.trim(),
    color: String(color || "amber"),
    createdBy: user.id
  })) {
    res.status(403).json({
      success: false,
      message: "Guru hanya dapat menambahkan jadwal mengajar sesuai nama atau mata pelajaran yang diampunya."
    });
    return;
  }
  const newSchedule = {
    id: `sch_${Date.now()}`,
    day,
    subject: subject.trim(),
    teacher: effectiveTeacher,
    startTime,
    endTime,
    room: room.trim(),
    color: String(color || "amber"),
    grade: typeof grade === "string" && grade.trim() ? grade.trim() : "Semua Kelas",
    notes: typeof notes === "string" && notes.trim() ? notes.trim() : void 0,
    createdBy: user.id
  };
  dbState.schedules.push(newSchedule);
  await persistDbAsync();
  res.status(201).json({
    success: true,
    schedule: newSchedule,
    message: `Jadwal "${newSchedule.subject}" (${newSchedule.day}) berhasil ditambahkan.`
  });
});
app.put("/api/schedules/:id", requireAuth, async (req, res) => {
  const user = req.authUser;
  if (user.role === "siswa") {
    res.status(403).json({
      success: false,
      message: "Akses ditolak: Siswa tidak diizinkan mengubah jadwal."
    });
    return;
  }
  const schedule = dbState.schedules.find((s) => s.id === req.params.id);
  if (!schedule) {
    res.status(404).json({ success: false, message: "Jadwal tidak ditemukan." });
    return;
  }
  if (!canManageScheduleBackend(user, schedule)) {
    res.status(403).json({
      success: false,
      message: "Akses ditolak: Anda hanya dapat mengubah jadwal mengajar yang sesuai dengan kewenangan Anda."
    });
    return;
  }
  const { day, subject, teacher, startTime, endTime, room, color, grade, notes } = req.body || {};
  const nextDay = day !== void 0 ? day : schedule.day;
  if (!isAllowedWeekday(nextDay)) {
    res.status(400).json({
      success: false,
      message: "Jadwal hanya diperbolehkan untuk hari Senin sampai Jumat. Hari Sabtu dan Minggu tidak diizinkan."
    });
    return;
  }
  const nextStart = typeof startTime === "string" && startTime ? startTime : schedule.startTime;
  const nextEnd = typeof endTime === "string" && endTime ? endTime : schedule.endTime;
  if (nextStart >= nextEnd) {
    res.status(400).json({ success: false, message: "Jam mulai harus lebih awal daripada jam selesai." });
    return;
  }
  schedule.day = nextDay;
  if (typeof subject === "string" && subject.trim()) schedule.subject = subject.trim();
  if (typeof teacher === "string" && teacher.trim()) schedule.teacher = teacher.trim();
  schedule.startTime = nextStart;
  schedule.endTime = nextEnd;
  if (typeof room === "string" && room.trim()) schedule.room = room.trim();
  if (typeof color === "string" && color.trim()) schedule.color = color.trim();
  if (typeof grade === "string" && grade.trim()) schedule.grade = grade.trim();
  if (notes !== void 0) schedule.notes = typeof notes === "string" && notes.trim() ? notes.trim() : void 0;
  await persistDbAsync();
  res.json({
    success: true,
    schedule,
    message: "Jadwal pelajaran berhasil diperbarui."
  });
});
app.delete("/api/schedules/:id", requireAuth, async (req, res) => {
  const user = req.authUser;
  if (user.role === "siswa") {
    res.status(403).json({
      success: false,
      message: "Akses ditolak: Siswa tidak diizinkan menghapus jadwal."
    });
    return;
  }
  const idx = dbState.schedules.findIndex((s) => s.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ success: false, message: "Jadwal tidak ditemukan." });
    return;
  }
  const target = dbState.schedules[idx];
  if (!canManageScheduleBackend(user, target)) {
    res.status(403).json({
      success: false,
      message: "Akses ditolak: Anda hanya dapat menghapus jadwal mengajar yang sesuai dengan kewenangan Anda."
    });
    return;
  }
  dbState.schedules.splice(idx, 1);
  await persistDbAsync();
  res.json({
    success: true,
    message: `Jadwal "${target.subject}" berhasil dihapus.`
  });
});
app.get("/api/tasks", requireAuth, (req, res) => {
  try {
    const user = req.authUser;
    const filtered = user.role === "siswa" ? dbState.tasks.filter((t) => isTaskTargetedToStudent(t, user.grade)) : dbState.tasks;
    const sorted = [...filtered].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    res.json({ success: true, tasks: sorted });
  } catch (err) {
    console.error("[GET /api/tasks] Failed to fetch tasks:", err);
    res.status(500).json({ success: false, message: "Gagal memuat daftar tugas dari database." });
  }
});
app.post("/api/tasks", requireAuth, async (req, res) => {
  try {
    const user = req.authUser;
    if (user.role === "siswa") {
      console.warn(`[POST /api/tasks] Forbidden: Siswa (${user.id}) attempted to create task.`);
      res.status(403).json({
        success: false,
        message: "Akses ditolak: Hanya akun Guru atau Admin yang dapat membuat tugas baru."
      });
      return;
    }
    const { title, description, subject, deadline, priority, targetGrade, clientRequestId } = req.body || {};
    if (typeof title !== "string" || !title.trim()) {
      console.warn(`[POST /api/tasks] Validation error by ${user.id}: missing title`);
      res.status(400).json({ success: false, message: "Judul tugas wajib diisi." });
      return;
    }
    if (typeof subject !== "string" || !subject.trim()) {
      console.warn(`[POST /api/tasks] Validation error by ${user.id}: missing subject`);
      res.status(400).json({ success: false, message: "Mata pelajaran wajib dipilih." });
      return;
    }
    if (typeof deadline !== "string" || !deadline.trim() || Number.isNaN(new Date(deadline).getTime())) {
      console.warn(`[POST /api/tasks] Validation error by ${user.id}: invalid deadline "${String(deadline)}"`);
      res.status(400).json({ success: false, message: "Batas pengumpulan (deadline) wajib valid." });
      return;
    }
    const cleanTitle = title.trim();
    const cleanSubject = subject.trim();
    const cleanDeadline = new Date(deadline.trim()).toISOString();
    const cleanTargetGrade = typeof targetGrade === "string" && targetGrade.trim() ? targetGrade.trim() : "Semua Kelas";
    const cleanRequestId = typeof clientRequestId === "string" && clientRequestId.trim() ? clientRequestId.trim() : void 0;
    const nowMs = Date.now();
    const duplicateTask = dbState.tasks.find((t) => {
      if (cleanRequestId && t.clientRequestId && t.clientRequestId === cleanRequestId) return true;
      const ageMs = nowMs - new Date(t.createdAt).getTime();
      return ageMs >= 0 && ageMs < 1e4 && t.createdBy === user.id && t.title === cleanTitle && t.subject === cleanSubject && t.deadline === cleanDeadline;
    });
    if (duplicateTask) {
      const existingNotifCount = dbState.notifications.filter(
        (n) => n.relatedId === duplicateTask.id && n.type === "task_new"
      ).length;
      res.status(200).json({
        success: true,
        task: duplicateTask,
        notifiedStudentsCount: existingNotifCount,
        message: "Tugas berhasil ditambahkan."
      });
      return;
    }
    const cleanPriority = priority === "low" || priority === "high" || priority === "medium" ? priority : "medium";
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const newTask = {
      id: `tsk_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`,
      title: cleanTitle,
      description: typeof description === "string" ? description.trim() : "",
      subject: cleanSubject,
      deadline: cleanDeadline,
      priority: cleanPriority,
      status: "pending",
      createdAt: nowIso,
      updatedAt: nowIso,
      createdBy: user.id,
      creatorName: user.name,
      creatorRole: user.role,
      targetGrade: cleanTargetGrade,
      completedByStudentIds: [],
      clientRequestId: cleanRequestId
    };
    dbState.tasks.unshift(newTask);
    const studentUsers = dbState.users.filter(
      (u) => u.role === "siswa" && isTaskTargetedToStudent(newTask, u.grade)
    );
    const formattedDeadline = formatDeadlineIndonesian(newTask.deadline);
    const createdNotifications = [];
    for (const student of studentUsers) {
      const alreadyExists = dbState.notifications.some(
        (n) => n.recipientId === student.id && n.relatedId === newTask.id && n.type === "task_new"
      );
      if (alreadyExists) continue;
      const notif = {
        id: `notif_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`,
        recipientId: student.id,
        title: "Tugas Baru!",
        message: `${user.name} telah memberikan tugas baru.
Mata Pelajaran: ${newTask.subject}
Judul: ${newTask.title}
Deadline: ${formattedDeadline}
Klik untuk melihat detail tugas.`,
        type: "task_new",
        timestamp: nowIso,
        isRead: false,
        relatedId: newTask.id,
        taskTitle: newTask.title,
        subject: newTask.subject,
        teacherName: user.name,
        deadline: newTask.deadline
      };
      dbState.notifications.unshift(notif);
      createdNotifications.push(notif);
    }
    await persistDbAsync();
    broadcastTaskEvent({ type: "task:created", task: newTask }, newTask.targetGrade);
    for (const notif of createdNotifications) {
      sendNotificationToUser(notif.recipientId, notif);
    }
    res.status(201).json({
      success: true,
      task: newTask,
      notifiedStudentsCount: createdNotifications.length,
      message: `Tugas "${newTask.title}" berhasil ditambahkan dan dikirim ke ${createdNotifications.length} akun Siswa.`
    });
  } catch (err) {
    console.error("[POST /api/tasks] Failed to store task:", err);
    res.status(500).json({
      success: false,
      message: "Terjadi kesalahan pada database server saat menyimpan tugas. Silakan coba kembali."
    });
  }
});
app.put("/api/tasks/:id", requireAuth, async (req, res) => {
  try {
    const user = req.authUser;
    if (user.role === "siswa") {
      res.status(403).json({
        success: false,
        message: "Akses ditolak: Siswa tidak boleh mengubah tugas yang dibuat Guru."
      });
      return;
    }
    const task = dbState.tasks.find((t) => t.id === req.params.id);
    if (!task) {
      res.status(404).json({ success: false, message: "Tugas tidak ditemukan." });
      return;
    }
    if (user.role !== "admin" && task.createdBy !== user.id) {
      res.status(403).json({
        success: false,
        message: "Akses ditolak: Anda hanya dapat mengubah tugas yang Anda buat sendiri."
      });
      return;
    }
    const { title, description, subject, deadline, priority, targetGrade, status } = req.body || {};
    if (title !== void 0) {
      if (typeof title !== "string" || !title.trim()) {
        res.status(400).json({ success: false, message: "Judul tugas tidak boleh kosong." });
        return;
      }
      task.title = title.trim();
    }
    if (description !== void 0 && typeof description === "string") {
      task.description = description.trim();
    }
    if (subject !== void 0) {
      if (typeof subject !== "string" || !subject.trim()) {
        res.status(400).json({ success: false, message: "Mata pelajaran tidak boleh kosong." });
        return;
      }
      task.subject = subject.trim();
    }
    if (deadline !== void 0) {
      if (typeof deadline !== "string" || !deadline.trim() || Number.isNaN(new Date(deadline).getTime())) {
        res.status(400).json({ success: false, message: "Format deadline tidak valid." });
        return;
      }
      task.deadline = new Date(deadline.trim()).toISOString();
    }
    if (priority === "low" || priority === "medium" || priority === "high") {
      task.priority = priority;
    }
    if (typeof targetGrade === "string" && targetGrade.trim()) {
      task.targetGrade = targetGrade.trim();
    }
    if (status === "pending" || status === "completed") {
      task.status = status;
      task.completedAt = status === "completed" ? (/* @__PURE__ */ new Date()).toISOString() : void 0;
    }
    task.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    const formattedDeadline = formatDeadlineIndonesian(task.deadline);
    for (const notif of dbState.notifications) {
      if (notif.relatedId === task.id && notif.type === "task_new") {
        notif.taskTitle = task.title;
        notif.subject = task.subject;
        notif.deadline = task.deadline;
        notif.message = `${task.creatorName} telah memberikan tugas baru.
Mata Pelajaran: ${task.subject}
Judul: ${task.title}
Deadline: ${formattedDeadline}
Klik untuk melihat detail tugas.`;
      }
    }
    await persistDbAsync();
    broadcastTaskEvent({ type: "task:updated", task }, task.targetGrade);
    res.json({
      success: true,
      task,
      message: `Tugas "${task.title}" berhasil diperbarui.`
    });
  } catch (err) {
    console.error("[PUT /api/tasks/:id] Failed to update task:", err);
    res.status(500).json({
      success: false,
      message: "Terjadi kesalahan pada database server saat memperbarui tugas."
    });
  }
});
app.post("/api/tasks/:id/toggle-complete", requireAuth, async (req, res) => {
  const user = req.authUser;
  const task = dbState.tasks.find((t) => t.id === req.params.id);
  if (!task) {
    res.status(404).json({ success: false, message: "Tugas tidak ditemukan." });
    return;
  }
  if (user.role === "siswa") {
    const completedSet = new Set(task.completedByStudentIds || []);
    if (completedSet.has(user.id)) {
      completedSet.delete(user.id);
    } else {
      completedSet.add(user.id);
    }
    task.completedByStudentIds = Array.from(completedSet);
  } else {
    if (user.role !== "admin" && task.createdBy !== user.id) {
      res.status(403).json({
        success: false,
        message: "Akses ditolak: Anda hanya dapat mengubah status tugas milik Anda sendiri."
      });
      return;
    }
    const nextStatus = task.status === "completed" ? "pending" : "completed";
    task.status = nextStatus;
    task.completedAt = nextStatus === "completed" ? (/* @__PURE__ */ new Date()).toISOString() : void 0;
  }
  task.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
  await persistDbAsync();
  broadcastTaskEvent({ type: "task:updated", task });
  res.json({ success: true, task });
});
app.delete("/api/tasks/:id", requireAuth, async (req, res) => {
  const user = req.authUser;
  if (user.role === "siswa") {
    res.status(403).json({
      success: false,
      message: "Akses ditolak: Siswa tidak diperbolehkan menghapus tugas yang dibuat Guru."
    });
    return;
  }
  const idx = dbState.tasks.findIndex((t) => t.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ success: false, message: "Tugas tidak ditemukan." });
    return;
  }
  const target = dbState.tasks[idx];
  if (user.role !== "admin" && target.createdBy !== user.id) {
    res.status(403).json({
      success: false,
      message: "Akses ditolak: Anda hanya dapat menghapus tugas yang Anda buat sendiri."
    });
    return;
  }
  dbState.tasks.splice(idx, 1);
  dbState.notifications = dbState.notifications.filter((n) => n.relatedId !== target.id);
  dbState.submissions = dbState.submissions.filter((s) => s.taskId !== target.id);
  await persistDbAsync();
  broadcastTaskEvent({ type: "task:deleted", taskId: target.id });
  res.json({
    success: true,
    taskId: target.id,
    message: `Tugas "${target.title}" berhasil dihapus.`
  });
});
app.post("/api/tasks/bulk-delete", requireAuth, async (req, res) => {
  const user = req.authUser;
  if (user.role === "siswa") {
    res.status(403).json({
      success: false,
      message: "Akses ditolak: Siswa tidak diperbolehkan menghapus tugas."
    });
    return;
  }
  const { ids } = req.body || {};
  if (!Array.isArray(ids) || ids.length === 0) {
    res.status(400).json({ success: false, message: "Daftar ID tugas wajib diisi." });
    return;
  }
  const requestedSet = new Set(ids.filter((id) => typeof id === "string"));
  const authorizedIds = dbState.tasks.filter((t) => requestedSet.has(t.id) && (user.role === "admin" || t.createdBy === user.id)).map((t) => t.id);
  if (authorizedIds.length === 0) {
    res.status(403).json({
      success: false,
      message: "Tidak ada tugas yang diizinkan untuk dihapus dengan hak akses Anda."
    });
    return;
  }
  const deleteSet = new Set(authorizedIds);
  dbState.tasks = dbState.tasks.filter((t) => !deleteSet.has(t.id));
  dbState.notifications = dbState.notifications.filter((n) => !n.relatedId || !deleteSet.has(n.relatedId));
  dbState.submissions = dbState.submissions.filter((s) => !deleteSet.has(s.taskId));
  await persistDbAsync();
  broadcastTaskEvent({ type: "tasks:bulk_deleted", taskIds: authorizedIds });
  res.json({
    success: true,
    deletedIds: authorizedIds,
    message: `Berhasil menghapus ${authorizedIds.length} tugas.`
  });
});
app.get("/api/notifications", requireAuth, (req, res) => {
  const user = req.authUser;
  const userNotifications = dbState.notifications.filter((n) => n.recipientId === user.id).sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  res.json({
    success: true,
    notifications: userNotifications
  });
});
app.patch("/api/notifications/:id/read", requireAuth, async (req, res) => {
  const user = req.authUser;
  const notif = dbState.notifications.find((n) => n.id === req.params.id);
  if (!notif) {
    res.status(404).json({ success: false, message: "Notifikasi tidak ditemukan." });
    return;
  }
  if (notif.recipientId !== user.id) {
    res.status(403).json({ success: false, message: "Akses ditolak untuk notifikasi ini." });
    return;
  }
  if (!notif.isRead) {
    notif.isRead = true;
    await persistDbAsync();
  }
  res.json({ success: true, notification: notif });
});
app.post("/api/notifications/read-all", requireAuth, async (req, res) => {
  const user = req.authUser;
  let changed = false;
  for (const notif of dbState.notifications) {
    if (notif.recipientId === user.id && !notif.isRead) {
      notif.isRead = true;
      changed = true;
    }
  }
  if (changed) await persistDbAsync();
  res.json({ success: true, message: "Semua notifikasi ditandai sudah dibaca." });
});
app.delete("/api/notifications", requireAuth, async (req, res) => {
  const user = req.authUser;
  const before = dbState.notifications.length;
  dbState.notifications = dbState.notifications.filter((n) => n.recipientId !== user.id);
  if (dbState.notifications.length !== before) await persistDbAsync();
  res.json({ success: true, message: "Riwayat notifikasi berhasil dibersihkan." });
});
app.get("/api/submissions", requireAuth, (req, res) => {
  const user = req.authUser;
  const list = user.role === "siswa" ? dbState.submissions.filter((s) => s.studentId === user.id) : dbState.submissions;
  const sorted = [...list].sort(
    (a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()
  );
  res.json({ success: true, submissions: sorted });
});
app.post("/api/submissions", requireAuth, async (req, res) => {
  const user = req.authUser;
  if (user.role !== "siswa") {
    res.status(403).json({
      success: false,
      message: "Hanya akun Siswa yang dapat mengumpulkan jawaban tugas."
    });
    return;
  }
  const { taskId, file, notes } = req.body || {};
  if (typeof taskId !== "string" || !taskId.trim()) {
    res.status(400).json({ success: false, message: "ID tugas wajib diisi." });
    return;
  }
  const task = dbState.tasks.find((t) => t.id === taskId);
  if (!task) {
    res.status(404).json({ success: false, message: "Tugas tidak ditemukan atau telah dihapus." });
    return;
  }
  if (!file || typeof file.name !== "string" || !file.name.trim() || typeof file.size !== "number") {
    res.status(400).json({ success: false, message: "File tugas wajib dilampirkan." });
    return;
  }
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const isLate = new Date(task.deadline).getTime() < Date.now();
  const cleanFile = {
    name: file.name.trim(),
    size: file.size,
    type: typeof file.type === "string" ? file.type : "application/octet-stream",
    dataBase64: typeof file.dataBase64 === "string" ? file.dataBase64 : void 0
  };
  let submission = dbState.submissions.find((s) => s.taskId === task.id && s.studentId === user.id);
  if (submission) {
    submission.taskTitle = task.title;
    submission.studentName = user.name;
    submission.studentGrade = user.grade || "XII RPL 1";
    submission.submittedAt = nowIso;
    submission.status = isLate ? "late" : "submitted";
    submission.file = cleanFile;
    submission.notes = typeof notes === "string" && notes.trim() ? notes.trim() : void 0;
    submission.grade = void 0;
    submission.feedback = void 0;
    submission.gradedBy = void 0;
    submission.gradedAt = void 0;
  } else {
    submission = {
      id: `sub_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`,
      taskId: task.id,
      taskTitle: task.title,
      studentId: user.id,
      studentName: user.name,
      studentGrade: user.grade || "XII RPL 1",
      submittedAt: nowIso,
      status: isLate ? "late" : "submitted",
      file: cleanFile,
      notes: typeof notes === "string" && notes.trim() ? notes.trim() : void 0
    };
    dbState.submissions.unshift(submission);
  }
  const completedSet = new Set(task.completedByStudentIds || []);
  completedSet.add(user.id);
  task.completedByStudentIds = Array.from(completedSet);
  task.updatedAt = nowIso;
  await persistDbAsync();
  broadcastSubmissionEvent("submission:saved", { submission, task }, user.id);
  broadcastTaskEvent({ type: "task:updated", task });
  res.status(201).json({
    success: true,
    submission,
    task,
    message: "Tugas berhasil dikumpulkan ke sistem."
  });
});
app.post("/api/submissions/:id/grade", requireAuth, async (req, res) => {
  const user = req.authUser;
  if (user.role === "siswa") {
    res.status(403).json({ success: false, message: "Akses ditolak: Siswa tidak dapat memberi nilai." });
    return;
  }
  const submission = dbState.submissions.find((s) => s.id === req.params.id);
  if (!submission) {
    res.status(404).json({ success: false, message: "Pengumpulan tugas tidak ditemukan." });
    return;
  }
  const parentTask = dbState.tasks.find((t) => t.id === submission.taskId);
  if (user.role !== "admin" && parentTask && parentTask.createdBy !== user.id) {
    res.status(403).json({
      success: false,
      message: "Akses ditolak: Anda hanya dapat menilai pengumpulan pada tugas yang Anda buat."
    });
    return;
  }
  const { grade, feedback } = req.body || {};
  const numericGrade = Number(grade);
  if (Number.isNaN(numericGrade) || numericGrade < 0 || numericGrade > 100) {
    res.status(400).json({ success: false, message: "Nilai harus berupa angka antara 0 sampai 100." });
    return;
  }
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  submission.grade = Math.round(numericGrade);
  submission.feedback = typeof feedback === "string" && feedback.trim() ? feedback.trim() : void 0;
  submission.status = "graded";
  submission.gradedBy = user.name;
  submission.gradedAt = nowIso;
  const gradeNotif = {
    id: `notif_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`,
    recipientId: submission.studentId,
    title: "Tugas Dinilai",
    message: `${user.name} telah menilai pengumpulan "${submission.taskTitle}" Anda dengan nilai ${submission.grade}/100.`,
    type: "task_updated",
    timestamp: nowIso,
    isRead: false,
    relatedId: submission.taskId,
    taskTitle: submission.taskTitle,
    subject: parentTask?.subject,
    teacherName: user.name
  };
  dbState.notifications.unshift(gradeNotif);
  await persistDbAsync();
  broadcastSubmissionEvent("submission:graded", { submission }, submission.studentId);
  sendNotificationToUser(submission.studentId, gradeNotif);
  res.json({
    success: true,
    submission,
    message: `Nilai untuk ${submission.studentName} berhasil disimpan.`
  });
});
app.delete("/api/submissions/:id", requireAuth, async (req, res) => {
  const user = req.authUser;
  const idx = dbState.submissions.findIndex((s) => s.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ success: false, message: "Data pengumpulan tidak ditemukan." });
    return;
  }
  const target = dbState.submissions[idx];
  const parentTask = dbState.tasks.find((t) => t.id === target.taskId);
  if (user.role === "siswa") {
    if (target.studentId !== user.id) {
      res.status(403).json({
        success: false,
        message: "Akses ditolak: Anda hanya dapat menghapus pengumpulan tugas milik Anda sendiri."
      });
      return;
    }
  } else if (user.role !== "admin" && parentTask && parentTask.createdBy !== user.id) {
    res.status(403).json({
      success: false,
      message: "Akses ditolak untuk menghapus pengumpulan tugas ini."
    });
    return;
  }
  dbState.submissions.splice(idx, 1);
  if (parentTask) {
    parentTask.completedByStudentIds = (parentTask.completedByStudentIds || []).filter(
      (sid) => sid !== target.studentId
    );
    parentTask.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
  }
  await persistDbAsync();
  broadcastSubmissionEvent("submission:deleted", { submissionId: target.id, task: parentTask }, target.studentId);
  if (parentTask) {
    broadcastTaskEvent({ type: "task:updated", task: parentTask });
  }
  res.json({ success: true, submissionId: target.id, message: "Pengumpulan tugas berhasil dihapus." });
});
var resetTokenStore = /* @__PURE__ */ new Map();
app.post("/api/auth/forgot-password", (req, res) => {
  try {
    const { email } = req.body || {};
    if (!email || typeof email !== "string") {
      res.status(400).json({ success: false, message: "Alamat email wajib diisi." });
      return;
    }
    const emailCheck = validateBackendSchoolEmail(email);
    if (!emailCheck.isValid) {
      res.status(400).json({
        success: false,
        message: emailCheck.error || `Email wajib menggunakan domain resmi @${SCHOOL_DOMAIN}.`
      });
      return;
    }
    const cleanEmail = emailCheck.cleanEmail;
    const token = crypto.randomBytes(32).toString("hex");
    const expiresInMinutes = 15;
    const expiresAt = Date.now() + expiresInMinutes * 60 * 1e3;
    resetTokenStore.set(token, {
      token,
      email: cleanEmail,
      expiresAt,
      used: false
    });
    const isSmtpConfigured = Boolean(
      process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS
    );
    const protocol = req.headers["x-forwarded-proto"] || req.protocol || "http";
    const host = req.get("host") || `localhost:${PORT}`;
    const resetUrl = `${protocol}://${host}/?reset_token=${token}`;
    if (isSmtpConfigured) {
      res.json({
        success: true,
        emailServiceConfigured: true,
        message: `Jika email ${SCHOOL_NAME} terdaftar, tautan pemulihan kata sandi telah dikirimkan ke kotak masuk email Anda.`,
        expiresInMinutes
      });
    } else {
      res.json({
        success: true,
        emailServiceConfigured: false,
        message: `Tautan pemulihan kata sandi aman ${SCHOOL_NAME} telah berhasil dibuat.`,
        resetToken: token,
        resetUrl,
        expiresInMinutes,
        configGuide: `Layanan email SMTP belum dikonfigurasi di server ${SCHOOL_NAME}. Untuk mengirimkan email sungguhan ke alamat @${SCHOOL_DOMAIN}, konfigurasikan SMTP_HOST, SMTP_PORT, SMTP_USER, dan SMTP_PASS di environment server. Untuk pengujian, gunakan token atau tautan reset yang disediakan.`
      });
    }
  } catch (err) {
    console.error("Error in forgot-password endpoint:", err);
    res.status(500).json({ success: false, message: "Terjadi kesalahan sistem saat memproses permintaan." });
  }
});
app.post("/api/auth/verify-reset-token", (req, res) => {
  const { token } = req.body || {};
  if (!token || typeof token !== "string") {
    res.status(400).json({ valid: false, message: "Token reset tidak valid." });
    return;
  }
  const record = resetTokenStore.get(token);
  if (!record) {
    res.status(404).json({ valid: false, message: "Tautan reset tidak ditemukan atau sudah tidak berlaku." });
    return;
  }
  if (record.used) {
    res.status(400).json({ valid: false, message: "Tautan reset ini sudah pernah digunakan sebelumnya (hanya berlaku sekali pakai)." });
    return;
  }
  if (Date.now() > record.expiresAt) {
    resetTokenStore.delete(token);
    res.status(400).json({ valid: false, message: "Tautan reset telah kadaluarsa (melewati batas 15 menit). Silakan minta tautan baru." });
    return;
  }
  res.json({
    valid: true,
    email: record.email,
    expiresAt: record.expiresAt
  });
});
app.post("/api/auth/reset-password", async (req, res) => {
  const { token, newPassword } = req.body || {};
  if (!token || !newPassword) {
    res.status(400).json({ success: false, message: "Token dan kata sandi baru wajib diisi." });
    return;
  }
  if (typeof newPassword !== "string" || newPassword.length < 6) {
    res.status(400).json({ success: false, message: "Kata sandi minimal 6 karakter." });
    return;
  }
  const record = resetTokenStore.get(token);
  if (!record) {
    res.status(404).json({ success: false, message: "Token reset tidak valid atau tidak ditemukan." });
    return;
  }
  if (record.used) {
    res.status(400).json({ success: false, message: "Token reset ini sudah pernah digunakan." });
    return;
  }
  if (Date.now() > record.expiresAt) {
    resetTokenStore.delete(token);
    res.status(400).json({ success: false, message: "Token reset telah kadaluarsa." });
    return;
  }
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
    message: "Kata sandi Anda berhasil diperbarui. Silakan login kembali dengan kata sandi baru."
  });
});
app.use("/api", (req, res) => {
  res.status(404).json({
    success: false,
    code: "ENDPOINT_NOT_FOUND",
    message: `Endpoint API ${req.method} ${req.originalUrl || req.url} tidak ditemukan di server.`
  });
});
app.use((err, _req, res, _next) => {
  console.error("[Express Error]", err);
  if (!res.headersSent) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : "Terjadi kesalahan internal pada server."
    });
  }
});
var app_default = app;

// api/_handler.ts
function handler(req, res) {
  try {
    const rawUrl = req.url || "/";
    if (rawUrl === "/api/index" || rawUrl.startsWith("/api/index?")) {
      try {
        const parsed = new URL(rawUrl, "http://localhost");
        const vercelPath = parsed.searchParams.get("__vercel_path");
        const vercelHealth = parsed.searchParams.get("__vercel_health");
        if (vercelHealth === "1") {
          parsed.searchParams.delete("__vercel_health");
          const qs = parsed.searchParams.toString();
          req.url = `/health${qs ? `?${qs}` : ""}`;
        } else if (vercelPath !== null) {
          parsed.searchParams.delete("__vercel_path");
          const cleanSubPath = vercelPath.replace(/^\/+/, "");
          const qs = parsed.searchParams.toString();
          req.url = `/api/${cleanSubPath}${qs ? `?${qs}` : ""}`;
        } else {
          const origHeader = req.headers["x-vercel-original-path"] || req.headers["x-forwarded-uri"];
          if (origHeader && (origHeader.startsWith("/api/") || origHeader === "/health" || origHeader.startsWith("/health?"))) {
            if (origHeader.includes("?")) {
              req.url = origHeader;
            } else {
              const qs = parsed.searchParams.toString();
              req.url = `${origHeader}${qs ? `?${qs}` : ""}`;
            }
          }
        }
      } catch {
      }
    }
    if (typeof res.once === "function") {
      return new Promise((resolve) => {
        const done = () => resolve();
        res.once("finish", done);
        res.once("close", done);
        try {
          app_default(req, res);
        } catch (err) {
          console.error("[api/index] Express dispatch error:", err);
          if (!res.headersSent) {
            res.statusCode = 500;
            res.setHeader("Content-Type", "application/json; charset=utf-8");
            res.end(
              JSON.stringify({
                success: false,
                message: err instanceof Error ? err.message : "Serverless handler error."
              })
            );
          }
          resolve();
        }
      });
    }
    app_default(req, res);
  } catch (err) {
    console.error("[api/index] Handler failure:", err);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.end(
        JSON.stringify({
          success: false,
          message: err instanceof Error ? err.message : "Serverless handler error."
        })
      );
    }
  }
}
export {
  handler as default
};
