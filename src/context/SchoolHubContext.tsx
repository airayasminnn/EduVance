import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import confetti from 'canvas-confetti';
import {
  UserProfile,
  UserRole,
  Task,
  ScheduleItem,
  Note,
  NoteCategory,
  NotificationItem,
  ActivityLog,
  ActivePage,
  ThemeMode,
  TaskSubmission,
  StudentGrade,
} from '../types';
import {
  initialAccounts,
  initialCategories,
  initialSubjectList,
  initialNotes,
  initialActivityLogs,
  initialSchedules,
  initialGrades,
} from '../data/dummyData';
import {
  SCHOOL_NAME,
  SCHOOL_DOMAIN,
  validateSchoolEmail,
  validateUsernameForRole,
  isReservedAdminUsername,
  isValidWeekday,
  canUserManageSchedule,
  hashPassword,
  verifyPassword,
  syncBootstrapApi,
  loginSchoolUserApi,
  loginAdminUserApi,
  logoutApi,
  verifySessionApi,
  fetchAdminAccountsApi,
  registerSchoolUserApi,
  adminCreateAccountApi,
  adminDeleteAccountApi,
  adminBulkDeleteAccountsApi,
  updateProfileApi,
  changePasswordApi,
  createScheduleApi,
  updateScheduleApi,
  deleteScheduleApi,
  bulkDeleteSchedulesApi,
  fetchTasksApi,
  createTaskApi,
  updateTaskApi,
  toggleTaskCompleteApi,
  deleteTaskApi,
  bulkDeleteTasksApi,
  fetchNotificationsApi,
  markNotificationReadApi,
  markAllNotificationsReadApi,
  clearNotificationsApi,
  fetchSubmissionsApi,
  submitTaskWorkApi,
  gradeSubmissionApi,
  deleteSubmissionApi,
  fetchSubmissionFileBlobApi,
  fetchNotesApi,
  createNoteApi,
  updateNoteApi,
  deleteNoteApi,
  bulkDeleteNotesApi,
} from '../utils/authUtils';

const normalizeLegacySchoolText = (value?: string): string | undefined => {
  if (!value) return value;
  return value
    .replace(/SMK\s*Negeri\s*1\s*Jakarta/gi, SCHOOL_NAME)
    .replace(/SMKN\s*1\s*Jakarta/gi, SCHOOL_NAME)
    .replace(/smkn1jkt\.sch\.id/gi, SCHOOL_DOMAIN);
};

export interface ToastMessage {
  id: string;
  title?: string;
  message: string;
  type: 'success' | 'error' | 'info' | 'warning';
}

export interface ConfirmDialogConfig {
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  isDestructive?: boolean;
  onConfirm: () => void | Promise<void>;
  onCancel?: () => void;
}

export interface TaskSaveResult {
  success: boolean;
  message?: string;
}

interface SchoolHubContextType {
  // Auth & RBAC
  isLoggedIn: boolean;
  isAdminVerified: boolean;
  currentUser: UserProfile;
  accounts: UserProfile[];
  login: (identifier: string, password?: string, rememberMe?: boolean) => Promise<{ success: boolean; reason?: 'not_found' | 'wrong_password'; message?: string }>;
  loginAdmin: (username: string, password: string, rememberMe?: boolean) => Promise<{ success: boolean; reason?: 'not_found' | 'wrong_password' | 'not_admin'; message?: string }>;
  refreshAdminAccounts: () => Promise<boolean>;
  logout: () => void;
  registerUser: (
    userData: Partial<UserProfile> & {
      name: string;
      username: string;
      email: string;
      password?: string;
      confirmPassword?: string;
      role: UserRole;
    }
  ) => Promise<{ success: boolean; message?: string }>;
  createAdminManagedAccount: (userData: Partial<UserProfile> & { name: string; username: string; email: string; password: string; role: UserRole }) => Promise<boolean>;
  updateCurrentProfile: (updated: Partial<UserProfile>) => Promise<boolean>;
  changePassword: (oldPass: string, newPass: string) => boolean;
  resetPasswordByEmail: (email: string, newPass: string) => boolean;
  uploadCustomAvatar: (file: File) => Promise<{ success: boolean; message: string }>;
  removeCustomAvatar: () => void;

  // Navigation
  activePage: ActivePage;
  setActivePage: (page: ActivePage) => void;

  // Theme
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => void;
  isDarkEffective: boolean;

  // Tasks (RBAC enforced + Backend & Real-time WebSocket synced)
  tasks: Task[];
  isTasksLoading: boolean;
  tasksError: string | null;
  reloadTasksAndNotifications: () => Promise<void>;
  selectedTaskIdForDetail: string | null;
  setSelectedTaskIdForDetail: (id: string | null) => void;
  addTask: (
    task: Omit<Task, 'id' | 'createdAt' | 'createdBy' | 'creatorName' | 'creatorRole'> & {
      clientRequestId?: string;
    }
  ) => Promise<TaskSaveResult>;
  updateTask: (id: string, task: Partial<Task>) => Promise<TaskSaveResult>;
  deleteTask: (id: string) => Promise<boolean>;
  deleteMultipleTasks: (ids: string[]) => Promise<boolean>;
  toggleTaskStatus: (id: string) => Promise<void>;

  // Note Categories CRUD (Dynamic & Editable)
  categories: NoteCategory[];
  addCategory: (cat: Omit<NoteCategory, 'id' | 'createdAt'>) => void;
  updateCategory: (id: string, name: string, colorTag: string, description?: string) => void;
  deleteCategory: (id: string) => void;

  // Notes CRUD (Database-backed + RBAC protected)
  notes: Note[];
  addNote: (note: Omit<Note, 'id' | 'createdAt' | 'updatedAt' | 'authorId' | 'authorName' | 'authorRole'>) => Promise<boolean>;
  updateNote: (id: string, note: Partial<Note>) => Promise<boolean>;
  deleteNote: (id: string) => Promise<boolean>;
  deleteMultipleNotes: (ids: string[]) => Promise<boolean>;
  togglePinNote: (id: string) => Promise<void>;

  // Subjects Management (Admin)
  subjects: string[];
  addSubject: (name: string) => void;
  updateSubject: (oldName: string, newName: string) => void;
  deleteSubject: (name: string) => void;

  // Accounts Management (Admin)
  addUserAccount: (user: Partial<UserProfile> & { name: string; username: string; email: string; password?: string; role: UserRole }) => Promise<boolean>;
  updateUserAccount: (id: string, updated: Partial<UserProfile>) => void;
  deleteUserAccount: (id: string) => Promise<boolean>;
  deleteMultipleUserAccounts: (ids: string[]) => Promise<{ success: boolean; count: number }>;

  // Schedules
  schedules: ScheduleItem[];
  addSchedule: (schedule: Omit<ScheduleItem, 'id'>) => Promise<boolean>;
  updateSchedule: (id: string, schedule: Partial<ScheduleItem>) => Promise<boolean>;
  deleteSchedule: (id: string) => Promise<boolean>;
  deleteMultipleSchedules: (ids: string[]) => Promise<boolean>;

  // Task Submissions (Upload tugas siswa & Penilaian Guru)
  submissions: TaskSubmission[];
  submitTaskWork: (
    taskId: string,
    fileData: { name: string; size: number; type: string; dataBase64?: string },
    notes?: string
  ) => Promise<{ success: boolean; message: string }>;
  gradeTaskSubmission: (submissionId: string, grade: number, feedback?: string) => Promise<boolean>;
  deleteTaskSubmission: (submissionId: string) => Promise<boolean>;
  fetchSubmissionFileBlob: (
    submissionId: string,
    download?: boolean
  ) => Promise<{ ok: boolean; status?: number; blob?: Blob; contentType?: string; message?: string }>;

  // Rekap Nilai (Admin, Guru, Siswa)
  grades: StudentGrade[];
  addStudentGrade: (grade: Omit<StudentGrade, 'id' | 'updatedAt' | 'updatedBy'>) => boolean;
  updateStudentGrade: (id: string, updated: Partial<StudentGrade>) => boolean;
  deleteStudentGrade: (id: string) => boolean;
  deleteMultipleGrades: (ids: string[]) => boolean;

  // Notifications
  notifications: NotificationItem[];
  markNotificationAsRead: (id: string) => void;
  markAllNotificationsAsRead: () => void;
  clearAllNotifications: () => void;

  // Activity Logs
  activityLogs: ActivityLog[];
  logActivity: (action: string, type: ActivityLog['type']) => void;

  // Pomodoro
  recordPomodoroSession: () => void;

  // UI state
  isSearchOpen: boolean;
  setIsSearchOpen: (open: boolean) => void;
  toasts: ToastMessage[];
  showToast: (message: string, type?: ToastMessage['type'], title?: string) => void;
  removeToast: (id: string) => void;
  confirmDialog: ConfirmDialogConfig;
  requestConfirm: (config: Omit<ConfirmDialogConfig, 'isOpen'>) => void;
  closeConfirm: () => void;

  // Realtime Computed Stats
  totalSiswaCount: number;
  totalGuruCount: number;
  totalTasksCount: number;
  totalCompletedTasksCount: number;
  totalPendingTasksCount: number;
  totalNotesCount: number;
  studentCompletedTasksCount: number;
  studentPendingTasksCount: number;
  todaySchedules: ScheduleItem[];
}

const SchoolHubContext = createContext<SchoolHubContextType | undefined>(undefined);

