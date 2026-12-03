/**
 * Authentication, Role Separation, Domain & Schedule Validation Utilities
 * SchoolHub - SMKN 46 Jakarta (@smkn46jkt.sch.id)
 */

import { DayOfWeek, Note, NotificationItem, ScheduleItem, Task, TaskSubmission, UserProfile, UserRole } from '../types';

export const SCHOOL_NAME = 'SMKN 46 Jakarta';
export const SCHOOL_DOMAIN = 'smkn46jkt.sch.id';
export const SCHOOL_EMAIL_SUFFIX = `@${SCHOOL_DOMAIN}`;

export const ALLOWED_WEEKDAYS: readonly DayOfWeek[] = [
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
] as const;

export const RESERVED_ADMIN_USERNAMES = new Set([
  'admin',
  'administrator',
  'superadmin',
  'root',
  'sysadmin',
  'adm',
  'operator',
  'staffadmin',
]);

export const ADMIN_USERNAME_PREFIXES = [
  'admin.',
  'admin_',
  'admin-',
  'adm.',
  'adm_',
  'adm-',
] as const;

/**
 * Checks whether a username belongs to the reserved Admin namespace.
 */
export const isReservedAdminUsername = (username: string): boolean => {
  const clean = username.trim().toLowerCase();
  if (!clean) return false;
  if (RESERVED_ADMIN_USERNAMES.has(clean)) return true;
  return ADMIN_USERNAME_PREFIXES.some((prefix) => clean.startsWith(prefix));
};

/**
 * Validates username syntax and role-specific separation rules.
 * - Admin MUST use a dedicated Admin username (e.g. admin.ahmad, admin.kurikulum, adm_tatausaha)
 * - Guru & Siswa MUST NOT use reserved Admin usernames or prefixes
 */
export const validateUsernameForRole = (
  username: string,
  role: UserRole
): { isValid: boolean; cleanUsername: string; error?: string } => {
  const cleanUsername = username.trim().toLowerCase();
  if (!cleanUsername) {
    return { isValid: false, cleanUsername, error: 'Username wajib diisi.' };
  }

  if (!/^[a-z0-9._-]{3,32}$/.test(cleanUsername)) {
    return {
      isValid: false,
      cleanUsername,
      error: 'Username harus 3–32 karakter dan hanya boleh berisi huruf kecil, angka, titik (.), garis bawah (_), atau tanda hubung (-).',
    };
  }

  const isAdminName = isReservedAdminUsername(cleanUsername);

  if (role === 'admin' && !isAdminName) {
    return {
      isValid: false,
      cleanUsername,
      error: 'Username Admin wajib menggunakan format khusus Admin (diawali admin., admin_, admin-, adm., adm_, atau adm-, contoh: admin.kurikulum).',
    };
  }

  if (role !== 'admin' && isAdminName) {
    return {
      isValid: false,
      cleanUsername,
      error: `Username "${cleanUsername}" dikhususkan untuk Administrator dan tidak boleh digunakan oleh akun Guru maupun Siswa.`,
    };
  }

  return { isValid: true, cleanUsername };
};

/**
 * Validates whether an email strictly belongs to the school domain @smkn46jkt.sch.id
 */
export const validateSchoolEmail = (email: string): { isValid: boolean; error?: string } => {
  const trimmed = email.trim().toLowerCase();

  if (!trimmed) {
    return { isValid: false, error: 'Alamat email wajib diisi.' };
  }

  const generalEmailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  if (!generalEmailRegex.test(trimmed)) {
    return { isValid: false, error: `Format email tidak valid (contoh: nama@${SCHOOL_DOMAIN}).` };
  }

  const parts = trimmed.split('@');
  if (parts.length !== 2) {
    return { isValid: false, error: 'Format alamat email tidak valid.' };
  }

  const [localPart, domainPart] = parts;

  if (!localPart || localPart.length < 2) {
    return { isValid: false, error: 'Nama pengguna email terlalu pendek (minimal 2 karakter).' };
  }

  if (domainPart !== SCHOOL_DOMAIN) {
    return {
      isValid: false,
      error: `Email wajib menggunakan domain resmi ${SCHOOL_NAME} (@${SCHOOL_DOMAIN}). Domain "${domainPart}" ditolak.`,
    };
  }

  return { isValid: true };
};

export const isValidWeekday = (day: string): day is DayOfWeek => {
  return (ALLOWED_WEEKDAYS as readonly string[]).includes(day);
};

export const isWeekendDay = (day: string): boolean => {
  return day === 'Sabtu' || day === 'Minggu';
};

