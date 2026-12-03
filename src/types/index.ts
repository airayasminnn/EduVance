// Types for SchoolHub - Student & School Management Platform

export type UserRole = 'admin' | 'guru' | 'siswa';
export type Priority = 'low' | 'medium' | 'high';
export type TaskStatus = 'pending' | 'completed';
export type DayOfWeek = 'Senin' | 'Selasa' | 'Rabu' | 'Kamis' | 'Jumat';
export type LegacyWeekendDay = 'Sabtu' | 'Minggu';
export type ScheduleDay = DayOfWeek | LegacyWeekendDay;
export type ThemeMode = 'light' | 'dark' | 'system';

export interface UserProfile {
  id: string;
  name: string;
  username: string;
  email: string;
  password?: string;
  avatar: string;
  customAvatar?: string | null; // Base64 data URL uploaded by user
  role: UserRole;
  createdAt: string;

  // Siswa specific fields
  grade?: string; // e.g. "XII RPL 1"
  major?: string; // e.g. "Rekayasa Perangkat Lunak"
  school?: string; // e.g. "SMKN 46 Jakarta"
  nisn?: string;
  streakDays?: number;
  totalStudyHours?: number;
  completedTasksCount?: number;
  pomodoroSessionsCount?: number;

  // Guru specific fields
  subjectTaught?: string;
  nip?: string;
  phone?: string;

  // Admin specific fields
  accessLevel?: string;

  // Preferences
  notificationsEnabled: {
    email: boolean;
    deadlineReminder: boolean;
    scheduleAlert: boolean;
    schoolInfo: boolean;
  };
}

export interface Task {
  id: string;
  title: string;
  description: string;
  subject: string;
  deadline: string; // YYYY-MM-DDTHH:mm
  priority: Priority;
  status: TaskStatus;
  createdAt: string;
  updatedAt?: string;
  completedAt?: string;
  createdBy: string; // User ID
  creatorName: string;
  creatorRole: UserRole;
  targetGrade?: string; // e.g. "XII RPL 1" or "Semua Kelas"
  completedByStudentIds?: string[]; // IDs of students who marked as completed
  attachments?: TaskAttachment[];
}

export interface TaskAttachment {
  name: string;
  size: number;
  type: string;
  url?: string;
  dataBase64?: string;
}

export interface NoteCategory {
  id: string;
  name: string;
  colorTag: string; // 'blue' | 'purple' | 'emerald' | 'amber' | 'rose' | 'indigo' | 'cyan'
  description?: string;
  createdAt: string;
}

export interface Note {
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

export interface ScheduleItem {
  id: string;
  subject: string;
  teacher: string;
  day: ScheduleDay;
  startTime: string; // "08:00"
  endTime: string;   // "09:30"
  room: string;      // "Lab Komputer 2" / "R. 302"
  color: string;     // Tailwind color preset identifier
  grade?: string;    // e.g. "XII RPL 1"
  notes?: string;
  createdBy?: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: 'deadline' | 'schedule' | 'reminder' | 'announcement' | 'task_new' | 'task_updated';
  timestamp: string;
  isRead: boolean;
  relatedId?: string;
  recipientId?: string;
  taskTitle?: string;
  subject?: string;
  teacherName?: string;
  deadline?: string;
}


export interface ActivityLog {
  id: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  action: string;
  timestamp: string;
  type: 'task' | 'note' | 'pomodoro' | 'schedule' | 'account' | 'category' | 'auth';
}

export interface StudySessionStat {
  day: string; // "Sen", "Sel", "Rab", etc.
  hours: number;
  tasksCompleted: number;
}

export interface SubjectStat {
  subject: string;
  hours: number;
  percentage: number;
  color: string;
}

export type SubmissionStatus = 'submitted' | 'late' | 'revision' | 'graded';

export interface TaskSubmission {
  id: string;
  taskId: string;
  taskTitle: string;
  studentId: string;
  studentName: string;
  studentGrade: string; // e.g. "XII RPL 1"
  submittedAt: string;
  status: SubmissionStatus;
  file: {
    name: string;
    size: number;
    type: string;
    hasFile?: boolean;
    dataBase64?: string;
  };
  notes?: string;
  grade?: number; // 0 - 100
  feedback?: string;
  gradedBy?: string;
  gradedAt?: string;
}

export type AssessmentType = 'tugas' | 'kuis' | 'ulangan' | 'uts' | 'uas';

export interface StudentGrade {
  id: string;
  studentId: string;
  studentName: string;
  studentGrade: string; // e.g. "XII RPL 1"
  subject: string;
  teacherId: string;
  teacherName: string;
  period: string; // e.g. "Semester Ganjil 2026/2027"
  assessmentType: AssessmentType;
  score: number; // 0 - 100
  weight?: number; // e.g. 30 for 30%
  feedback?: string;
  updatedAt: string;
  updatedBy: string;
}

export type ActivePage =
  // Shared
  | 'dashboard'
  | 'profile'
  | 'settings'
  | 'rekap-nilai'
  // Siswa pages
  | 'jadwal'
  | 'tugas'
  | 'catatan'
  | 'pomodoro'
  | 'progress'
  // Guru pages
  | 'manajemen-tugas'
  | 'data-siswa'
  // Admin pages
  | 'kelola-siswa'
  | 'kelola-guru'
  | 'kelola-akun'
  | 'kelola-tugas'
  | 'kelola-mapel'
  | 'kelola-kategori';