export const SchoolHubProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // 1. Accounts list state - Filter out any legacy dummy/demo accounts
  const [accounts, setAccounts] = useState<UserProfile[]>(() => {
    // List of demo IDs to permanently clean from storage
    const demoUserIds = new Set([
      'usr_siswa_001',
      'usr_siswa_002',
      'usr_siswa_003',
      'usr_siswa_004',
      'usr_guru_001',
      'usr_guru_002',
    ]);

    const saved = localStorage.getItem('schoolhub_accounts_v2');
    if (saved) {
      try {
        const parsed: UserProfile[] = JSON.parse(saved);
        // Retain only valid non-demo accounts, plus ensure official admin exists
        const cleaned: UserProfile[] = parsed
          .filter((acc) => !demoUserIds.has(acc.id))
          .map((acc) => ({
            ...acc,
            school: (acc.school ? normalizeLegacySchoolText(acc.school) : SCHOOL_NAME) || SCHOOL_NAME,
          }));
        const hasAdmin = cleaned.some((acc) => acc.role === 'admin');
        if (!hasAdmin && initialAccounts.length > 0) {
          cleaned.push(initialAccounts[0]);
        }
        return cleaned;
      } catch {
        // fallback
      }
    }
    return initialAccounts; // Only Admin account
  });

  // 2. Current User state - Default to official admin if no user or demo user was logged in
  const [currentUser, setCurrentUser] = useState<UserProfile>(() => {
    const demoUserIds = new Set([
      'usr_siswa_001',
      'usr_siswa_002',
      'usr_siswa_003',
      'usr_siswa_004',
      'usr_guru_001',
      'usr_guru_002',
    ]);

    const saved = localStorage.getItem('schoolhub_current_user_v2');
    if (saved) {
      try {
        const parsed: UserProfile = JSON.parse(saved);
        if (!demoUserIds.has(parsed.id)) {
          return {
            ...parsed,
            school: parsed.school ? normalizeLegacySchoolText(parsed.school) : SCHOOL_NAME,
          };
        }
      } catch {
        // fallback
      }
    }
    return initialAccounts[0]; // Admin account
  });

  // 3. Login session state (Admin sessions are never trusted purely from localStorage without live token verification)
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(() => {
    const saved = localStorage.getItem('schoolhub_auth_session_v2');
    const userSaved = localStorage.getItem('schoolhub_current_user_v2');
    if (userSaved) {
      try {
        const parsed: UserProfile = JSON.parse(userSaved);
        const demoUserIds = ['usr_siswa_001', 'usr_siswa_002', 'usr_siswa_003', 'usr_siswa_004', 'usr_guru_001', 'usr_guru_002'];
        if (demoUserIds.includes(parsed.id) || parsed.role === 'admin') {
          localStorage.removeItem('schoolhub_auth_session_v2');
          if (demoUserIds.includes(parsed.id)) {
            localStorage.removeItem('schoolhub_current_user_v2');
          }
          return false;
        }
      } catch {
        // fallback
      }
    }
    return saved !== null ? JSON.parse(saved) : false;
  });

  // 4. Navigation page
  const [activePage, setActivePage] = useState<ActivePage>('dashboard');

  // 5. Theme Mode ('light' | 'dark' | 'system')
  const [themeMode, setThemeMode] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem('schoolhub_theme_mode');
    return (saved as ThemeMode) || 'light';
  });

  const [isDarkEffective, setIsDarkEffective] = useState<boolean>(false);

  // 6. Tasks (Real data loaded from backend DB — zero dummy/static tasks)
  const [tasks, setTasks] = useState<Task[]>(() => {
    try {
      const cached = localStorage.getItem('schoolhub_tasks_cache_v3');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });
  const [isTasksLoading, setIsTasksLoading] = useState<boolean>(false);
  const [tasksError, setTasksError] = useState<string | null>(null);
  const [selectedTaskIdForDetail, setSelectedTaskIdForDetail] = useState<string | null>(null);

  // 7. Categories
  const [categories, setCategories] = useState<NoteCategory[]>(() => {
    const saved = localStorage.getItem('schoolhub_categories_v2');
    return saved ? JSON.parse(saved) : initialCategories;
  });

  // 8. Notes (Database-backed per-user + official notes)
  const [notes, setNotes] = useState<Note[]>(() => {
    try {
      const saved = localStorage.getItem('schoolhub_notes_v2');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return initialNotes;
  });

  // 9. Subjects
  const [subjects, setSubjects] = useState<string[]>(() => {
    const saved = localStorage.getItem('schoolhub_subjects_v2');
    return saved ? JSON.parse(saved) : initialSubjectList;
  });

  // 10. Schedules
  const [schedules, setSchedules] = useState<ScheduleItem[]>(() => {
    const saved = localStorage.getItem('schoolhub_schedules_v2');
    return saved ? JSON.parse(saved) : initialSchedules;
  });

  // 11. Notifications (Per-user persistent notifications loaded from backend DB — zero dummy data)
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  // 12. Activity Logs
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>(() => {
    const saved = localStorage.getItem('schoolhub_activities_v2');
    if (!saved) return initialActivityLogs;
    try {
      const parsed: ActivityLog[] = JSON.parse(saved);
      return parsed.map((log) => ({
        ...log,
        action: normalizeLegacySchoolText(log.action) || log.action,
      }));
    } catch {
      return initialActivityLogs;
    }
  });

  // 13. Task Submissions (Per-user isolated submissions loaded from backend DB — zero dummy data)
  const [submissions, setSubmissions] = useState<TaskSubmission[]>([]);

  // 14. Student Grades & Rekap Nilai
  const [grades, setGrades] = useState<StudentGrade[]>(() => {
    const saved = localStorage.getItem('schoolhub_grades_v2');
    return saved ? JSON.parse(saved) : initialGrades;
  });

  // 15. In-memory session token & Admin verification state (never stored in localStorage) & UI Modals & Toasts
  const [authToken, setAuthToken] = useState<string | null>(null);
  const authTokenRef = useRef<string | null>(null);
  authTokenRef.current = authToken;
  const [isAdminVerified, setIsAdminVerified] = useState<boolean>(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogConfig>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {},
  });

  // Clean up legacy AI chat history & legacy dummy localStorage keys; restore real server session via HttpOnly cookie if available
  useEffect(() => {
    try {
      localStorage.removeItem('schoolhub_ai_chat_history');
      localStorage.removeItem('schoolhub_tasks_v2');
      localStorage.removeItem('schoolhub_notifs_v2');
      localStorage.removeItem('schoolhub_submissions_v2');
    } catch {
      // ignore storage errors
    }

    verifySessionApi(authTokenRef.current).then((res) => {
      if (res.ok && res.user) {
        if (res.token) {
          authTokenRef.current = res.token;
          setAuthToken(res.token);
        }
        setCurrentUser(res.user);
        setIsLoggedIn(true);
        setIsAdminVerified(res.user.role === 'admin');
      } else if (!res.offlineFallback && res.status === 401 && !authTokenRef.current) {
        setIsLoggedIn(false);
        setIsAdminVerified(false);
        localStorage.removeItem('schoolhub_auth_session_v2');
      }
    });

    syncBootstrapApi(accounts, schedules).then((res) => {
      if (res.ok && res.schedules && res.schedules.length > 0) {
        setSchedules((prev) => {
          const existingIds = new Set(prev.map((s) => s.id));
          const merged = [...prev];
          for (const srvSch of res.schedules!) {
            if (!existingIds.has(srvSch.id)) {
              merged.push(srvSch);
            }
          }
          return merged;
        });
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync non-sensitive UI & user-scoped caches to localStorage
  useEffect(() => {
    localStorage.setItem('schoolhub_accounts_v2', JSON.stringify(accounts));
  }, [accounts]);

  useEffect(() => {
    localStorage.setItem('schoolhub_current_user_v2', JSON.stringify(currentUser));
  }, [currentUser]);

  useEffect(() => {
    localStorage.setItem('schoolhub_auth_session_v2', JSON.stringify(isLoggedIn));
  }, [isLoggedIn]);

  useEffect(() => {
    try {
      localStorage.setItem('schoolhub_tasks_cache_v3', JSON.stringify(tasks));
    } catch {
      // ignore quota error
    }
  }, [tasks]);

  useEffect(() => {
    localStorage.setItem('schoolhub_categories_v2', JSON.stringify(categories));
  }, [categories]);

  useEffect(() => {
    if (!isLoggedIn || !currentUser?.id) return;
    try {
      localStorage.setItem(`schoolhub_notes_cache_v3_${currentUser.id}`, JSON.stringify(notes));
      localStorage.removeItem('schoolhub_notes_v2');
    } catch {
      // ignore
    }
  }, [notes, isLoggedIn, currentUser?.id]);

  useEffect(() => {
    localStorage.setItem('schoolhub_subjects_v2', JSON.stringify(subjects));
  }, [subjects]);

  useEffect(() => {
    localStorage.setItem('schoolhub_schedules_v2', JSON.stringify(schedules));
  }, [schedules]);

  useEffect(() => {
    if (!isLoggedIn || !currentUser?.id) return;
    try {
      localStorage.setItem(`schoolhub_notifs_cache_v3_${currentUser.id}`, JSON.stringify(notifications));
    } catch {
      // ignore
    }
  }, [notifications, isLoggedIn, currentUser?.id]);

  useEffect(() => {
    localStorage.setItem('schoolhub_activities_v2', JSON.stringify(activityLogs));
  }, [activityLogs]);

  useEffect(() => {
    if (!isLoggedIn || !currentUser?.id) return;
    try {
      localStorage.setItem(`schoolhub_submissions_cache_v3_${currentUser.id}`, JSON.stringify(submissions));
    } catch {
      // ignore
    }
  }, [submissions, isLoggedIn, currentUser?.id]);

  useEffect(() => {
    localStorage.setItem('schoolhub_grades_v2', JSON.stringify(grades));
  }, [grades]);

  // Handle Theme changes & system preference
  useEffect(() => {
    localStorage.setItem('schoolhub_theme_mode', themeMode);

    const updateThemeClass = () => {
      let isDark = false;
      if (themeMode === 'dark') {
        isDark = true;
      } else if (themeMode === 'system') {
        isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      }

      setIsDarkEffective(isDark);
      if (isDark) {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
    };

    updateThemeClass();

    if (themeMode === 'system') {
      const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
      const listener = () => updateThemeClass();
      mediaQuery.addEventListener('change', listener);
      return () => mediaQuery.removeEventListener('change', listener);
    }
  }, [themeMode]);

  // Toast Helpers
  const showToast = (message: string, type: ToastMessage['type'] = 'info', title?: string) => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`;
    setToasts((prev) => [...prev, { id, message, type, title }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  };

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // Confirm Dialog Helpers
  const requestConfirm = (config: Omit<ConfirmDialogConfig, 'isOpen'>) => {
    setConfirmDialog({ ...config, isOpen: true });
  };

  const closeConfirm = () => {
    setConfirmDialog((prev) => ({ ...prev, isOpen: false }));
  };

  // Log Activity Helper
  const logActivity = (action: string, type: ActivityLog['type']) => {
    const newLog: ActivityLog = {
      id: `act_${Date.now()}`,
      userId: currentUser.id,
      userName: currentUser.name,
      userRole: currentUser.role,
      action,
      timestamp: 'Baru saja',
      type,
    };
    setActivityLogs((prev) => [newLog, ...prev.slice(0, 39)]); // keep last 40
  };

  // Auth: Public Registration (Guru & Siswa ONLY — Admin username & role forbidden, persisted to DB)
  const registerUser = async (
    userData: Partial<UserProfile> & {
      name: string;
      username: string;
      email: string;
      password?: string;
      confirmPassword?: string;
      role: UserRole;
    }
  ): Promise<{ success: boolean; message?: string }> => {
    if (userData.role === 'admin' || (userData.role !== 'guru' && userData.role !== 'siswa')) {
      const msg = 'Akses ditolak: Pendaftaran akun Administrator hanya dapat dilakukan oleh administrator terotorisasi.';
      showToast(msg, 'error');
      return { success: false, message: msg };
    }

    if (!userData.name || !userData.name.trim()) {
      const msg = 'Nama lengkap wajib diisi.';
      showToast(msg, 'error');
      return { success: false, message: msg };
    }

    const usernameCheck = validateUsernameForRole(userData.username, userData.role);
    if (!usernameCheck.isValid) {
      const msg = usernameCheck.error || 'Username tidak valid.';
      showToast(msg, 'error');
      return { success: false, message: msg };
    }

    const emailValidation = validateSchoolEmail(userData.email);
    if (!emailValidation.isValid) {
      const msg = emailValidation.error || `Email sekolah harus berakhiran @${SCHOOL_DOMAIN}.`;
      showToast(msg, 'error');
      return { success: false, message: msg };
    }

    const cleanUsername = usernameCheck.cleanUsername;
    const cleanEmail = userData.email.trim().toLowerCase();

    if (isReservedAdminUsername(cleanUsername)) {
      const msg = 'Username tersebut dikhususkan untuk Administrator dan tidak boleh digunakan oleh Guru atau Siswa.';
      showToast(msg, 'error');
      return { success: false, message: msg };
    }

    const rawPassword = userData.password || '';
    if (rawPassword.length < 6) {
      const msg = 'Kata sandi minimal 6 karakter.';
      showToast(msg, 'error');
      return { success: false, message: msg };
    }

    if (userData.confirmPassword !== undefined && rawPassword !== userData.confirmPassword) {
      const msg = 'Konfirmasi kata sandi tidak cocok.';
      showToast(msg, 'error');
      return { success: false, message: msg };
    }

    const apiRes = await registerSchoolUserApi({
      ...userData,
      name: userData.name.trim(),
      username: cleanUsername,
      email: cleanEmail,
      password: rawPassword,
      confirmPassword: userData.confirmPassword,
    });

    if (!apiRes.ok || !apiRes.user) {
      const msg =
        apiRes.message ||
        (apiRes.offlineFallback
          ? 'Tidak dapat terhubung ke server database saat mendaftar. Pastikan server aktif dan coba kembali.'
          : 'Registrasi gagal disimpan ke server. Silakan periksa kembali data Anda.');
      showToast(msg, 'error');
      return { success: false, message: msg };
    }

    const securedPassword = hashPassword(rawPassword);

    const defaultAvatars: Record<UserRole, string> = {
      siswa: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80',
      guru: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=300&q=80',
      admin: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=300&q=80',
    };

    const newAccount: UserProfile = {
      ...apiRes.user,
      id: apiRes.user.id,
      name: apiRes.user.name || userData.name.trim(),
      username: apiRes.user.username || cleanUsername,
      email: apiRes.user.email || cleanEmail,
      password: securedPassword,
      avatar: apiRes.user.avatar || defaultAvatars[apiRes.user.role || userData.role],
      customAvatar: apiRes.user.customAvatar ?? null,
      role: apiRes.user.role,
      createdAt: apiRes.user.createdAt || new Date().toISOString(),
      school: apiRes.user.school || SCHOOL_NAME,
    };

    if (apiRes.token) {
      authTokenRef.current = apiRes.token;
      setAuthToken(apiRes.token);
    }
    setAccounts((prev) => [
      ...prev.filter(
        (acc) =>
          acc.id !== newAccount.id &&
          acc.username.toLowerCase() !== newAccount.username.toLowerCase() &&
          acc.email.toLowerCase() !== newAccount.email.toLowerCase()
      ),
      newAccount,
    ]);
    setIsAdminVerified(false);
    setCurrentUser(newAccount);
    setIsLoggedIn(true);
    setActivePage('dashboard');
    localStorage.setItem('schoolhub_auth_session_v2', 'true');

    const successMessage = `Registrasi berhasil! Selamat datang di SchoolHub ${SCHOOL_NAME}, ${newAccount.name} (${newAccount.role.toUpperCase()}).`;
    logActivity(`Pendaftaran akun baru ${SCHOOL_NAME} sebagai ${newAccount.role.toUpperCase()}`, 'auth');
    showToast(successMessage, 'success');
    return { success: true, message: successMessage };
  };

  // Auth: Admin-only secure account creation (can create admin, guru, or siswa)
  const createAdminManagedAccount = async (
    userData: Partial<UserProfile> & { name: string; username: string; email: string; password: string; role: UserRole }
  ): Promise<boolean> => {
    if (currentUser.role !== 'admin' || !isAdminVerified) {
      showToast('Akses ditolak: Hanya Administrator terverifikasi yang dapat membuat akun dari panel Admin.', 'error');
      return false;
    }

    const usernameCheck = validateUsernameForRole(userData.username, userData.role);
    if (!usernameCheck.isValid) {
      showToast(usernameCheck.error || 'Username tidak valid untuk role tersebut.', 'error');
      return false;
    }

    const emailCheck = validateSchoolEmail(userData.email);
    if (!emailCheck.isValid) {
      showToast(emailCheck.error || `Email wajib berakhiran @${SCHOOL_DOMAIN}.`, 'error');
      return false;
    }

    if (!userData.password || userData.password.length < 6) {
      showToast('Kata sandi akun baru minimal 6 karakter.', 'error');
      return false;
    }

    const cleanUsername = usernameCheck.cleanUsername;
    const cleanEmail = userData.email.trim().toLowerCase();

    if (accounts.some((acc) => acc.username.toLowerCase() === cleanUsername)) {
      showToast('Username sudah digunakan oleh akun lain.', 'error');
      return false;
    }

    if (accounts.some((acc) => acc.email.toLowerCase() === cleanEmail)) {
      showToast('Email sudah terdaftar di sistem.', 'error');
      return false;
    }

    const apiRes = await adminCreateAccountApi(authToken, {
      ...userData,
      username: cleanUsername,
      email: cleanEmail,
    });

    if (!apiRes.ok && !apiRes.offlineFallback) {
      showToast(apiRes.message || 'Gagal membuat akun baru.', 'error');
      return false;
    }

    const defaultAvatars: Record<UserRole, string> = {
      siswa: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80',
      guru: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=300&q=80',
      admin: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=300&q=80',
    };

    const newAccount: UserProfile = {
      ...(apiRes.user || {}),
      id: apiRes.user?.id || `usr_${userData.role}_${Date.now()}`,
      name: userData.name.trim(),
      username: cleanUsername,
      email: cleanEmail,
      password: hashPassword(userData.password),
      avatar: apiRes.user?.avatar || defaultAvatars[userData.role],
      customAvatar: null,
      role: userData.role,
      createdAt: apiRes.user?.createdAt || new Date().toISOString(),
      grade: userData.role === 'siswa' ? userData.grade || 'XII RPL 1' : undefined,
      major: userData.role === 'siswa' ? userData.major || 'Rekayasa Perangkat Lunak' : undefined,
      school: SCHOOL_NAME,
      nisn: userData.role === 'siswa' ? userData.nisn || `00${Math.floor(10000000 + Math.random() * 90000000)}` : undefined,
      streakDays: userData.role === 'siswa' ? 1 : undefined,
      totalStudyHours: userData.role === 'siswa' ? 0 : undefined,
      completedTasksCount: 0,
      pomodoroSessionsCount: 0,
      subjectTaught: userData.role === 'guru' ? userData.subjectTaught?.trim() || 'Pemrograman Web' : undefined,
      nip: userData.role === 'guru' ? userData.nip || `1985${Math.floor(10000000000000 + Math.random() * 90000000000000)}` : undefined,
      accessLevel: userData.role === 'admin' ? userData.accessLevel || 'Administrator Sekolah' : undefined,
      notificationsEnabled: {
        email: true,
        deadlineReminder: true,
        scheduleAlert: true,
        schoolInfo: true,
      },
    };

    setAccounts((prev) => [...prev, newAccount]);
    logActivity(`Admin menambahkan akun baru ${newAccount.role.toUpperCase()}: ${newAccount.name} (@${newAccount.username})`, 'account');
    showToast(`Akun ${newAccount.role.toUpperCase()} "${newAccount.name}" (@${newAccount.username}) berhasil dibuat!`, 'success');
    return true;
  };

  // Auth: Unified Login (supports Admin, Guru, and Siswa directly from main login form with backend verification)
  const login = async (
    identifier: string,
    password = '',
    rememberMe = true
  ): Promise<{ success: boolean; reason?: 'not_found' | 'wrong_password'; message?: string }> => {
    const cleanId = identifier.trim().toLowerCase();

    const apiRes = await loginSchoolUserApi(cleanId, password);

    if (!apiRes.offlineFallback) {
      if (!apiRes.ok || !apiRes.user) {
        const msg = apiRes.message || 'Login gagal.';
        showToast(msg, 'error');
        const reason = apiRes.status === 404 ? 'not_found' : 'wrong_password';
        return { success: false, reason, message: msg };
      }

      if (apiRes.token) {
        authTokenRef.current = apiRes.token;
        setAuthToken(apiRes.token);
      }
      const isRoleAdmin = apiRes.user.role === 'admin' && Boolean(apiRes.token);
      setIsAdminVerified(isRoleAdmin);

      const localExisting = accounts.find(
        (acc) => acc.id === apiRes.user?.id || acc.username.toLowerCase() === apiRes.user?.username.toLowerCase()
      );
      const mergedUser: UserProfile = {
        ...(localExisting || {}),
        ...(apiRes.user as UserProfile),
        password: localExisting?.password || hashPassword(password),
      };

      if (isRoleAdmin && apiRes.token) {
        const adminAccountsRes = await fetchAdminAccountsApi(apiRes.token);
        if (adminAccountsRes.ok && adminAccountsRes.accounts) {
          setAccounts((prev) =>
            adminAccountsRes.accounts!.map((srvAcc) => {
              const existing = prev.find((a) => a.id === srvAcc.id);
              return {
                ...(existing || {}),
                ...srvAcc,
                password: existing?.password || (srvAcc.id === mergedUser.id ? mergedUser.password : ''),
              };
            })
          );
        } else {
          setAccounts((prev) => {
            const exists = prev.some((a) => a.id === mergedUser.id);
            return exists ? prev.map((a) => (a.id === mergedUser.id ? mergedUser : a)) : [...prev, mergedUser];
          });
        }
      } else {
        setAccounts((prev) => {
          const exists = prev.some((a) => a.id === mergedUser.id);
          return exists ? prev.map((a) => (a.id === mergedUser.id ? mergedUser : a)) : [...prev, mergedUser];
        });
      }

      setCurrentUser(mergedUser);
      setIsLoggedIn(true);
      setActivePage('dashboard');
      if (rememberMe && !isRoleAdmin) localStorage.setItem('schoolhub_auth_session_v2', 'true');
      logActivity(`Login ke sistem sebagai ${mergedUser.role.toUpperCase()}`, 'auth');
      showToast(`Selamat datang kembali, ${mergedUser.name}! Masuk sebagai ${mergedUser.role.toUpperCase()}.`, 'success');
      return { success: true };
    }

    // Offline fallback verification
    const account = accounts.find(
      (acc) => acc.email.toLowerCase() === cleanId || acc.username.toLowerCase() === cleanId
    );

    if (!account) {
      const msg = 'Akun belum terdaftar. Silakan registrasi terlebih dahulu sebagai Guru atau Siswa.';
      showToast(msg, 'error');
      return { success: false, reason: 'not_found', message: msg };
    }

    if (!password || !verifyPassword(password, account.password)) {
      const msg = 'Kata sandi yang Anda masukkan salah. Periksa kembali sandi Anda.';
      showToast(msg, 'error');
      return { success: false, reason: 'wrong_password', message: msg };
    }

    const isRoleAdmin = account.role === 'admin';
    setIsAdminVerified(isRoleAdmin);
    setCurrentUser(account);
    setIsLoggedIn(true);
    setActivePage('dashboard');
    if (rememberMe && !isRoleAdmin) localStorage.setItem('schoolhub_auth_session_v2', 'true');
    logActivity(`Login ke sistem sebagai ${account.role.toUpperCase()}`, 'auth');
    showToast(`Selamat datang kembali, ${account.name}! Masuk sebagai ${account.role.toUpperCase()}.`, 'success');
    return { success: true };
  };

  // Auth: Dedicated Admin Login (Username Admin + Password ONLY, verified via backend DB)
  const loginAdmin = async (
    username: string,
    password: string,
    _rememberMe = true
  ): Promise<{ success: boolean; reason?: 'not_found' | 'wrong_password' | 'not_admin'; message?: string }> => {
    const cleanUsername = username.trim().toLowerCase();
    if (!cleanUsername || cleanUsername.includes('@')) {
      const msg = 'Login Admin wajib menggunakan Username khusus Admin, bukan email.';
      showToast(msg, 'error');
      return { success: false, reason: 'not_admin', message: msg };
    }

    const apiRes = await loginAdminUserApi(cleanUsername, password);

    if (!apiRes.offlineFallback) {
      if (!apiRes.ok || !apiRes.token || apiRes.user?.role !== 'admin') {
        const msg = apiRes.message || 'Username Admin atau kata sandi salah.';
        showToast(msg, 'error');
        const reason =
          apiRes.status === 403 ? 'not_admin' : apiRes.status === 404 ? 'not_found' : 'wrong_password';
        return { success: false, reason, message: msg };
      }

      authTokenRef.current = apiRes.token;
      setAuthToken(apiRes.token);
      setIsAdminVerified(true);

      const localExisting = accounts.find(
        (acc) => acc.id === apiRes.user?.id || acc.username.toLowerCase() === cleanUsername
      );
      const mergedAdmin: UserProfile = {
        ...(localExisting || {}),
        ...(apiRes.user as UserProfile),
        password: localExisting?.password || hashPassword(password),
      };

      const adminAccountsRes = await fetchAdminAccountsApi(apiRes.token);
      if (adminAccountsRes.ok && adminAccountsRes.accounts) {
        setAccounts((prev) =>
          adminAccountsRes.accounts!.map((srvAcc) => {
            const existing = prev.find((a) => a.id === srvAcc.id);
            return {
              ...(existing || {}),
              ...srvAcc,
              password: existing?.password || (srvAcc.id === mergedAdmin.id ? mergedAdmin.password : ''),
            };
          })
        );
      } else {
        setAccounts((prev) => {
          const exists = prev.some((a) => a.id === mergedAdmin.id);
          return exists ? prev.map((a) => (a.id === mergedAdmin.id ? mergedAdmin : a)) : [...prev, mergedAdmin];
        });
      }

      setCurrentUser(mergedAdmin);
      setIsLoggedIn(true);
      setActivePage('dashboard');
      logActivity(`Login Administrator (@${mergedAdmin.username})`, 'auth');
      showToast(`Selamat datang, ${mergedAdmin.name}! Masuk sebagai ADMINISTRATOR.`, 'success');
      return { success: true };
    }

    // Offline fallback only when backend is unreachable
    const account = accounts.find((acc) => acc.username.toLowerCase() === cleanUsername);
    if (!account) {
      const msg = 'Username Admin tidak ditemukan.';
      showToast(msg, 'error');
      return { success: false, reason: 'not_found', message: msg };
    }
    if (account.role !== 'admin') {
      const msg = 'Akses ditolak: Akun ini tidak memiliki hak akses Administrator.';
      showToast(msg, 'error');
      return { success: false, reason: 'not_admin', message: msg };
    }
    if (!verifyPassword(password, account.password)) {
      const msg = 'Kata sandi Admin salah.';
      showToast(msg, 'error');
      return { success: false, reason: 'wrong_password', message: msg };
    }

    setIsAdminVerified(true);
    setCurrentUser(account);
    setIsLoggedIn(true);
    setActivePage('dashboard');
    logActivity(`Login Administrator (@${account.username})`, 'auth');
    showToast(`Selamat datang, ${account.name}! Masuk sebagai ADMINISTRATOR.`, 'success');
    return { success: true };
  };

  // Sync authoritative Admin accounts from backend & enforce Admin authorization
  const refreshAdminAccounts = async (): Promise<boolean> => {
    if (currentUser.role !== 'admin' || !isAdminVerified || !authToken) {
      return false;
    }
    const res = await fetchAdminAccountsApi(authToken);
    if (!res.ok) {
      if (!res.offlineFallback && (res.status === 401 || res.status === 403)) {
        setAuthToken(null);
        setIsAdminVerified(false);
        setIsLoggedIn(false);
        localStorage.removeItem('schoolhub_auth_session_v2');
      }
      return false;
    }
    if (res.accounts) {
      setAccounts((prev) =>
        res.accounts!.map((srvAcc) => {
          const existing = prev.find((a) => a.id === srvAcc.id);
          return {
            ...(existing || {}),
            ...srvAcc,
            password: existing?.password || '',
          };
        })
      );
    }
    return true;
  };

  // Auth: Logout
  const logout = () => {
    logoutApi();
    setAuthToken(null);
    setIsAdminVerified(false);
    setIsLoggedIn(false);
    setNotifications([]);
    setSubmissions([]);
    setNotes(initialNotes);
    setSelectedTaskIdForDetail(null);
    localStorage.removeItem('schoolhub_auth_session_v2');
    showToast('Kamu telah berhasil keluar dari akun.', 'info');
  };

  // Update Profile
  const updateCurrentProfile = async (updated: Partial<UserProfile>): Promise<boolean> => {
    const sanitized = { ...updated };
    delete (sanitized as any).role;
    delete (sanitized as any).id;

    if (sanitized.username !== undefined) {
      const nextUsername = sanitized.username.trim().toLowerCase();
      const usernameCheck = validateUsernameForRole(nextUsername, currentUser.role);
      if (!usernameCheck.isValid) {
        showToast(usernameCheck.error || 'Username tidak valid untuk role Anda.', 'error');
        return false;
      }
      const duplicateUsername = accounts.some(
        (a) => a.id !== currentUser.id && a.username.toLowerCase() === usernameCheck.cleanUsername
      );
      if (duplicateUsername) {
        showToast('Username tersebut sudah digunakan oleh akun lain.', 'error');
        return false;
      }
      sanitized.username = usernameCheck.cleanUsername;
    }

    if (sanitized.email !== undefined) {
      const nextEmail = sanitized.email.trim().toLowerCase();
      const isExistingLegacyAdminEmail =
        currentUser.role === 'admin' && nextEmail === currentUser.email.toLowerCase();

      if (!isExistingLegacyAdminEmail) {
        const emailCheck = validateSchoolEmail(nextEmail);
        if (!emailCheck.isValid) {
          showToast(emailCheck.error || `Email wajib berakhiran @${SCHOOL_DOMAIN}.`, 'error');
          return false;
        }
        const duplicateEmail = accounts.some(
          (a) => a.id !== currentUser.id && a.email.toLowerCase() === nextEmail
        );
        if (duplicateEmail) {
          showToast('Email tersebut sudah digunakan oleh akun lain.', 'error');
          return false;
        }
      }
      sanitized.email = nextEmail;
    }

    if (sanitized.school !== undefined) {
      sanitized.school = normalizeLegacySchoolText(sanitized.school.trim()) || SCHOOL_NAME;
    }

    if (authToken) {
      const apiRes = await updateProfileApi(authToken, sanitized);
      if (!apiRes.ok && !apiRes.offlineFallback) {
        showToast(apiRes.message || 'Gagal memperbarui profil di server.', 'error');
        return false;
      }
    }

    const merged = { ...currentUser, ...sanitized };
    setCurrentUser(merged);
    setAccounts((prev) => prev.map((a) => (a.id === merged.id ? merged : a)));

    logActivity('Memperbarui informasi profil pengguna', 'account');
    showToast('Profil Anda berhasil diperbarui!', 'success');
    return true;
  };

  const changePassword = (oldPass: string, newPass: string): boolean => {
    if (authToken) {
      changePasswordApi(authToken, oldPass, newPass);
    }
    const hashedPassword = hashPassword(newPass);
    const updated = { ...currentUser, password: hashedPassword };
    setCurrentUser(updated);
    setAccounts((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));

    logActivity('Mengubah kata sandi akun', 'account');
    showToast('Kata sandi berhasil diperbarui dengan aman!', 'success');
    return true;
  };

  const resetPasswordByEmail = (email: string, newPass: string): boolean => {
    const cleanEmail = email.trim().toLowerCase();
    const accountIndex = accounts.findIndex((a) => a.email.toLowerCase() === cleanEmail);
    if (accountIndex === -1) {
      // Security: do not leak whether account exists to prevent enumeration
      return false;
    }

    const hashedPassword = hashPassword(newPass);
    setAccounts((prev) =>
      prev.map((acc) =>
        acc.email.toLowerCase() === cleanEmail ? { ...acc, password: hashedPassword } : acc
      )
    );

    if (currentUser.email.toLowerCase() === cleanEmail) {
      setCurrentUser((prev) => ({ ...prev, password: hashedPassword }));
    }

    logActivity(`Reset kata sandi via email untuk akun ${cleanEmail}`, 'auth');
    showToast('Kata sandi berhasil diperbarui! Silakan masuk dengan kata sandi baru.', 'success');
    return true;
  };

  // Custom Avatar Upload
  const uploadCustomAvatar = async (file: File): Promise<{ success: boolean; message: string }> => {
    if (!file.type.startsWith('image/')) {
      return { success: false, message: 'Format file tidak didukung. Harap pilih gambar (JPG, PNG, atau WebP).' };
    }

    if (file.size > 2.5 * 1024 * 1024) {
      return { success: false, message: 'Ukuran foto maksimal adalah 2.5 MB.' };
    }

    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => {
        const base64Url = reader.result as string;
        const updated = { ...currentUser, customAvatar: base64Url, avatar: base64Url };
        setCurrentUser(updated);
        setAccounts((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));

        logActivity('Mengunggah foto profil custom baru', 'account');
        showToast('Foto profil baru berhasil diunggah dan disimpan!', 'success');
        resolve({ success: true, message: 'Foto profil berhasil diperbarui.' });
      };
      reader.onerror = () => {
        resolve({ success: false, message: 'Gagal memproses file gambar.' });
      };
      reader.readAsDataURL(file);
    });
  };

  const removeCustomAvatar = () => {
    const defaultAvatars: Record<UserRole, string> = {
      siswa: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80',
      guru: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=300&q=80',
      admin: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=300&q=80',
    };
    const defaultUrl = defaultAvatars[currentUser.role];
    const updated = { ...currentUser, customAvatar: null, avatar: defaultUrl };
    setCurrentUser(updated);
    setAccounts((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));

    logActivity('Menghapus foto profil custom dan kembali ke default', 'account');
    showToast('Foto profil telah dikembalikan ke bawaan.', 'info');
  };

  // ================= BACKEND + REAL-TIME WEBSOCKET SYNC FOR TASKS, NOTIFICATIONS & SUBMISSIONS =================
  const reloadTasksAndNotifications = useCallback(async () => {
    if (!isLoggedIn) return;
    setIsTasksLoading(true);
    setTasksError(null);

    const token = authTokenRef.current;
    const [tasksRes, notifsRes, subsRes, notesRes] = await Promise.all([
      fetchTasksApi(token),
      fetchNotificationsApi(token),
      fetchSubmissionsApi(token),
      fetchNotesApi(token),
    ]);

    if (tasksRes.ok && tasksRes.tasks) {
      setTasks(tasksRes.tasks);
    } else if (!tasksRes.offlineFallback && tasksRes.status === 401) {
      setTasksError('Sesi berakhir. Silakan login kembali untuk menyinkronkan tugas.');
    } else if (!tasksRes.ok) {
      setTasksError(tasksRes.message || 'Gagal memuat tugas terbaru dari server.');
    }

    if (notifsRes.ok && notifsRes.notifications) {
      setNotifications(notifsRes.notifications);
    } else if (notifsRes.offlineFallback && currentUser?.id) {
      try {
        const cachedNotifs = localStorage.getItem(`schoolhub_notifs_cache_v3_${currentUser.id}`);
        if (cachedNotifs) {
          const parsed = JSON.parse(cachedNotifs);
          if (Array.isArray(parsed)) setNotifications(parsed);
        }
      } catch {
        // ignore
      }
    }

    if (subsRes.ok && subsRes.submissions) {
      setSubmissions(subsRes.submissions);
    } else if (subsRes.offlineFallback && currentUser?.id) {
      try {
        const cachedSubs = localStorage.getItem(`schoolhub_submissions_cache_v3_${currentUser.id}`);
        if (cachedSubs) {
          const parsed = JSON.parse(cachedSubs);
          if (Array.isArray(parsed)) setSubmissions(parsed);
        }
      } catch {
        // ignore
      }
    }

    if (notesRes.ok && notesRes.notes) {
      setNotes(notesRes.notes);
    } else if (notesRes.offlineFallback && currentUser?.id) {
      try {
        const cachedNotes = localStorage.getItem(`schoolhub_notes_cache_v3_${currentUser.id}`);
        if (cachedNotes) {
          const parsed = JSON.parse(cachedNotes);
          if (Array.isArray(parsed)) setNotes(parsed);
        }
      } catch {
        // ignore
      }
    }

    setIsTasksLoading(false);
  }, [isLoggedIn, currentUser?.id]);

  // Clear per-user lists on account switch and hydrate + subscribe via WebSocket when logged in
  useEffect(() => {
    if (!isLoggedIn || !currentUser?.id) {
      setNotifications([]);
      setSubmissions([]);
      setNotes(initialNotes);
      return;
    }

    // Load user-scoped cache first only while server fetch is in-flight
    try {
      const cachedNotifs = localStorage.getItem(`schoolhub_notifs_cache_v3_${currentUser.id}`);
      setNotifications(cachedNotifs ? JSON.parse(cachedNotifs) : []);
      const cachedSubs = localStorage.getItem(`schoolhub_submissions_cache_v3_${currentUser.id}`);
      setSubmissions(cachedSubs ? JSON.parse(cachedSubs) : []);
      const cachedNotes = localStorage.getItem(`schoolhub_notes_cache_v3_${currentUser.id}`);
      if (cachedNotes) {
        const parsedNotes = JSON.parse(cachedNotes);
        if (Array.isArray(parsedNotes)) setNotes(parsedNotes);
      }
    } catch {
      setNotifications([]);
      setSubmissions([]);
    }

    reloadTasksAndNotifications();

    let isDisposed = false;
    let ws: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let reconnectAttempt = 0;

    const connectWs = () => {
      if (isDisposed) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const tokenParam = authTokenRef.current ? `?token=${encodeURIComponent(authTokenRef.current)}` : '';
      const wsUrl = `${protocol}//${window.location.host}/ws${tokenParam}`;

      try {
        ws = new WebSocket(wsUrl);
      } catch {
        return;
      }

      ws.onopen = () => {
        reconnectAttempt = 0;
        reloadTasksAndNotifications();
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (!msg || typeof msg.type !== 'string') return;

          switch (msg.type) {
            case 'task:created': {
              if (!msg.task) break;
              if (
                currentUser.role === 'siswa' &&
                msg.task.targetGrade &&
                msg.task.targetGrade !== 'Semua Kelas' &&
                msg.task.targetGrade.toLowerCase() !== (currentUser.grade || '').toLowerCase()
              ) {
                break;
              }
              setTasks((prev) => {
                if (prev.some((t) => t.id === msg.task.id)) return prev;
                return [msg.task, ...prev];
              });
              break;
            }
            case 'task:updated': {
              if (!msg.task) break;
              if (
                currentUser.role === 'siswa' &&
                msg.task.targetGrade &&
                msg.task.targetGrade !== 'Semua Kelas' &&
                msg.task.targetGrade.toLowerCase() !== (currentUser.grade || '').toLowerCase()
              ) {
                setTasks((prev) => prev.filter((t) => t.id !== msg.task.id));
                break;
              }
              setTasks((prev) => {
                const exists = prev.some((t) => t.id === msg.task.id);
                if (!exists) return [msg.task, ...prev];
                return prev.map((t) => (t.id === msg.task.id ? msg.task : t));
              });
              break;
            }
            case 'task:deleted': {
              if (!msg.taskId) break;
              setTasks((prev) => prev.filter((t) => t.id !== msg.taskId));
              setNotifications((prev) => prev.filter((n) => n.relatedId !== msg.taskId));
              setSubmissions((prev) => prev.filter((s) => s.taskId !== msg.taskId));
              break;
            }
            case 'tasks:bulk_deleted': {
              if (!Array.isArray(msg.taskIds)) break;
              const delSet = new Set(msg.taskIds as string[]);
              setTasks((prev) => prev.filter((t) => !delSet.has(t.id)));
              setNotifications((prev) => prev.filter((n) => !n.relatedId || !delSet.has(n.relatedId)));
              setSubmissions((prev) => prev.filter((s) => !delSet.has(s.taskId)));
              break;
            }
            case 'notification:created': {
              if (!msg.notification) break;
              if (msg.notification.recipientId && msg.notification.recipientId !== currentUser.id) break;
              let inserted = false;
              setNotifications((prev) => {
                if (prev.some((n) => n.id === msg.notification.id)) return prev;
                inserted = true;
                return [msg.notification, ...prev];
              });
              if (inserted) {
                const detailLabel = msg.notification.taskTitle
                  ? `${msg.notification.teacherName || 'Guru'}: ${msg.notification.taskTitle} (${msg.notification.subject || 'Tugas'})`
                  : msg.notification.message;
                showToast(detailLabel, 'info', msg.notification.title || 'Tugas Baru!');
              }
              break;
            }
            case 'submission:saved':
            case 'submission:graded': {
              if (!msg.submission) break;
              if (currentUser.role === 'siswa' && msg.submission.studentId !== currentUser.id) break;
              setSubmissions((prev) => {
                const idx = prev.findIndex((s) => s.id === msg.submission.id);
                if (idx >= 0) {
                  return prev.map((s) => (s.id === msg.submission.id ? msg.submission : s));
                }
                return [msg.submission, ...prev];
              });
              break;
            }
            case 'submission:deleted': {
              if (!msg.submissionId) break;
              setSubmissions((prev) => prev.filter((s) => s.id !== msg.submissionId));
              break;
            }
            default:
              break;
          }
        } catch {
          // ignore malformed ws message
        }
      };

      ws.onclose = () => {
        if (isDisposed) return;
        const delay = Math.min(15000, 1500 * Math.pow(2, reconnectAttempt));
        reconnectAttempt += 1;
        reconnectTimer = setTimeout(() => {
          connectWs();
        }, delay);
      };
    };

    connectWs();

    const handleOnline = () => {
      reloadTasksAndNotifications();
      if (!ws || ws.readyState === WebSocket.CLOSED) {
        if (reconnectTimer) clearTimeout(reconnectTimer);
        connectWs();
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        reloadTasksAndNotifications();
      }
    };

    window.addEventListener('online', handleOnline);
    document.addEventListener('visibilitychange', handleVisibility);

    const pollTimer = setInterval(() => {
      if (document.visibilityState === 'visible' && (!ws || ws.readyState !== WebSocket.OPEN)) {
        reloadTasksAndNotifications();
      }
    }, 25000);

    return () => {
      isDisposed = true;
      window.removeEventListener('online', handleOnline);
      document.removeEventListener('visibilitychange', handleVisibility);
      clearInterval(pollTimer);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) {
        ws.close();
      }
    };
  }, [isLoggedIn, currentUser?.id, currentUser?.role, authToken, reloadTasksAndNotifications]);

  // ================= TASKS WITH RBAC & DATABASE PERSISTENCE =================
  const addTask = async (
    taskData: Omit<Task, 'id' | 'createdAt' | 'createdBy' | 'creatorName' | 'creatorRole'> & {
      clientRequestId?: string;
    }
  ): Promise<TaskSaveResult> => {
    if (currentUser.role === 'siswa') {
      const msg = 'Akses ditolak: Siswa tidak diizinkan membuat tugas baru.';
      showToast(msg, 'error');
      return { success: false, message: msg };
    }

    const res = await createTaskApi(authTokenRef.current, taskData);
    if (!res.ok || !res.task) {
      const errMsg =
        res.status === 401
          ? 'Sesi login Anda tidak valid atau telah berakhir. Silakan logout lalu login kembali dengan akun Guru Anda.'
          : res.message || 'Gagal menyimpan tugas ke database. Pastikan server aktif dan coba lagi.';
      console.error('[SchoolHub] addTask failed:', { status: res.status, message: errMsg });
      showToast(errMsg, 'error');
      return { success: false, message: errMsg };
    }

    const savedTask = res.task;
    setTasks((prev) => {
      if (prev.some((t) => t.id === savedTask.id)) return prev;
      return [savedTask, ...prev];
    });
    logActivity(`Membuat tugas baru "${savedTask.title}" (${savedTask.subject})`, 'task');
    showToast(
      res.notifiedStudentsCount && res.notifiedStudentsCount > 0
        ? `Tugas berhasil ditambahkan dan dikirim ke ${res.notifiedStudentsCount} Siswa!`
        : 'Tugas berhasil ditambahkan!',
      'success'
    );
    return { success: true, message: 'Tugas berhasil ditambahkan' };
  };

  const updateTask = async (id: string, updatedFields: Partial<Task>): Promise<TaskSaveResult> => {
    if (currentUser.role === 'siswa') {
      const msg = 'Akses ditolak: Siswa tidak diizinkan mengubah data tugas.';
      showToast(msg, 'error');
      return { success: false, message: msg };
    }

    const res = await updateTaskApi(authTokenRef.current, id, updatedFields);
    if (!res.ok || !res.task) {
      const errMsg =
        res.status === 401
          ? 'Sesi login Anda tidak valid atau telah berakhir. Silakan logout lalu login kembali.'
          : res.message || 'Gagal memperbarui tugas di server.';
      console.error('[SchoolHub] updateTask failed:', { status: res.status, message: errMsg });
      showToast(errMsg, 'error');
      return { success: false, message: errMsg };
    }

    const updatedTask = res.task;
    setTasks((prev) => prev.map((task) => (task.id === id ? updatedTask : task)));
    logActivity(`Memperbarui tugas "${updatedTask.title}"`, 'task');
    showToast('Perubahan tugas berhasil disimpan!', 'success');
    return { success: true, message: 'Perubahan tugas berhasil disimpan!' };
  };

  const deleteTask = async (id: string): Promise<boolean> => {
    if (currentUser.role === 'siswa') {
      showToast('Akses ditolak: Siswa tidak diizinkan menghapus tugas.', 'error');
      return false;
    }

    const taskToDelete = tasks.find((t) => t.id === id);
    const res = await deleteTaskApi(authTokenRef.current, id);
    if (!res.ok) {
      showToast(res.message || 'Gagal menghapus tugas dari server.', 'error');
      return false;
    }

    setTasks((prev) => prev.filter((t) => t.id !== id));
    setNotifications((prev) => prev.filter((n) => n.relatedId !== id));
    setSubmissions((prev) => prev.filter((s) => s.taskId !== id));
    logActivity(`Menghapus tugas "${taskToDelete?.title || id}"`, 'task');
    showToast(`Tugas "${taskToDelete?.title || ''}" telah dihapus.`, 'info');
    return true;
  };

  const deleteMultipleTasks = async (ids: string[]): Promise<boolean> => {
    if (currentUser.role === 'siswa') {
      showToast('Akses ditolak: Siswa tidak diizinkan menghapus tugas.', 'error');
      return false;
    }
    if (!ids || ids.length === 0) return false;

    const res = await bulkDeleteTasksApi(authTokenRef.current, ids);
    if (!res.ok) {
      showToast(res.message || 'Gagal menghapus tugas secara massal.', 'error');
      return false;
    }

    const deletedIds = res.deletedIds || ids;
    const validIds = new Set(deletedIds);
    setTasks((prev) => prev.filter((t) => !validIds.has(t.id)));
    setNotifications((prev) => prev.filter((n) => !n.relatedId || !validIds.has(n.relatedId)));
    setSubmissions((prev) => prev.filter((s) => !validIds.has(s.taskId)));
    logActivity(`Menghapus massal ${deletedIds.length} tugas/PR`, 'task');
    showToast(`Berhasil menghapus ${deletedIds.length} tugas.`, 'success');
    return true;
  };

  const toggleTaskStatus = async (id: string): Promise<void> => {
    const res = await toggleTaskCompleteApi(authTokenRef.current, id);
    if (!res.ok || !res.task) {
      showToast(res.message || 'Gagal memperbarui status tugas.', 'error');
      return;
    }

    const updatedTask = res.task;
    const isNowCompleted =
      currentUser.role === 'siswa'
        ? Boolean(updatedTask.completedByStudentIds?.includes(currentUser.id))
        : updatedTask.status === 'completed';

    setTasks((prev) => prev.map((t) => (t.id === id ? updatedTask : t)));

    if (isNowCompleted) {
      try {
        confetti({
          particleCount: 50,
          spread: 60,
          origin: { y: 0.8 },
          colors: ['#970747', '#B5175C', '#F7E5ED', '#39845A'],
        });
      } catch {
        // ignore
      }
      showToast(`Hebat! Tugas "${updatedTask.title}" telah diselesaikan! 🎉`, 'success');
      logActivity(`Menyelesaikan tugas "${updatedTask.title}"`, 'task');

      if (currentUser.role === 'siswa') {
        const updatedSiswa = {
          ...currentUser,
          completedTasksCount: (currentUser.completedTasksCount || 0) + 1,
        };
        setCurrentUser(updatedSiswa);
        setAccounts((accs) => accs.map((a) => (a.id === updatedSiswa.id ? updatedSiswa : a)));
      }
    } else {
      showToast('Status tugas diubah menjadi belum selesai.', 'info');
      logActivity(`Mengubah status tugas "${updatedTask.title}" menjadi belum selesai`, 'task');
    }
  };

  // ================= NOTE CATEGORIES CRUD =================
  const addCategory = (catData: Omit<NoteCategory, 'id' | 'createdAt'>) => {
    const newCat: NoteCategory = {
      ...catData,
      id: `cat_${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    setCategories((prev) => [...prev, newCat]);
    logActivity(`Menambahkan kategori catatan baru "${newCat.name}"`, 'category');
    showToast(`Kategori "${newCat.name}" berhasil ditambahkan!`, 'success');
  };

  const updateCategory = (id: string, name: string, colorTag: string, description?: string) => {
    setCategories((prev) =>
      prev.map((c) => (c.id === id ? { ...c, name, colorTag, description } : c))
    );

    // CRITICAL REQUIREMENT: Renaming category MUST automatically update notes using that category!
    setNotes((prevNotes) =>
      prevNotes.map((n) =>
        n.categoryId === id ? { ...n, categoryName: name, colorTag } : n
      )
    );

    logActivity(`Memperbarui kategori catatan "${name}"`, 'category');
    showToast(`Kategori "${name}" dan seluruh catatan terkait berhasil diperbarui!`, 'success');
  };

  const deleteCategory = (id: string) => {
    const target = categories.find((c) => c.id === id);
    setCategories((prev) => prev.filter((c) => c.id !== id));

    // Fallback notes to general category
    setNotes((prevNotes) =>
      prevNotes.map((n) =>
        n.categoryId === id
          ? { ...n, categoryId: 'cat_general', categoryName: 'Umum' }
          : n
      )
    );

    logActivity(`Menghapus kategori catatan "${target?.name || id}"`, 'category');
    showToast(`Kategori "${target?.name || ''}" telah dihapus.`, 'info');
  };

  // ================= NOTES CRUD =================
  const addNote = async (
    noteData: Omit<Note, 'id' | 'createdAt' | 'updatedAt' | 'authorId' | 'authorName' | 'authorRole'>
  ): Promise<boolean> => {
    const apiRes = await createNoteApi(authTokenRef.current, noteData);
    if (!apiRes.offlineFallback) {
      if (!apiRes.ok || !apiRes.note) {
        showToast(apiRes.message || 'Gagal menyimpan catatan ke database.', 'error');
        return false;
      }
      const createdNote = apiRes.note;
      setNotes((prev) => [createdNote, ...prev.filter((n) => n.id !== createdNote.id)]);
      logActivity(`Menulis catatan belajar baru "${createdNote.title}"`, 'note');
      showToast(`Catatan "${createdNote.title}" berhasil disimpan!`, 'success');
      return true;
    }

    const newNote: Note = {
      ...noteData,
      id: `not_${Date.now()}`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      authorId: currentUser.id,
      authorName: currentUser.name,
      authorRole: currentUser.role,
    };
    setNotes((prev) => [newNote, ...prev]);
    logActivity(`Menulis catatan belajar baru "${newNote.title}"`, 'note');
    showToast(`Catatan "${newNote.title}" berhasil disimpan!`, 'success');
    return true;
  };

  const updateNote = async (id: string, updatedFields: Partial<Note>): Promise<boolean> => {
    const target = notes.find((n) => n.id === id);
    if (!target) return false;
    if (currentUser.role !== 'admin' && target.authorId !== currentUser.id) {
      showToast('Akses ditolak: Anda hanya dapat mengubah catatan yang Anda buat sendiri.', 'error');
      return false;
    }

    const apiRes = await updateNoteApi(authTokenRef.current, id, updatedFields);
    if (!apiRes.offlineFallback) {
      if (!apiRes.ok || !apiRes.note) {
        showToast(apiRes.message || 'Gagal memperbarui catatan di database.', 'error');
        return false;
      }
      const updatedNote = apiRes.note;
      setNotes((prev) => prev.map((n) => (n.id === id ? updatedNote : n)));
      logActivity(`Memperbarui catatan "${updatedNote.title}"`, 'note');
      showToast('Catatan berhasil diperbarui!', 'success');
      return true;
    }

    setNotes((prev) =>
      prev.map((note) =>
        note.id === id
          ? { ...note, ...updatedFields, updatedAt: new Date().toISOString() }
          : note
      )
    );
    logActivity(`Memperbarui catatan "${updatedFields.title || id}"`, 'note');
    showToast('Catatan berhasil diperbarui!', 'success');
    return true;
  };

  const deleteNote = async (id: string): Promise<boolean> => {
    const target = notes.find((n) => n.id === id);
    if (!target) return false;
    if (currentUser.role !== 'admin' && target.authorId !== currentUser.id) {
      showToast('Akses ditolak: Anda hanya dapat menghapus catatan yang Anda buat sendiri.', 'error');
      return false;
    }

    const apiRes = await deleteNoteApi(authTokenRef.current, id);
    if (!apiRes.offlineFallback) {
      if (!apiRes.ok) {
        showToast(apiRes.message || 'Gagal menghapus catatan dari database.', 'error');
        return false;
      }
    }

    setNotes((prev) => prev.filter((n) => n.id !== id));
    logActivity(`Menghapus catatan "${target?.title || id}"`, 'note');
    showToast('Catatan telah dihapus.', 'info');
    return true;
  };

  const deleteMultipleNotes = async (ids: string[]): Promise<boolean> => {
    if (!ids || ids.length === 0) return false;
    const idSet = new Set(ids);
    const deletable = notes.filter((n) => {
      if (!idSet.has(n.id)) return false;
      if (currentUser.role === 'admin') return true;
      return n.authorId === currentUser.id;
    });

    if (deletable.length === 0) {
      showToast('Akses ditolak: Anda hanya dapat menghapus catatan milik Anda sendiri.', 'error');
      return false;
    }

    const targetIds = deletable.map((n) => n.id);
    const apiRes = await bulkDeleteNotesApi(authTokenRef.current, targetIds);

    if (!apiRes.offlineFallback) {
      if (!apiRes.ok || !apiRes.deletedIds || apiRes.deletedIds.length === 0) {
        showToast(apiRes.message || 'Gagal menghapus catatan terpilih dari database.', 'error');
        return false;
      }
      const deletedIdsSet = new Set(apiRes.deletedIds);
      setNotes((prev) => prev.filter((n) => !deletedIdsSet.has(n.id)));
      logActivity(`Menghapus massal ${apiRes.deletedIds.length} catatan belajar`, 'note');
      showToast(
        apiRes.message || `Berhasil menghapus ${apiRes.deletedIds.length} catatan belajar.`,
        'success'
      );
      return true;
    }

    const deletableIds = new Set(targetIds);
    setNotes((prev) => prev.filter((n) => !deletableIds.has(n.id)));
    logActivity(`Menghapus massal ${deletable.length} catatan belajar`, 'note');
    showToast(`Berhasil menghapus ${deletable.length} catatan.`, 'success');
    return true;
  };

  const togglePinNote = async (id: string): Promise<void> => {
    const target = notes.find((n) => n.id === id);
    if (!target) return;
    const nextPin = !target.isPinned;

    if (currentUser.role === 'admin' || target.authorId === currentUser.id) {
      const apiRes = await updateNoteApi(authTokenRef.current, id, { isPinned: nextPin });
      if (!apiRes.offlineFallback) {
        if (!apiRes.ok || !apiRes.note) {
          showToast(apiRes.message || 'Gagal mengubah status sematkan catatan.', 'error');
          return;
        }
        setNotes((prev) => prev.map((n) => (n.id === id ? apiRes.note! : n)));
        showToast(nextPin ? 'Catatan disematkan ke atas 📌' : 'Sematkan catatan dilepas', 'info');
        return;
      }
    }

    setNotes((prev) =>
      prev.map((note) => (note.id === id ? { ...note, isPinned: nextPin } : note))
    );
    showToast(nextPin ? 'Catatan disematkan ke atas 📌' : 'Sematkan catatan dilepas', 'info');
  };

  // ================= SUBJECTS CRUD (ADMIN) =================
  const addSubject = (name: string) => {
    if (subjects.includes(name)) {
      showToast('Mata pelajaran ini sudah ada dalam daftar.', 'warning');
      return;
    }
    setSubjects((prev) => [...prev, name]);
    logActivity(`Menambahkan mata pelajaran baru "${name}"`, 'schedule');
    showToast(`Mata pelajaran "${name}" berhasil ditambahkan!`, 'success');
  };

  const updateSubject = (oldName: string, newName: string) => {
    setSubjects((prev) => prev.map((s) => (s === oldName ? newName : s)));
    // Also update tasks & schedules using this subject
    setTasks((prev) => prev.map((t) => (t.subject === oldName ? { ...t, subject: newName } : t)));
    setSchedules((prev) => prev.map((sch) => (sch.subject === oldName ? { ...sch, subject: newName } : sch)));
    setNotes((prev) => prev.map((n) => (n.subject === oldName ? { ...n, subject: newName } : n)));
    showToast(`Mata pelajaran "${oldName}" diperbarui menjadi "${newName}".`, 'success');
  };

  const deleteSubject = (name: string) => {
    setSubjects((prev) => prev.filter((s) => s !== name));
    showToast(`Mata pelajaran "${name}" dihapus.`, 'info');
  };

  // ================= ACCOUNTS CRUD (ADMIN) =================
  const addUserAccount = async (
    userData: Partial<UserProfile> & { name: string; username: string; email: string; password?: string; role: UserRole }
  ): Promise<boolean> => {
    return createAdminManagedAccount({
      ...userData,
      password: userData.password || 'SchoolHub46!',
    });
  };

  const updateUserAccount = (id: string, updated: Partial<UserProfile>) => {
    setAccounts((prev) =>
      prev.map((a) => (a.id === id ? { ...a, ...updated } : a))
    );
    if (currentUser.id === id) {
      setCurrentUser((prev) => ({ ...prev, ...updated }));
    }
    logActivity(`Memperbarui data akun pengguna ID: ${id}`, 'account');
    showToast('Data akun berhasil diperbarui!', 'success');
  };

  const deleteUserAccount = async (id: string): Promise<boolean> => {
    if (currentUser.role !== 'admin') {
      showToast('Akses ditolak: Hanya Administrator yang berhak menghapus akun.', 'error');
      return false;
    }
    if (currentUser.id === id) {
      showToast('Anda tidak dapat menghapus akun yang sedang aktif digunakan.', 'error');
      return false;
    }
    if (id === 'usr_admin_001' || id === 'adm_schoolhub_01') {
      showToast('Akun Administrator utama dilindungi dan tidak boleh dihapus.', 'error');
      return false;
    }
    const target = accounts.find((a) => a.id === id);
    const res = await adminDeleteAccountApi(authTokenRef.current, id);
    if (!res.ok) {
      showToast(res.message || 'Gagal menghapus akun pengguna di database.', 'error');
      return false;
    }

    setAccounts((prev) => prev.filter((a) => a.id !== id));
    logActivity(`Menghapus akun ${target?.role.toUpperCase() || 'PENGGUNA'}: ${target?.name || id}`, 'account');
    showToast(`Akun "${target?.name || id}" berhasil dihapus.`, 'success');
    return true;
  };

  const deleteMultipleUserAccounts = async (
    ids: string[]
  ): Promise<{ success: boolean; count: number }> => {
    if (currentUser.role !== 'admin') {
      showToast('Akses ditolak: Hanya Administrator yang berhak menghapus akun.', 'error');
      return { success: false, count: 0 };
    }
    if (!ids || ids.length === 0) return { success: false, count: 0 };

    const idSet = new Set(ids);
    const toDelete = accounts.filter(
      (a) =>
        idSet.has(a.id) &&
        a.id !== currentUser.id &&
        a.id !== 'adm_schoolhub_01' &&
        a.id !== 'usr_admin_001'
    );

    if (toDelete.length === 0) {
      showToast('Tidak ada akun valid yang dapat dihapus. Akun admin utama dilindungi dari penghapusan.', 'warning');
      return { success: false, count: 0 };
    }

    const toDeleteIds = toDelete.map((a) => a.id);
    const apiRes = await adminBulkDeleteAccountsApi(authTokenRef.current, toDeleteIds);
    if (!apiRes.ok) {
      showToast(apiRes.message || 'Gagal menghapus akun terpilih di database.', 'error');
      return { success: false, count: 0 };
    }

    const confirmedIds = apiRes.deletedIds && apiRes.deletedIds.length > 0 ? apiRes.deletedIds : toDeleteIds;
    const toDeleteSet = new Set(confirmedIds);
    setAccounts((prev) => prev.filter((a) => !toDeleteSet.has(a.id)));
    logActivity(`Menghapus massal ${confirmedIds.length} akun pengguna`, 'account');
    showToast(`Berhasil menghapus ${confirmedIds.length} akun pengguna.`, 'success');
    return { success: true, count: confirmedIds.length };
  };

  // ================= SCHEDULES CRUD (Senin–Jumat strictly enforced) =================
  const addSchedule = async (newScheduleData: Omit<ScheduleItem, 'id'>): Promise<boolean> => {
    if (currentUser.role === 'siswa') {
      showToast('Akses ditolak: Siswa tidak diizinkan menambahkan jadwal pelajaran.', 'error');
      return false;
    }

    if (!isValidWeekday(newScheduleData.day)) {
      showToast('Jadwal baru hanya diperbolehkan untuk hari Senin sampai Jumat. Sabtu dan Minggu tidak diizinkan.', 'error');
      return false;
    }

    if (newScheduleData.startTime >= newScheduleData.endTime) {
      showToast('Jam mulai harus lebih awal daripada jam selesai.', 'error');
      return false;
    }

    const payloadWithMeta: Omit<ScheduleItem, 'id'> = {
      ...newScheduleData,
      teacher: currentUser.role === 'guru' ? (newScheduleData.teacher.trim() || currentUser.name) : newScheduleData.teacher.trim(),
      createdBy: currentUser.id,
    };

    if (!canUserManageSchedule(currentUser, payloadWithMeta)) {
      showToast('Anda hanya dapat menambahkan jadwal mengajar sesuai mata pelajaran atau nama Anda.', 'error');
      return false;
    }

    if (authToken) {
      const apiRes = await createScheduleApi(authToken, payloadWithMeta);
      if (!apiRes.ok && !apiRes.offlineFallback) {
        showToast(apiRes.message || 'Gagal menambahkan jadwal di server.', 'error');
        return false;
      }
      if (apiRes.schedule) {
        setSchedules((prev) => [...prev, apiRes.schedule!]);
        logActivity(`Menambahkan jadwal pelajaran "${apiRes.schedule.subject}" (${apiRes.schedule.day})`, 'schedule');
        showToast(`Jadwal "${apiRes.schedule.subject}" berhasil ditambahkan!`, 'success');
        return true;
      }
    }

    const newSchedule: ScheduleItem = {
      ...payloadWithMeta,
      id: `sch_${Date.now()}`,
    };
    setSchedules((prev) => [...prev, newSchedule]);
    logActivity(`Menambahkan jadwal pelajaran "${newSchedule.subject}" (${newSchedule.day})`, 'schedule');
    showToast(`Jadwal "${newSchedule.subject}" berhasil ditambahkan!`, 'success');
    return true;
  };

  const updateSchedule = async (id: string, updatedFields: Partial<ScheduleItem>): Promise<boolean> => {
    if (currentUser.role === 'siswa') {
      showToast('Akses ditolak: Siswa tidak diizinkan mengubah jadwal pelajaran.', 'error');
      return false;
    }

    const existing = schedules.find((s) => s.id === id);
    if (!existing) {
      showToast('Jadwal tidak ditemukan.', 'error');
      return false;
    }

    if (!canUserManageSchedule(currentUser, existing)) {
      showToast('Akses ditolak: Anda hanya dapat mengelola jadwal mengajar sesuai kewenangan Anda.', 'error');
      return false;
    }

    const nextDay = updatedFields.day !== undefined ? updatedFields.day : existing.day;
    if (!isValidWeekday(nextDay)) {
      showToast('Jadwal hanya diperbolehkan untuk hari Senin sampai Jumat. Harap sesuaikan hari ke Senin–Jumat.', 'error');
      return false;
    }

    const nextStart = updatedFields.startTime ?? existing.startTime;
    const nextEnd = updatedFields.endTime ?? existing.endTime;
    if (nextStart >= nextEnd) {
      showToast('Jam mulai harus lebih awal daripada jam selesai.', 'error');
      return false;
    }

    if (authToken) {
      const apiRes = await updateScheduleApi(authToken, id, { ...updatedFields, day: nextDay });
      if (!apiRes.ok && !apiRes.offlineFallback) {
        showToast(apiRes.message || 'Gagal memperbarui jadwal di server.', 'error');
        return false;
      }
    }

    setSchedules((prev) =>
      prev.map((sch) => (sch.id === id ? { ...sch, ...updatedFields, day: nextDay } : sch))
    );
    logActivity(`Memperbarui jadwal pelajaran "${updatedFields.subject || existing.subject}" (${nextDay})`, 'schedule');
    showToast('Jadwal pelajaran berhasil diperbarui!', 'success');
    return true;
  };

  const deleteSchedule = async (id: string): Promise<boolean> => {
    if (currentUser.role === 'siswa') {
      showToast('Akses ditolak: Siswa tidak diizinkan menghapus jadwal pelajaran.', 'error');
      return false;
    }

    const existing = schedules.find((s) => s.id === id);
    if (!existing) {
      showToast('Jadwal tidak ditemukan.', 'error');
      return false;
    }

    if (!canUserManageSchedule(currentUser, existing)) {
      showToast('Akses ditolak: Anda hanya dapat menghapus jadwal mengajar sesuai kewenangan Anda.', 'error');
      return false;
    }

    if (authToken) {
      const apiRes = await deleteScheduleApi(authToken, id);
      if (!apiRes.ok && !apiRes.offlineFallback) {
        showToast(apiRes.message || 'Gagal menghapus jadwal di server.', 'error');
        return false;
      }
    }

    setSchedules((prev) => prev.filter((sch) => sch.id !== id));
    logActivity(`Menghapus jadwal "${existing.subject}" (${existing.day})`, 'schedule');
    showToast('Jadwal pelajaran telah dihapus.', 'info');
    return true;
  };

  const deleteMultipleSchedules = async (ids: string[]): Promise<boolean> => {
    if (currentUser.role === 'siswa') {
      showToast('Akses ditolak: Siswa tidak diizinkan menghapus jadwal pelajaran.', 'error');
      return false;
    }
    if (!ids || ids.length === 0) return false;

    const idSet = new Set(ids);
    const authorized = schedules.filter(
      (sch) => idSet.has(sch.id) && canUserManageSchedule(currentUser, sch)
    );

    if (authorized.length === 0) {
      showToast('Akses ditolak: Tidak ada jadwal yang sesuai dengan kewenangan Anda.', 'error');
      return false;
    }

    const authorizedIds = authorized.map((sch) => sch.id);
    if (authTokenRef.current) {
      const apiRes = await bulkDeleteSchedulesApi(authTokenRef.current, authorizedIds);
      if (!apiRes.ok && !apiRes.offlineFallback) {
        showToast(apiRes.message || 'Gagal menghapus jadwal pelajaran di server.', 'error');
        return false;
      }
      const deletedSet = new Set(
        apiRes.deletedIds && apiRes.deletedIds.length > 0 ? apiRes.deletedIds : authorizedIds
      );
      setSchedules((prev) => prev.filter((sch) => !deletedSet.has(sch.id)));
      logActivity(`Menghapus massal ${deletedSet.size} jadwal pelajaran`, 'schedule');
      showToast(`Berhasil menghapus ${deletedSet.size} jadwal pelajaran.`, 'success');
      return true;
    }

    const deletedSet = new Set(authorizedIds);
    setSchedules((prev) => prev.filter((sch) => !deletedSet.has(sch.id)));
    logActivity(`Menghapus massal ${deletedSet.size} jadwal pelajaran`, 'schedule');
    showToast(`Berhasil menghapus ${deletedSet.size} jadwal pelajaran.`, 'success');
    return true;
  };

  // ================= NOTIFICATIONS (Persisted Per User) =================
  const markNotificationAsRead = (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
    );
    markNotificationReadApi(authTokenRef.current, id);
  };

  const markAllNotificationsAsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    markAllNotificationsReadApi(authTokenRef.current);
    showToast('Semua notifikasi telah ditandai sudah dibaca.', 'info');
  };

  const clearAllNotifications = () => {
    setNotifications([]);
    clearNotificationsApi(authTokenRef.current);
    showToast('Semua notifikasi telah dibersihkan.', 'info');
  };

  // ================= POMODORO =================
  const recordPomodoroSession = () => {
    const addedHours = Math.round((25 / 60) * 10) / 10;
    const updatedSiswa = {
      ...currentUser,
      totalStudyHours: Math.round(((currentUser.totalStudyHours || 0) + addedHours) * 10) / 10,
      pomodoroSessionsCount: (currentUser.pomodoroSessionsCount || 0) + 1,
    };
    setCurrentUser(updatedSiswa);
    setAccounts((prev) =>
      prev.map((a) => (a.id === updatedSiswa.id ? updatedSiswa : a))
    );
    logActivity('Menyelesaikan 1 sesi fokus Pomodoro (25 Menit)', 'pomodoro');
  };

  // ================= TASK SUBMISSIONS (Upload & Penilaian, Backend Isolated) =================
  const submitTaskWork = async (
    taskId: string,
    fileData: { name: string; size: number; type: string; dataBase64?: string },
    notes?: string
  ): Promise<{ success: boolean; message: string }> => {
    if (currentUser.role !== 'siswa') {
      return { success: false, message: 'Hanya akun Siswa yang dapat mengumpulkan tugas.' };
    }

    const res = await submitTaskWorkApi(authTokenRef.current, taskId, fileData, notes);
    if (!res.ok || !res.submission) {
      const msg = res.message || 'Gagal mengumpulkan tugas ke server.';
      showToast(msg, 'error');
      return { success: false, message: msg };
    }

    const savedSubmission = res.submission;
    setSubmissions((prev) => {
      const idx = prev.findIndex((s) => s.id === savedSubmission.id);
      if (idx >= 0) {
        return prev.map((s) => (s.id === savedSubmission.id ? savedSubmission : s));
      }
      return [savedSubmission, ...prev];
    });

    if (res.task) {
      setTasks((prev) => prev.map((t) => (t.id === res.task!.id ? res.task! : t)));
    }

    const isLate = savedSubmission.status === 'late';
    showToast(
      isLate
        ? 'Tugas berhasil dikumpulkan (Terlambat melewati batas waktu).'
        : 'Tugas berhasil dikumpulkan tepat waktu!',
      isLate ? 'warning' : 'success'
    );
    logActivity(`Mengumpulkan tugas "${savedSubmission.taskTitle}" (${fileData.name})`, 'task');
    return {
      success: true,
      message: isLate ? 'Tugas terkumpul (Terlambat)' : 'Tugas berhasil dikumpulkan tepat waktu',
    };
  };

  const gradeTaskSubmission = async (
    submissionId: string,
    grade: number,
    feedback?: string
  ): Promise<boolean> => {
    if (currentUser.role === 'siswa') {
      showToast('Siswa tidak memiliki izin menilai tugas.', 'error');
      return false;
    }

    if (grade < 0 || grade > 100 || isNaN(grade)) {
      showToast('Nilai harus berupa angka antara 0 hingga 100.', 'error');
      return false;
    }

    const res = await gradeSubmissionApi(authTokenRef.current, submissionId, grade, feedback);
    if (!res.ok || !res.submission) {
      showToast(res.message || 'Gagal menyimpan nilai pengumpulan ke server.', 'error');
      return false;
    }

    const sub = res.submission;
    setSubmissions((prev) => prev.map((s) => (s.id === submissionId ? sub : s)));

    const task = tasks.find((t) => t.id === sub.taskId);
    const subjectName = task ? task.subject : 'Pemrograman Web';

    // Sync to grades list so it reflects in Rekap Nilai
    setGrades((prev) => {
      const existingGradeIndex = prev.findIndex(
        (g) =>
          g.studentId === sub.studentId &&
          g.subject.toLowerCase() === subjectName.toLowerCase() &&
          g.assessmentType === 'tugas'
      );

      const updatedGradeObj: StudentGrade = {
        id: existingGradeIndex >= 0 ? prev[existingGradeIndex].id : `grd_${Date.now()}`,
        studentId: sub.studentId,
        studentName: sub.studentName,
        studentGrade: sub.studentGrade,
        subject: subjectName,
        teacherId: currentUser.id,
        teacherName: currentUser.name,
        period: 'Semester Ganjil 2026/2027',
        assessmentType: 'tugas',
        score: sub.grade ?? grade,
        weight: 30,
        feedback: feedback?.trim() || 'Penilaian tugas dari guru pengampu',
        updatedAt: new Date().toISOString(),
        updatedBy: currentUser.name,
      };

      if (existingGradeIndex >= 0) {
        return prev.map((g, idx) => (idx === existingGradeIndex ? updatedGradeObj : g));
      }
      return [updatedGradeObj, ...prev];
    });

    logActivity(`Menilai tugas siswa ${sub.studentName} dengan nilai ${sub.grade ?? grade}`, 'task');
    showToast(`Nilai ${sub.grade ?? grade} berhasil disimpan untuk ${sub.studentName}!`, 'success');
    return true;
  };

  const deleteTaskSubmission = async (submissionId: string): Promise<boolean> => {
    const res = await deleteSubmissionApi(authTokenRef.current, submissionId);
    if (!res.ok) {
      showToast(res.message || 'Gagal menghapus pengumpulan tugas.', 'error');
      return false;
    }
    setSubmissions((prev) => prev.filter((s) => s.id !== submissionId));
    showToast('Pengumpulan tugas telah dihapus.', 'info');
    return true;
  };

  const fetchSubmissionFileBlob = useCallback(
    async (submissionId: string, download = false) => {
      return fetchSubmissionFileBlobApi(authTokenRef.current, submissionId, download);
    },
    []
  );

  // ================= REKAP NILAI =================
  const addStudentGrade = (
    gradeData: Omit<StudentGrade, 'id' | 'updatedAt' | 'updatedBy'>
  ): boolean => {
    if (currentUser.role === 'siswa') {
      showToast('Siswa tidak memiliki izin menambahkan rekap nilai.', 'error');
      return false;
    }

    if (gradeData.score < 0 || gradeData.score > 100) {
      showToast('Nilai harus berada dalam rentang 0 sampai 100.', 'error');
      return false;
    }

    const newGrade: StudentGrade = {
      ...gradeData,
      id: `grd_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
      updatedAt: new Date().toISOString(),
      updatedBy: currentUser.name,
    };

    setGrades((prev) => [newGrade, ...prev]);
    logActivity(`Menambahkan nilai ${newGrade.assessmentType} untuk ${newGrade.studentName} (${newGrade.score})`, 'account');
    showToast(`Nilai ${newGrade.studentName} berhasil ditambahkan!`, 'success');
    return true;
  };

  const updateStudentGrade = (id: string, updated: Partial<StudentGrade>): boolean => {
    if (currentUser.role === 'siswa') {
      showToast('Siswa tidak memiliki izin mengubah rekap nilai.', 'error');
      return false;
    }

    if (updated.score !== undefined && (updated.score < 0 || updated.score > 100)) {
      showToast('Nilai harus berada dalam rentang 0 sampai 100.', 'error');
      return false;
    }

    setGrades((prev) =>
      prev.map((g) =>
        g.id === id
          ? {
              ...g,
              ...updated,
              updatedAt: new Date().toISOString(),
              updatedBy: currentUser.name,
            }
          : g
      )
    );
    showToast('Nilai siswa berhasil diperbarui!', 'success');
    return true;
  };

  const deleteStudentGrade = (id: string): boolean => {
    if (currentUser.role === 'siswa') {
      showToast('Siswa tidak memiliki izin menghapus nilai.', 'error');
      return false;
    }
    setGrades((prev) => prev.filter((g) => g.id !== id));
    showToast('Data nilai berhasil dihapus.', 'info');
    return true;
  };

  const deleteMultipleGrades = (ids: string[]): boolean => {
    if (currentUser.role === 'siswa') {
      showToast('Siswa tidak memiliki izin menghapus data nilai.', 'error');
      return false;
    }
    if (!ids || ids.length === 0) return false;
    const idSet = new Set(ids);
    const authorized = grades.filter((g) => {
      if (!idSet.has(g.id)) return false;
      if (currentUser.role === 'admin') return true;
      if (!currentUser.subjectTaught) return g.teacherId === currentUser.id;
      return g.subject.toLowerCase() === currentUser.subjectTaught.toLowerCase();
    });

    if (authorized.length === 0) {
      showToast('Akses ditolak: Anda hanya dapat menghapus data nilai sesuai mata pelajaran Anda.', 'error');
      return false;
    }

    const authorizedIds = new Set(authorized.map((g) => g.id));
    setGrades((prev) => prev.filter((g) => !authorizedIds.has(g.id)));
    logActivity(`Menghapus ${authorized.length} data rekap nilai`, 'account');
    showToast(`Berhasil menghapus ${authorized.length} rekaman nilai.`, 'success');
    return true;
  };

  // ================= REALTIME COMPUTED STATS =================
  const totalSiswaCount = accounts.filter((a) => a.role === 'siswa').length;
  const totalGuruCount = accounts.filter((a) => a.role === 'guru').length;
  const totalTasksCount = tasks.length;
  const totalCompletedTasksCount = tasks.filter((t) => t.status === 'completed').length;
  const totalPendingTasksCount = tasks.filter((t) => t.status === 'pending').length;
  const totalNotesCount = notes.length;

  // Student specific counts
  const studentCompletedTasksCount = tasks.filter((t) =>
    (t.completedByStudentIds && t.completedByStudentIds.includes(currentUser.id)) ||
    t.status === 'completed'
  ).length;
  const studentPendingTasksCount = Math.max(0, tasks.length - studentCompletedTasksCount);

  // Today's schedule (Senin–Jumat only; empty on Sabtu & Minggu)
  const getIndonesianDayName = (): string => {
    const dayIndex = new Date().getDay();
    const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
    return days[dayIndex];
  };

  const currentDay = getIndonesianDayName();
  const studentGrade = currentUser.grade || 'XII RPL 1';
  const todaySchedules = isValidWeekday(currentDay)
    ? schedules
        .filter((s) => {
          if (s.day !== currentDay) return false;
          if (currentUser.role === 'siswa') {
            return !s.grade || s.grade === 'Semua Kelas' || s.grade === studentGrade;
          }
          return true;
        })
        .sort((a, b) => a.startTime.localeCompare(b.startTime))
    : [];

  const setActivePageSafe = (page: ActivePage) => {
    if (page.startsWith('kelola-') && (currentUser.role !== 'admin' || !isAdminVerified)) {
      setActivePage('dashboard');
      return;
    }
    setActivePage(page);
  };

  return (
    <SchoolHubContext.Provider
      value={{
        isLoggedIn,
        isAdminVerified,
        currentUser,
        accounts,
        login,
        loginAdmin,
        refreshAdminAccounts,
        logout,
        registerUser,
        createAdminManagedAccount,
        updateCurrentProfile,
        changePassword,
        resetPasswordByEmail,
        uploadCustomAvatar,
        removeCustomAvatar,
        activePage,
        setActivePage: setActivePageSafe,
        themeMode,
        setThemeMode,
        isDarkEffective,
        tasks,
        isTasksLoading,
        tasksError,
        reloadTasksAndNotifications,
        selectedTaskIdForDetail,
        setSelectedTaskIdForDetail,
        addTask,
        updateTask,
        deleteTask,
        deleteMultipleTasks,
        toggleTaskStatus,
        categories,
        addCategory,
        updateCategory,
        deleteCategory,
        notes,
        addNote,
        updateNote,
        deleteNote,
        deleteMultipleNotes,
        togglePinNote,
        subjects,
        addSubject,
        updateSubject,
        deleteSubject,
        addUserAccount,
        updateUserAccount,
        deleteUserAccount,
        deleteMultipleUserAccounts,
        schedules,
        addSchedule,
        updateSchedule,
        deleteSchedule,
        deleteMultipleSchedules,
        submissions,
        submitTaskWork,
        gradeTaskSubmission,
        deleteTaskSubmission,
        fetchSubmissionFileBlob,
        grades,
        addStudentGrade,
        updateStudentGrade,
        deleteStudentGrade,
        deleteMultipleGrades,
        notifications,
        markNotificationAsRead,
        markAllNotificationsAsRead,
        clearAllNotifications,
        activityLogs,
        logActivity,
        recordPomodoroSession,
        isSearchOpen,
        setIsSearchOpen,
        toasts,
        showToast,
        removeToast,
        confirmDialog,
        requestConfirm,
        closeConfirm,
        totalSiswaCount,
        totalGuruCount,
        totalTasksCount,
        totalCompletedTasksCount,
        totalPendingTasksCount,
        totalNotesCount,
        studentCompletedTasksCount,
        studentPendingTasksCount,
        todaySchedules,
      }}
    >
      {children}
    </SchoolHubContext.Provider>
  );
};

export const useSchoolHub = (): SchoolHubContextType => {
  const context = useContext(SchoolHubContext);
  if (!context) {
    throw new Error('useSchoolHub must be used within a SchoolHubProvider');
  }
  return context;
};