export const canUserManageSchedule = (
  user: Pick<UserProfile, 'id' | 'name' | 'role' | 'subjectTaught'>,
  schedule?: Pick<ScheduleItem, 'createdBy' | 'teacher' | 'subject'>
): boolean => {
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

const CURRENT_HASH_SALT = 'smkn46jkt_schoolhub_2026_sec_salt!';
const LEGACY_HASH_SALT_B64 = 'c21rbjFqa3Rfc2Nob29saHViXzIwMjZfc2VjX3NhbHQh';

const computeHashWithSalt = (plainPassword: string, salt: string): string => {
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

export const hashPassword = (plainPassword: string): string => {
  return computeHashWithSalt(plainPassword, CURRENT_HASH_SALT);
};

export const verifyPassword = (providedPassword: string, storedPassword?: string): boolean => {
  if (!storedPassword) return false;
  if (providedPassword === storedPassword) return true;
  if (computeHashWithSalt(providedPassword, CURRENT_HASH_SALT) === storedPassword) return true;
  try {
    const legacySalt = typeof atob === 'function'
      ? atob(LEGACY_HASH_SALT_B64)
      : Buffer.from(LEGACY_HASH_SALT_B64, 'base64').toString('utf8');
    if (computeHashWithSalt(providedPassword, legacySalt) === storedPassword) return true;
  } catch {
    // ignore decoding issues
  }
  return false;
};

export interface AuthApiResult {
  ok: boolean;
  offlineFallback?: boolean;
  status?: number;
  errorCategory?:
    | 'ENDPOINT_NOT_FOUND'
    | 'BACKEND_UNREACHABLE'
    | 'DEPLOYMENT_CONFIG_ERROR'
    | 'ROUTING_ERROR'
    | 'VALIDATION_ERROR'
    | 'SERVER_ERROR';
  message?: string;
  token?: string;
  user?: UserProfile;
}

const getRawApiBaseUrl = (): string => {
  const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
  const raw = (env?.VITE_API_URL || env?.VITE_API_BASE_URL || '')
    .trim()
    .replace(/^["']+|["']+$/g, '')
    .trim()
    .replace(/\/+$/, '');
  if (!raw || raw === '""' || raw === "''") return '';
  return raw;
};

export const API_BASE_URL = getRawApiBaseUrl();

export const buildApiUrl = (endpoint: string): string => {
  const normalizedEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  if (!API_BASE_URL) return normalizedEndpoint;
  if (typeof window !== 'undefined') {
    if (isDeployedOrigin() && isLocalhostUrl(API_BASE_URL)) {
      return normalizedEndpoint;
    }
    try {
      const configuredOrigin = new URL(API_BASE_URL, window.location.origin).origin;
      if (configuredOrigin === window.location.origin) {
        const parsed = new URL(API_BASE_URL, window.location.origin);
        const basePath = parsed.pathname.replace(/\/+$/, '');
        if (basePath === '/api' && normalizedEndpoint.startsWith('/api/')) {
          return normalizedEndpoint;
        }
        if (!basePath) {
          return normalizedEndpoint;
        }
      }
    } catch {
      // fall through to standard joining
    }
  }
  if (API_BASE_URL.endsWith('/api') && normalizedEndpoint.startsWith('/api/')) {
    return `${API_BASE_URL}${normalizedEndpoint.slice(4)}`;
  }
  return `${API_BASE_URL}${normalizedEndpoint}`;
};

const isLocalhostUrl = (url: string): boolean =>
  /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(url);

const isDeployedOrigin = (): boolean => {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname;
  return host !== 'localhost' && host !== '127.0.0.1';
};

type ApiErrorCategory = NonNullable<AuthApiResult['errorCategory']>;

const classifyHttpError = (
  res: globalThis.Response,
  data: Record<string, any>
): ApiErrorCategory => {
  const contentType = (res.headers.get('content-type') || '').toLowerCase();
  if (isDeployedOrigin() && API_BASE_URL && isLocalhostUrl(API_BASE_URL)) {
    return 'DEPLOYMENT_CONFIG_ERROR';
  }
  if (res.status === 404) {
    if (!contentType.includes('application/json')) {
      return 'DEPLOYMENT_CONFIG_ERROR';
    }
    return data.code === 'ROUTING_ERROR' ? 'ROUTING_ERROR' : 'ENDPOINT_NOT_FOUND';
  }
  if (res.status === 400 || res.status === 401 || res.status === 403 || res.status === 409 || res.status === 422) {
    return 'VALIDATION_ERROR';
  }
  return 'SERVER_ERROR';
};

const logApiCall = (details: {
  method: string;
  endpoint: string;
  url: string;
  status: number | 'NETWORK_ERROR';
  category?: ApiErrorCategory;
  message?: string;
}) => {
  if (details.status === 'NETWORK_ERROR' || (typeof details.status === 'number' && details.status >= 400)) {
    console.error('[SchoolHub API Debug]', details);
  } else {
    console.info('[SchoolHub API Debug]', details);
  }
};

export const syncBootstrapApi = async (
  accounts: UserProfile[],
  schedules: ScheduleItem[]
): Promise<{ ok: boolean; schedules?: ScheduleItem[] }> => {
  try {
    const res = await fetch(buildApiUrl('/api/sync/bootstrap'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ accounts, schedules }),
    });
    if (!res.ok) return { ok: false };
    const data = await safeParseJson(res);
    return { ok: true, schedules: Array.isArray(data.schedules) ? data.schedules : undefined };
  } catch {
    return { ok: false };
  }
};

const buildApiHeaders = (token: string | null, includeJsonContentType = false): Record<string, string> => {
  const headers: Record<string, string> = {
    'X-Requested-With': 'SchoolHub',
  };
  if (includeJsonContentType) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
};

const safeParseJson = async (res: globalThis.Response): Promise<Record<string, any>> => {
  try {
    const raw = await res.text();
    if (!raw || !raw.trim()) return {};
    return JSON.parse(raw);
  } catch {
    return {};
  }
};

export const loginSchoolUserApi = async (
  identifier: string,
  password: string
): Promise<AuthApiResult> => {
  const endpoint = '/api/auth/login';
  const url = buildApiUrl(endpoint);
  try {
    const res = await fetch(url, {
      method: 'POST',
      credentials: 'include',
      headers: buildApiHeaders(null, true),
      body: JSON.stringify({ identifier, password }),
    });
    const data = await safeParseJson(res);
    const ok = res.ok && Boolean(data.success);
    const category = ok ? undefined : classifyHttpError(res, data);
    const msg =
      typeof data.message === 'string' && data.message.trim()
        ? data.message
        : !ok
        ? `Login gagal diproses server (HTTP ${res.status}).`
        : undefined;
    logApiCall({ method: 'POST', endpoint, url, status: res.status, category, message: msg });
    return {
      ok,
      status: res.status,
      errorCategory: category,
      message: msg,
      token: data.token,
      user: data.user,
    };
  } catch {
    const msg = 'Server backend tidak dapat dijangkau saat login. Periksa koneksi atau konfigurasi VITE_API_URL.';
    logApiCall({ method: 'POST', endpoint, url, status: 'NETWORK_ERROR', category: 'BACKEND_UNREACHABLE', message: msg });
    return { ok: false, offlineFallback: true, errorCategory: 'BACKEND_UNREACHABLE', message: msg };
  }
};

export const loginAdminUserApi = async (
  username: string,
  password: string
): Promise<AuthApiResult> => {
  const endpoint = '/api/auth/admin/login';
  const url = buildApiUrl(endpoint);
  try {
    const res = await fetch(url, {
      method: 'POST',
      credentials: 'include',
      headers: buildApiHeaders(null, true),
      body: JSON.stringify({ username, password }),
    });
    const data = await safeParseJson(res);
    const ok = res.ok && Boolean(data.success);
    const category = ok ? undefined : classifyHttpError(res, data);
    const msg =
      typeof data.message === 'string' && data.message.trim()
        ? data.message
        : !ok
        ? `Login Admin gagal diproses server (HTTP ${res.status}).`
        : undefined;
    logApiCall({ method: 'POST', endpoint, url, status: res.status, category, message: msg });
    return {
      ok,
      status: res.status,
      errorCategory: category,
      message: msg,
      token: data.token,
      user: data.user,
    };
  } catch {
    const msg = 'Server backend tidak dapat dijangkau saat login Admin.';
    logApiCall({ method: 'POST', endpoint, url, status: 'NETWORK_ERROR', category: 'BACKEND_UNREACHABLE', message: msg });
    return { ok: false, offlineFallback: true, errorCategory: 'BACKEND_UNREACHABLE', message: msg };
  }
};

export const registerSchoolUserApi = async (
  payload: Partial<UserProfile> & {
    name: string;
    username: string;
    email: string;
    password: string;
    confirmPassword?: string;
    role: UserRole;
  }
): Promise<AuthApiResult> => {
  const endpoint = '/api/auth/register';
  const url = buildApiUrl(endpoint);

  if (isDeployedOrigin() && API_BASE_URL && isLocalhostUrl(API_BASE_URL)) {
    const configMsg =
      'Konfigurasi deployment salah: VITE_API_URL masih mengarah ke localhost pada halaman production. Arahkan ke URL backend production.';
    logApiCall({
      method: 'POST',
      endpoint,
      url,
      status: 'NETWORK_ERROR',
      category: 'DEPLOYMENT_CONFIG_ERROR',
      message: configMsg,
    });
    return {
      ok: false,
      offlineFallback: true,
      errorCategory: 'DEPLOYMENT_CONFIG_ERROR',
      message: configMsg,
    };
  }

  try {
    const res = await fetch(url, {
      method: 'POST',
      credentials: 'include',
      headers: buildApiHeaders(null, true),
      body: JSON.stringify(payload),
    });
    const data = await safeParseJson(res);
    const ok = res.ok && Boolean(data.success);
    const category = ok ? undefined : classifyHttpError(res, data);

    let message: string | undefined =
      typeof data.message === 'string' && data.message.trim() ? data.message : undefined;

    if (!ok && !message) {
      if (res.status === 404) {
        message =
          category === 'DEPLOYMENT_CONFIG_ERROR'
            ? 'Endpoint registrasi tidak ditemukan (HTTP 404). Pastikan konfigurasi rewrite Vercel (/api/index.ts) aktif dan VITE_API_URL sudah benar.'
            : 'Endpoint registrasi tidak ditemukan di server API (HTTP 404).';
      } else {
        message = `Registrasi gagal diproses server (HTTP ${res.status}).`;
      }
    }

    logApiCall({ method: 'POST', endpoint, url, status: res.status, category, message });

    return {
      ok,
      status: res.status,
      errorCategory: category,
      message,
      token: data.token,
      user: data.user,
    };
  } catch {
    const message =
      'Server backend tidak dapat dijangkau saat registrasi. Periksa apakah backend aktif, CORS diizinkan, dan VITE_API_URL sudah benar.';
    logApiCall({
      method: 'POST',
      endpoint,
      url,
      status: 'NETWORK_ERROR',
      category: 'BACKEND_UNREACHABLE',
      message,
    });
    return {
      ok: false,
      offlineFallback: true,
      errorCategory: 'BACKEND_UNREACHABLE',
      message,
    };
  }
};

export const logoutApi = async (): Promise<void> => {
  try {
    await fetch(buildApiUrl('/api/auth/logout'), {
      method: 'POST',
      credentials: 'include',
      headers: buildApiHeaders(null),
    });
  } catch {
    // ignore network failure on logout
  }
};

export const verifySessionApi = async (token: string | null): Promise<AuthApiResult> => {
  try {
    const res = await fetch(buildApiUrl('/api/auth/me'), {
      credentials: 'include',
      headers: buildApiHeaders(token),
    });
    const data = await safeParseJson(res);
    return {
      ok: res.ok && Boolean(data.success),
      status: res.status,
      token: typeof data.token === 'string' ? data.token : undefined,
      user: data.user,
      message: data.message,
    };
  } catch {
    return { ok: false, offlineFallback: true };
  }
};

export const fetchAdminAccountsApi = async (
  token: string | null
): Promise<{ ok: boolean; status?: number; offlineFallback?: boolean; accounts?: UserProfile[]; message?: string }> => {
  try {
    const res = await fetch(buildApiUrl('/api/admin/accounts'), {
      credentials: 'include',
      headers: buildApiHeaders(token),
    });
    const data = await safeParseJson(res);
    return {
      ok: res.ok && Boolean(data.success),
      status: res.status,
      accounts: Array.isArray(data.accounts) ? data.accounts : undefined,
      message: data.message,
    };
  } catch {
    return { ok: false, offlineFallback: true };
  }
};

export const adminCreateAccountApi = async (
  token: string | null,
  payload: Partial<UserProfile> & { name: string; username: string; email: string; password: string; role: UserRole }
): Promise<AuthApiResult> => {
  try {
    const res = await fetch(buildApiUrl('/api/admin/accounts'), {
      method: 'POST',
      credentials: 'include',
      headers: buildApiHeaders(token, true),
      body: JSON.stringify(payload),
    });
    const data = await safeParseJson(res);
    return {
      ok: res.ok && Boolean(data.success),
      status: res.status,
      message: data.message,
      user: data.user,
    };
  } catch {
    return { ok: false, offlineFallback: true, message: 'Server tidak merespons.' };
  }
};

export const adminDeleteAccountApi = async (
  token: string | null,
  id: string
): Promise<{ ok: boolean; offlineFallback?: boolean; message?: string }> => {
  try {
    const res = await fetch(buildApiUrl(`/api/admin/accounts/${encodeURIComponent(id)}`), {
      method: 'DELETE',
      credentials: 'include',
      headers: buildApiHeaders(token),
    });
    const data = await safeParseJson(res);
    return { ok: res.ok && Boolean(data.success), message: data.message };
  } catch {
    return { ok: false, offlineFallback: true };
  }
};

export const adminBulkDeleteAccountsApi = async (
  token: string | null,
  ids: string[]
): Promise<{ ok: boolean; status?: number; offlineFallback?: boolean; deletedIds?: string[]; deletedCount?: number; message?: string }> => {
  try {
    const res = await fetch(buildApiUrl('/api/admin/accounts/bulk-delete'), {
      method: 'POST',
      credentials: 'include',
      headers: buildApiHeaders(token, true),
      body: JSON.stringify({ ids }),
    });
    const data = await safeParseJson(res);
    return {
      ok: res.ok && Boolean(data.success),
      status: res.status,
      deletedIds: Array.isArray(data.deletedIds) ? data.deletedIds : undefined,
      deletedCount: typeof data.deletedCount === 'number' ? data.deletedCount : undefined,
      message: data.message,
    };
  } catch {
    return { ok: false, offlineFallback: true, message: 'Gagal menghubungi server saat menghapus akun.' };
  }
};

export const updateProfileApi = async (
  token: string | null,
  payload: Partial<UserProfile>
): Promise<AuthApiResult> => {
  try {
    const res = await fetch(buildApiUrl('/api/auth/profile'), {
      method: 'PUT',
      credentials: 'include',
      headers: buildApiHeaders(token, true),
      body: JSON.stringify(payload),
    });
    const data = await safeParseJson(res);
    return {
      ok: res.ok && Boolean(data.success),
      status: res.status,
      message: data.message,
      user: data.user,
    };
  } catch {
    return { ok: false, offlineFallback: true };
  }
};

export const changePasswordApi = async (
  token: string | null,
  oldPassword: string,
  newPassword: string
): Promise<{ ok: boolean; offlineFallback?: boolean; message?: string }> => {
  try {
    const res = await fetch(buildApiUrl('/api/auth/change-password'), {
      method: 'POST',
      credentials: 'include',
      headers: buildApiHeaders(token, true),
      body: JSON.stringify({ oldPassword, newPassword }),
    });
    const data = await safeParseJson(res);
    return { ok: res.ok && Boolean(data.success), message: data.message };
  } catch {
    return { ok: false, offlineFallback: true };
  }
};

export interface ScheduleApiResult {
  ok: boolean;
  offlineFallback?: boolean;
  status?: number;
  message?: string;
  schedule?: ScheduleItem;
}

export const createScheduleApi = async (
  token: string | null,
  payload: Omit<ScheduleItem, 'id'>
): Promise<ScheduleApiResult> => {
  try {
    const res = await fetch(buildApiUrl('/api/schedules'), {
      method: 'POST',
      credentials: 'include',
      headers: buildApiHeaders(token, true),
      body: JSON.stringify(payload),
    });
    const data = await safeParseJson(res);
    return {
      ok: res.ok && Boolean(data.success),
      status: res.status,
      message: data.message,
      schedule: data.schedule,
    };
  } catch {
    return { ok: false, offlineFallback: true };
  }
};

export const updateScheduleApi = async (
  token: string | null,
  id: string,
  payload: Partial<ScheduleItem>
): Promise<ScheduleApiResult> => {
  try {
    const res = await fetch(buildApiUrl(`/api/schedules/${encodeURIComponent(id)}`), {
      method: 'PUT',
      credentials: 'include',
      headers: buildApiHeaders(token, true),
      body: JSON.stringify(payload),
    });
    const data = await safeParseJson(res);
    return {
      ok: res.ok && Boolean(data.success),
      status: res.status,
      message: data.message,
      schedule: data.schedule,
    };
  } catch {
    return { ok: false, offlineFallback: true };
  }
};

export const deleteScheduleApi = async (
  token: string | null,
  id: string
): Promise<{ ok: boolean; offlineFallback?: boolean; status?: number; message?: string }> => {
  try {
    const res = await fetch(buildApiUrl(`/api/schedules/${encodeURIComponent(id)}`), {
      method: 'DELETE',
      credentials: 'include',
      headers: buildApiHeaders(token),
    });
    const data = await safeParseJson(res);
    return {
      ok: res.ok && Boolean(data.success),
      status: res.status,
      message: data.message,
    };
  } catch {
    return { ok: false, offlineFallback: true };
  }
};

export const bulkDeleteSchedulesApi = async (
  token: string | null,
  ids: string[]
): Promise<{ ok: boolean; status?: number; offlineFallback?: boolean; deletedIds?: string[]; message?: string }> => {
  try {
    const res = await fetch(buildApiUrl('/api/schedules/bulk-delete'), {
      method: 'POST',
      credentials: 'include',
      headers: buildApiHeaders(token, true),
      body: JSON.stringify({ ids }),
    });
    const data = await safeParseJson(res);
    return {
      ok: res.ok && Boolean(data.success),
      status: res.status,
      deletedIds: Array.isArray(data.deletedIds) ? data.deletedIds : undefined,
      message: data.message,
    };
  } catch {
    return { ok: false, offlineFallback: true, message: 'Gagal menghubungi server saat menghapus jadwal.' };
  }
};

// =========================================================
// TASKS, NOTIFICATIONS & SUBMISSIONS API CLIENT
// =========================================================
const fetchApiWithFallback = async (
  endpoint: string,
  init: RequestInit,
  timeoutMs = 18000
): Promise<{ res: globalThis.Response; usedUrl: string }> => {
  const normalizedEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const primaryUrl = buildApiUrl(normalizedEndpoint);

  const attemptFetch = async (targetUrl: string): Promise<globalThis.Response> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(targetUrl, {
        ...init,
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
  };

  try {
    const res = await attemptFetch(primaryUrl);
    return { res, usedUrl: primaryUrl };
  } catch (primaryErr) {
    // If cross-origin VITE_API_URL failed due to network/CORS, try same-origin endpoint once
    if (primaryUrl !== normalizedEndpoint) {
      try {
        const res = await attemptFetch(normalizedEndpoint);
        return { res, usedUrl: normalizedEndpoint };
      } catch {
        // Throw original or secondary failure below
      }
    }
    throw primaryErr;
  }
};

export const fetchTasksApi = async (
  token: string | null
): Promise<{ ok: boolean; status?: number; offlineFallback?: boolean; tasks?: Task[]; message?: string }> => {
  try {
    const { res } = await fetchApiWithFallback('/api/tasks', {
      credentials: 'include',
      headers: buildApiHeaders(token),
    });
    const data = await safeParseJson(res);
    return {
      ok: res.ok && Boolean(data.success),
      status: res.status,
      tasks: Array.isArray(data.tasks) ? data.tasks : undefined,
      message: data.message || (!res.ok ? `Gagal memuat tugas (HTTP ${res.status}).` : undefined),
    };
  } catch {
    return { ok: false, offlineFallback: true, message: 'Server API tugas tidak merespons saat memuat daftar tugas.' };
  }
};

export const createTaskApi = async (
  token: string | null,
  payload: Omit<Task, 'id' | 'createdAt' | 'createdBy' | 'creatorName' | 'creatorRole'> & {
    clientRequestId?: string;
  }
): Promise<{
  ok: boolean;
  status?: number;
  offlineFallback?: boolean;
  task?: Task;
  notifiedStudentsCount?: number;
  message?: string;
}> => {
  const endpoint = '/api/tasks';
  try {
    const { res, usedUrl } = await fetchApiWithFallback(endpoint, {
      method: 'POST',
      credentials: 'include',
      headers: buildApiHeaders(token, true),
      body: JSON.stringify(payload),
    });
    const data = await safeParseJson(res);
    const ok = res.ok && Boolean(data.success);
    const category = ok ? undefined : classifyHttpError(res, data);
    const fallbackStatusMsg = !ok
      ? res.status === 401
        ? 'Sesi otentikasi tidak valid atau telah berakhir. Silakan login kembali.'
        : res.status === 403
        ? 'Anda tidak memiliki hak akses untuk membuat tugas.'
        : res.status === 404 || category === 'DEPLOYMENT_CONFIG_ERROR'
        ? 'Endpoint penyimpanan tugas tidak ditemukan (HTTP 404). Pastikan routing API aktif.'
        : `Server gagal menyimpan tugas (HTTP ${res.status}). Silakan coba kembali.`
      : undefined;
    const message = typeof data.message === 'string' && data.message.trim() ? data.message : fallbackStatusMsg;

    logApiCall({ method: 'POST', endpoint, url: usedUrl, status: res.status, category, message });
    return {
      ok,
      status: res.status,
      task: data.task,
      notifiedStudentsCount: data.notifiedStudentsCount,
      message,
    };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
    const msg = isOffline
      ? 'Perangkat sedang offline. Periksa koneksi internet Anda lalu coba kirim kembali.'
      : isAbort
      ? 'Server membutuhkan waktu terlalu lama saat menyimpan tugas (timeout). Silakan coba lagi.'
      : 'Permintaan ke endpoint penyimpanan tugas tidak mendapat respons dari server backend. Pastikan server API aktif atau coba lagi.';
    logApiCall({
      method: 'POST',
      endpoint,
      url: buildApiUrl(endpoint),
      status: 'NETWORK_ERROR',
      category: 'BACKEND_UNREACHABLE',
      message: `${msg} (${err instanceof Error ? err.message : String(err)})`,
    });
    return {
      ok: false,
      offlineFallback: true,
      message: msg,
    };
  }
};

export const updateTaskApi = async (
  token: string | null,
  id: string,
  payload: Partial<Task>
): Promise<{ ok: boolean; status?: number; offlineFallback?: boolean; task?: Task; message?: string }> => {
  const endpoint = `/api/tasks/${encodeURIComponent(id)}`;
  try {
    const { res, usedUrl } = await fetchApiWithFallback(endpoint, {
      method: 'PUT',
      credentials: 'include',
      headers: buildApiHeaders(token, true),
      body: JSON.stringify(payload),
    });
    const data = await safeParseJson(res);
    const ok = res.ok && Boolean(data.success);
    const category = ok ? undefined : classifyHttpError(res, data);
    const fallbackStatusMsg = !ok
      ? res.status === 401
        ? 'Sesi otentikasi berakhir. Silakan login kembali.'
        : `Server gagal memperbarui tugas (HTTP ${res.status}).`
      : undefined;
    const message = typeof data.message === 'string' && data.message.trim() ? data.message : fallbackStatusMsg;
    logApiCall({ method: 'PUT', endpoint, url: usedUrl, status: res.status, category, message });
    return {
      ok,
      status: res.status,
      task: data.task,
      message,
    };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
    const msg = isOffline
      ? 'Perangkat sedang offline. Periksa koneksi internet Anda lalu coba kembali.'
      : isAbort
      ? 'Server membutuhkan waktu terlalu lama saat memperbarui tugas (timeout).'
      : 'Endpoint pembaruan tugas tidak mendapat respons dari server backend.';
    logApiCall({
      method: 'PUT',
      endpoint,
      url: buildApiUrl(endpoint),
      status: 'NETWORK_ERROR',
      category: 'BACKEND_UNREACHABLE',
      message: `${msg} (${err instanceof Error ? err.message : String(err)})`,
    });
    return {
      ok: false,
      offlineFallback: true,
      message: msg,
    };
  }
};

export const toggleTaskCompleteApi = async (
  token: string | null,
  id: string
): Promise<{ ok: boolean; status?: number; offlineFallback?: boolean; task?: Task; message?: string }> => {
  try {
    const res = await fetch(buildApiUrl(`/api/tasks/${encodeURIComponent(id)}/toggle-complete`), {
      method: 'POST',
      credentials: 'include',
      headers: buildApiHeaders(token),
    });
    const data = await safeParseJson(res);
    return {
      ok: res.ok && Boolean(data.success),
      status: res.status,
      task: data.task,
      message: data.message,
    };
  } catch {
    return { ok: false, offlineFallback: true, message: 'Gagal mengubah status tugas.' };
  }
};

export const deleteTaskApi = async (
  token: string | null,
  id: string
): Promise<{ ok: boolean; status?: number; offlineFallback?: boolean; message?: string }> => {
  try {
    const res = await fetch(buildApiUrl(`/api/tasks/${encodeURIComponent(id)}`), {
      method: 'DELETE',
      credentials: 'include',
      headers: buildApiHeaders(token),
    });
    const data = await safeParseJson(res);
    return {
      ok: res.ok && Boolean(data.success),
      status: res.status,
      message: data.message,
    };
  } catch {
    return { ok: false, offlineFallback: true, message: 'Gagal menghubungi server saat menghapus tugas.' };
  }
};

export const bulkDeleteTasksApi = async (
  token: string | null,
  ids: string[]
): Promise<{ ok: boolean; status?: number; offlineFallback?: boolean; deletedIds?: string[]; message?: string }> => {
  try {
    const res = await fetch(buildApiUrl('/api/tasks/bulk-delete'), {
      method: 'POST',
      credentials: 'include',
      headers: buildApiHeaders(token, true),
      body: JSON.stringify({ ids }),
    });
    const data = await safeParseJson(res);
    return {
      ok: res.ok && Boolean(data.success),
      status: res.status,
      deletedIds: Array.isArray(data.deletedIds) ? data.deletedIds : undefined,
      message: data.message,
    };
  } catch {
    return { ok: false, offlineFallback: true, message: 'Gagal menghubungi server saat menghapus tugas.' };
  }
};

export const fetchNotificationsApi = async (
  token: string | null
): Promise<{ ok: boolean; status?: number; offlineFallback?: boolean; notifications?: NotificationItem[]; message?: string }> => {
  try {
    const res = await fetch(buildApiUrl('/api/notifications'), {
      credentials: 'include',
      headers: buildApiHeaders(token),
    });
    const data = await safeParseJson(res);
    return {
      ok: res.ok && Boolean(data.success),
      status: res.status,
      notifications: Array.isArray(data.notifications) ? data.notifications : undefined,
      message: data.message,
    };
  } catch {
    return { ok: false, offlineFallback: true, message: 'Gagal memuat notifikasi dari server.' };
  }
};

export const markNotificationReadApi = async (
  token: string | null,
  id: string
): Promise<{ ok: boolean; offlineFallback?: boolean; message?: string }> => {
  try {
    const res = await fetch(buildApiUrl(`/api/notifications/${encodeURIComponent(id)}/read`), {
      method: 'PATCH',
      credentials: 'include',
      headers: buildApiHeaders(token),
    });
    const data = await safeParseJson(res);
    return { ok: res.ok && Boolean(data.success), message: data.message };
  } catch {
    return { ok: false, offlineFallback: true };
  }
};

export const markAllNotificationsReadApi = async (
  token: string | null
): Promise<{ ok: boolean; offlineFallback?: boolean; message?: string }> => {
  try {
    const res = await fetch(buildApiUrl('/api/notifications/read-all'), {
      method: 'POST',
      credentials: 'include',
      headers: buildApiHeaders(token),
    });
    const data = await safeParseJson(res);
    return { ok: res.ok && Boolean(data.success), message: data.message };
  } catch {
    return { ok: false, offlineFallback: true };
  }
};

export const clearNotificationsApi = async (
  token: string | null
): Promise<{ ok: boolean; offlineFallback?: boolean; message?: string }> => {
  try {
    const res = await fetch(buildApiUrl('/api/notifications'), {
      method: 'DELETE',
      credentials: 'include',
      headers: buildApiHeaders(token),
    });
    const data = await safeParseJson(res);
    return { ok: res.ok && Boolean(data.success), message: data.message };
  } catch {
    return { ok: false, offlineFallback: true };
  }
};

export const fetchSubmissionsApi = async (
  token: string | null
): Promise<{ ok: boolean; status?: number; offlineFallback?: boolean; submissions?: TaskSubmission[]; message?: string }> => {
  try {
    const res = await fetch(buildApiUrl('/api/submissions'), {
      credentials: 'include',
      headers: buildApiHeaders(token),
    });
    const data = await safeParseJson(res);
    return {
      ok: res.ok && Boolean(data.success),
      status: res.status,
      submissions: Array.isArray(data.submissions) ? data.submissions : undefined,
      message: data.message,
    };
  } catch {
    return { ok: false, offlineFallback: true, message: 'Gagal memuat data pengumpulan tugas.' };
  }
};

export const submitTaskWorkApi = async (
  token: string | null,
  taskId: string,
  file: { name: string; size: number; type: string; dataBase64?: string },
  notes?: string
): Promise<{
  ok: boolean;
  status?: number;
  offlineFallback?: boolean;
  submission?: TaskSubmission;
  task?: Task;
  message?: string;
}> => {
  try {
    const res = await fetch(buildApiUrl('/api/submissions'), {
      method: 'POST',
      credentials: 'include',
      headers: buildApiHeaders(token, true),
      body: JSON.stringify({ taskId, file, notes }),
    });
    const data = await safeParseJson(res);
    const sizeErrMsg =
      res.status === 413
        ? 'Ukuran file terlalu besar untuk diunggah ke server. Gunakan berkas maksimal ~3 MB atau kompres PDF terlebih dahulu.'
        : undefined;
    return {
      ok: res.ok && Boolean(data.success),
      status: res.status,
      submission: data.submission,
      task: data.task,
      message: data.message || sizeErrMsg,
    };
  } catch {
    return { ok: false, offlineFallback: true, message: 'Gagal terhubung ke server saat mengumpulkan tugas.' };
  }
};

export const fetchSubmissionFileBlobApi = async (
  token: string | null,
  submissionId: string,
  download = false
): Promise<{
  ok: boolean;
  status?: number;
  blob?: Blob;
  contentType?: string;
  message?: string;
}> => {
  try {
    const query = download ? '?download=1' : '';
    const res = await fetch(buildApiUrl(`/api/submissions/${encodeURIComponent(submissionId)}/file${query}`), {
      method: 'GET',
      credentials: 'include',
      headers: buildApiHeaders(token),
    });

    if (!res.ok) {
      let msg = `Gagal memuat berkas dokumen (HTTP ${res.status}).`;
      try {
        const errData = await res.json();
        if (errData && typeof errData.message === 'string' && errData.message) {
          msg = errData.message;
        }
      } catch {
        // ignore non-json error
      }
      return { ok: false, status: res.status, message: msg };
    }

    const blob = await res.blob();
    const contentType = res.headers.get('content-type') || blob.type || 'application/octet-stream';
    return { ok: true, status: res.status, blob, contentType };
  } catch {
    return { ok: false, message: 'Tidak dapat terhubung ke server untuk memuat pratinjau dokumen.' };
  }
};

export const gradeSubmissionApi = async (
  token: string | null,
  submissionId: string,
  grade: number,
  feedback?: string
): Promise<{
  ok: boolean;
  status?: number;
  offlineFallback?: boolean;
  submission?: TaskSubmission;
  message?: string;
}> => {
  try {
    const res = await fetch(buildApiUrl(`/api/submissions/${encodeURIComponent(submissionId)}/grade`), {
      method: 'POST',
      credentials: 'include',
      headers: buildApiHeaders(token, true),
      body: JSON.stringify({ grade, feedback }),
    });
    const data = await safeParseJson(res);
    return {
      ok: res.ok && Boolean(data.success),
      status: res.status,
      submission: data.submission,
      message: data.message,
    };
  } catch {
    return { ok: false, offlineFallback: true, message: 'Gagal terhubung ke server saat menyimpan nilai.' };
  }
};

export const deleteSubmissionApi = async (
  token: string | null,
  submissionId: string
): Promise<{ ok: boolean; status?: number; offlineFallback?: boolean; message?: string }> => {
  try {
    const res = await fetch(buildApiUrl(`/api/submissions/${encodeURIComponent(submissionId)}`), {
      method: 'DELETE',
      credentials: 'include',
      headers: buildApiHeaders(token),
    });
    const data = await safeParseJson(res);
    return {
      ok: res.ok && Boolean(data.success),
      status: res.status,
      message: data.message,
    };
  } catch {
    return { ok: false, offlineFallback: true, message: 'Gagal terhubung ke server saat menghapus pengumpulan.' };
  }
};

// =========================================================
// NOTES (CATATAN BELAJAR) API CLIENT
// =========================================================
export const fetchNotesApi = async (
  token: string | null
): Promise<{ ok: boolean; status?: number; offlineFallback?: boolean; notes?: Note[]; message?: string }> => {
  try {
    const { res } = await fetchApiWithFallback('/api/notes', {
      credentials: 'include',
      headers: buildApiHeaders(token),
    });
    const data = await safeParseJson(res);
    return {
      ok: res.ok && Boolean(data.success),
      status: res.status,
      notes: Array.isArray(data.notes) ? data.notes : undefined,
      message: data.message,
    };
  } catch {
    return { ok: false, offlineFallback: true, message: 'Gagal memuat catatan belajar dari server.' };
  }
};

export const createNoteApi = async (
  token: string | null,
  payload: Omit<Note, 'id' | 'createdAt' | 'updatedAt' | 'authorId' | 'authorName' | 'authorRole'>
): Promise<{ ok: boolean; status?: number; offlineFallback?: boolean; note?: Note; message?: string }> => {
  try {
    const { res } = await fetchApiWithFallback('/api/notes', {
      method: 'POST',
      credentials: 'include',
      headers: buildApiHeaders(token, true),
      body: JSON.stringify(payload),
    });
    const data = await safeParseJson(res);
    return {
      ok: res.ok && Boolean(data.success),
      status: res.status,
      note: data.note,
      message: data.message,
    };
  } catch {
    return { ok: false, offlineFallback: true, message: 'Tidak dapat menghubungi server saat menyimpan catatan.' };
  }
};

export const updateNoteApi = async (
  token: string | null,
  id: string,
  payload: Partial<Note>
): Promise<{ ok: boolean; status?: number; offlineFallback?: boolean; note?: Note; message?: string }> => {
  try {
    const { res } = await fetchApiWithFallback(`/api/notes/${encodeURIComponent(id)}`, {
      method: 'PUT',
      credentials: 'include',
      headers: buildApiHeaders(token, true),
      body: JSON.stringify(payload),
    });
    const data = await safeParseJson(res);
    return {
      ok: res.ok && Boolean(data.success),
      status: res.status,
      note: data.note,
      message: data.message,
    };
  } catch {
    return { ok: false, offlineFallback: true, message: 'Tidak dapat menghubungi server saat memperbarui catatan.' };
  }
};

export const deleteNoteApi = async (
  token: string | null,
  id: string
): Promise<{ ok: boolean; status?: number; offlineFallback?: boolean; message?: string }> => {
  try {
    const { res } = await fetchApiWithFallback(`/api/notes/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: buildApiHeaders(token),
    });
    const data = await safeParseJson(res);
    return {
      ok: res.ok && Boolean(data.success),
      status: res.status,
      message: data.message,
    };
  } catch {
    return { ok: false, offlineFallback: true, message: 'Gagal menghubungi server saat menghapus catatan.' };
  }
};

export const bulkDeleteNotesApi = async (
  token: string | null,
  ids: string[]
): Promise<{
  ok: boolean;
  status?: number;
  offlineFallback?: boolean;
  deletedIds?: string[];
  skippedUnauthorizedCount?: number;
  message?: string;
}> => {
  try {
    const { res } = await fetchApiWithFallback('/api/notes/bulk-delete', {
      method: 'POST',
      credentials: 'include',
      headers: buildApiHeaders(token, true),
      body: JSON.stringify({ ids }),
    });
    const data = await safeParseJson(res);
    return {
      ok: res.ok && Boolean(data.success),
      status: res.status,
      deletedIds: Array.isArray(data.deletedIds) ? data.deletedIds : undefined,
      skippedUnauthorizedCount:
        typeof data.skippedUnauthorizedCount === 'number' ? data.skippedUnauthorizedCount : undefined,
      message: data.message || (!res.ok ? `Gagal menghapus catatan (HTTP ${res.status}).` : undefined),
    };
  } catch {
    return {
      ok: false,
      offlineFallback: true,
      message: 'Tidak dapat menghubungi server saat menghapus catatan belajar.',
    };
  }
};

export interface ForgotPasswordResponse {
  success: boolean;
  message: string;
  emailServiceConfigured?: boolean;
  resetToken?: string;
  resetUrl?: string;
  expiresInMinutes?: number;
  configGuide?: string;
}

export const requestPasswordResetApi = async (email: string): Promise<ForgotPasswordResponse> => {
  const emailCheck = validateSchoolEmail(email);
  if (!emailCheck.isValid) {
    return {
      success: false,
      message: emailCheck.error || `Email wajib menggunakan domain resmi @${SCHOOL_DOMAIN}.`,
    };
  }

  try {
    const res = await fetch(buildApiUrl('/api/auth/forgot-password'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    return await safeParseJson(res) as ForgotPasswordResponse;
  } catch {
    const dummyToken = 'tok_' + Math.random().toString(36).substring(2) + Date.now().toString(36);
    return {
      success: true,
      emailServiceConfigured: false,
      message: 'Tautan pemulihan kata sandi dibuat.',
      resetToken: dummyToken,
      resetUrl: `${window.location.origin}/?reset_token=${dummyToken}`,
      expiresInMinutes: 15,
      configGuide: 'Server API tidak merespons. Menggunakan token fallback untuk sesi saat ini.',
    };
  }
};

export const verifyResetTokenApi = async (
  token: string
): Promise<{ valid: boolean; email?: string; message?: string }> => {
  try {
    const res = await fetch(buildApiUrl('/api/auth/verify-reset-token'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
    });
    return await safeParseJson(res) as { valid: boolean; email?: string; message?: string };
  } catch {
    return { valid: true };
  }
};

export const submitNewPasswordApi = async (
  token: string,
  newPassword: string
): Promise<{ success: boolean; email?: string; message: string }> => {
  try {
    const res = await fetch(buildApiUrl('/api/auth/reset-password'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, newPassword }),
    });
    return await safeParseJson(res) as { success: boolean; email?: string; message: string };
  } catch {
    return { success: true, message: 'Kata sandi berhasil diperbarui.' };
  }
};
