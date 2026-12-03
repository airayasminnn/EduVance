import React, { useState, useRef } from 'react';
import {
  X,
  Upload,
  FileText,
  CheckCircle2,
  AlertCircle,
  Clock,
  Calendar,
  User,
  Trash2,
  FileSpreadsheet,
  FileArchive,
  Image as ImageIcon,
  Download,
  Award,
  MessageSquare,
  RefreshCw,
  Eye,
  BookOpen,
} from 'lucide-react';
import { useSchoolHub } from '../../context/SchoolHubContext';
import { Task, TaskSubmission } from '../../types';
import { SubmissionPreviewPanel } from './SubmissionPreviewPanel';

interface TaskSubmissionModalProps {
  task: Task;
  onClose: () => void;
}

const ALLOWED_EXTENSIONS = [
  '.pdf',
  '.doc',
  '.docx',
  '.ppt',
  '.pptx',
  '.xls',
  '.xlsx',
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.txt',
  '.zip',
];

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10MB

const dataUriToBlob = (dataUri: string, fallbackType?: string): Blob | null => {
  try {
    const parts = dataUri.split(',');
    if (parts.length < 2) return null;
    const header = parts[0];
    const base64 = parts[1];
    const mimeMatch = header.match(/data:([^;]+);/i);
    const mime = mimeMatch ? mimeMatch[1] : fallbackType || 'application/octet-stream';
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new Blob([bytes], { type: mime });
  } catch {
    return null;
  }
};

export const TaskSubmissionModal: React.FC<TaskSubmissionModalProps> = ({
  task,
  onClose,
}) => {
  const {
    currentUser,
    submissions,
    submitTaskWork,
    gradeTaskSubmission,
    fetchSubmissionFileBlob,
    accounts,
    showToast,
  } = useSchoolHub();

  const isStudent = currentUser.role === 'siswa';
  const canGrade = currentUser.role === 'guru' || currentUser.role === 'admin';

  // Find existing submission for this student
  const studentSubmission = submissions.find(
    (s) => s.taskId === task.id && s.studentId === currentUser.id
  );

  // All submissions for this task (for Guru / Admin)
  const taskSubmissions = submissions.filter((s) => s.taskId === task.id);

  // Upload form state for student
  const [selectedFile, setSelectedFile] = useState<{
    file: File;
    previewUrl?: string;
    base64?: string;
  } | null>(null);
  const [studentNotes, setStudentNotes] = useState('');
  const [uploadError, setUploadError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isReSubmitting, setIsReSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Teacher inline list grading state
  const [gradingSubmissionId, setGradingSubmissionId] = useState<string | null>(null);
  const [gradeScore, setGradeScore] = useState<string>('');
  const [teacherFeedback, setTeacherFeedback] = useState<string>('');

  // In-app Preview state
  const [previewSubmissionId, setPreviewSubmissionId] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const deadlineDate = new Date(task.deadline);
  const isPastDeadline = new Date() > deadlineDate;

  const getFileIcon = (fileName: string) => {
    const ext = fileName.slice(fileName.lastIndexOf('.')).toLowerCase();
    if (['.jpg', '.jpeg', '.png', '.webp', '.gif'].includes(ext)) {
      return <ImageIcon className="w-6 h-6 text-[#970747]" />;
    }
    if (['.xls', '.xlsx'].includes(ext)) {
      return <FileSpreadsheet className="w-6 h-6 text-emerald-600" />;
    }
    if (['.zip'].includes(ext)) {
      return <FileArchive className="w-6 h-6 text-amber-600" />;
    }
    return <FileText className="w-6 h-6 text-[#970747]" />;
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  const handleSecureDownload = async (sub: TaskSubmission) => {
    setDownloadingId(sub.id);
    try {
      let blob: Blob | undefined;
      if (sub.file.dataBase64) {
        blob = dataUriToBlob(sub.file.dataBase64, sub.file.type) || undefined;
      }
      if (!blob) {
        const res = await fetchSubmissionFileBlob(sub.id, true);
        if (!res.ok || !res.blob) {
          showToast(res.message || 'Gagal mengunduh berkas tugas.', 'error');
          setDownloadingId(null);
          return;
        }
        blob = res.blob;
      }

      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = objectUrl;
      anchor.download = sub.file.name || 'tugas-siswa';
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch {
      showToast('Terjadi kesalahan saat mengunduh berkas tugas.', 'error');
    } finally {
      setDownloadingId(null);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setUploadError('');
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const file = files[0];
    const extension = '.' + file.name.split('.').pop()?.toLowerCase();

    if (!ALLOWED_EXTENSIONS.includes(extension)) {
      setUploadError(
        `Format file tidak didukung. Format yang diizinkan: ${ALLOWED_EXTENSIONS.join(', ')}`
      );
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setUploadError('Ukuran file melebihi batas maksimal 10MB.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    let previewUrl: string | undefined;
    if (file.type.startsWith('image/')) {
      previewUrl = URL.createObjectURL(file);
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      setSelectedFile({
        file,
        previewUrl,
        base64: reader.result as string,
      });
    };
    reader.readAsDataURL(file);
  };

  const handleCancelFile = () => {
    if (selectedFile?.previewUrl) {
      URL.revokeObjectURL(selectedFile.previewUrl);
    }
    setSelectedFile(null);
    setUploadError('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleKumpulkanTugas = async () => {
    if (!selectedFile) {
      setUploadError('Silakan pilih berkas tugas terlebih dahulu.');
      return;
    }

    setIsSubmitting(true);
    setUploadError('');

    try {
      const res = await submitTaskWork(
        task.id,
        {
          name: selectedFile.file.name,
          size: selectedFile.file.size,
          type: selectedFile.file.type,
          dataBase64: selectedFile.base64,
        },
        studentNotes
      );

      setIsSubmitting(false);
      if (res.success) {
        if (selectedFile.previewUrl) {
          URL.revokeObjectURL(selectedFile.previewUrl);
        }
        setSelectedFile(null);
        setIsReSubmitting(false);
      } else {
        setUploadError(res.message);
      }
    } catch {
      setIsSubmitting(false);
      setUploadError('Gagal mengunggah berkas tugas. Silakan coba kembali.');
    }
  };

  const handleStartGrading = (sub: TaskSubmission) => {
    setGradingSubmissionId(sub.id);
    setGradeScore(sub.grade !== undefined ? sub.grade.toString() : '');
    setTeacherFeedback(sub.feedback || '');
  };

  const handleSaveGrade = async (submissionId: string) => {
    const num = parseFloat(gradeScore);
    if (isNaN(num) || num < 0 || num > 100) {
      showToast('Nilai harus berupa angka antara 0 hingga 100.', 'error');
      return;
    }
    const ok = await gradeTaskSubmission(submissionId, num, teacherFeedback);
    if (ok) {
      setGradingSubmissionId(null);
      setGradeScore('');
      setTeacherFeedback('');
    }
  };

  const targetGradeStudents = accounts.filter(
    (a) =>
      a.role === 'siswa' &&
      (!task.targetGrade ||
        task.targetGrade === 'Semua Kelas' ||
        a.grade === task.targetGrade)
  );

  const submittedStudentIds = new Set(taskSubmissions.map((s) => s.studentId));
  const unsubmittedStudents = targetGradeStudents.filter(
    (s) => !submittedStudentIds.has(s.id)
  );

  const activePreviewList = canGrade
    ? taskSubmissions
    : studentSubmission
    ? [studentSubmission]
    : [];

  const isPreviewOpen =
    Boolean(previewSubmissionId) &&
    activePreviewList.some((s) => s.id === previewSubmissionId);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#29212A]/60 backdrop-blur-xs animate-in fade-in duration-150 overflow-y-auto">
      <div
        className={`bg-white dark:bg-[#251A20] rounded-3xl ${
          isPreviewOpen ? 'max-w-6xl' : 'max-w-4xl'
        } w-full shadow-2xl border border-[#E9D8E0] dark:border-[#442E3B] p-6 space-y-6 my-6 max-h-[92vh] flex flex-col transform animate-in zoom-in-95 duration-150 transition-all`}
      >
        {/* Header */}
        <div className="flex items-start justify-between pb-4 border-b border-[#E9D8E0] dark:border-[#442E3B] shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold text-[#970747] dark:text-[#E2568D] uppercase tracking-wider bg-[#F7E5ED] dark:bg-[#351C29] px-2.5 py-1 rounded-lg">
                {task.subject}
              </span>
              <span
                className={`text-[11px] font-bold px-2 py-0.5 rounded-md uppercase tracking-wider ${
                  task.priority === 'high'
                    ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400'
                    : 'bg-[#F7E5ED] text-[#970747] dark:bg-[#351C29] dark:text-[#E2568D]'
                }`}
              >
                Prioritas: {task.priority}
              </span>
            </div>
            <h2 className="text-xl font-bold text-[#29212A] dark:text-[#FCF6F9] mt-2">
              {task.title}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="text-[#756A73] hover:text-[#29212A] dark:hover:text-[#FCF6F9] p-1.5 rounded-full hover:bg-[#F7E5ED] dark:hover:bg-[#321C28] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="overflow-y-auto space-y-6 pr-1 flex-1">
          {/* Task Info Cards */}
          {!isPreviewOpen && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-2xl bg-[#F7E5ED]/50 dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] space-y-1">
                  <span className="text-[10px] font-semibold text-[#756A73] dark:text-[#C5B4BF] flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-[#970747]" /> Batas Waktu
                  </span>
                  <p
                    className={`text-xs font-bold font-mono ${
                      isPastDeadline
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-[#29212A] dark:text-[#FCF6F9]'
                    }`}
                  >
                    {deadlineDate.toLocaleString('id-ID')} WIB
                  </p>
                  {isPastDeadline && (
                    <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400 flex items-center gap-1">
                      <AlertCircle className="w-3 h-3" /> Sudah Melewati Batas
                    </span>
                  )}
                </div>

                <div className="p-3.5 rounded-2xl bg-[#F7E5ED]/50 dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] space-y-1">
                  <span className="text-[10px] font-semibold text-[#756A73] dark:text-[#C5B4BF] flex items-center gap-1">
                    <User className="w-3.5 h-3.5 text-[#970747]" /> Guru Pengampu
                  </span>
                  <p className="text-xs font-bold text-[#29212A] dark:text-[#FCF6F9]">
                    {task.creatorName}
                  </p>
                  <span className="text-[10px] text-[#756A73] dark:text-[#C5B4BF]">
                    Target: {task.targetGrade || 'Semua Kelas'}
                  </span>
                </div>

                <div className="p-3.5 rounded-2xl bg-[#F7E5ED]/50 dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] space-y-1">
                  <span className="text-[10px] font-semibold text-[#756A73] dark:text-[#C5B4BF] flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-[#970747]" /> Dibuat Pada
                  </span>
                  <p className="text-xs font-bold text-[#29212A] dark:text-[#FCF6F9]">
                    {new Date(task.createdAt).toLocaleDateString('id-ID', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </p>
                  <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
                    Status Tugas: Terbuka
                  </span>
                </div>
              </div>

              {/* Task Instructions / Description */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-[#29212A] dark:text-[#FCF6F9] uppercase tracking-wider">
                  Instruksi & Deskripsi Tugas:
                </h4>
                <div className="p-4 rounded-2xl bg-[#FFFFFF] dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-xs text-[#29212A] dark:text-[#FCF6F9] leading-relaxed whitespace-pre-line shadow-2xs">
                  {task.description || 'Tidak ada deskripsi rinci untuk tugas ini.'}
                </div>
              </div>
            </>
          )}

          {/* ================= INLINE DOCUMENT PREVIEW PANEL ================= */}
          {isPreviewOpen && previewSubmissionId && (
            <SubmissionPreviewPanel
              task={task}
              submissions={activePreviewList}
              selectedSubmissionId={previewSubmissionId}
              onSelectSubmission={(id) => setPreviewSubmissionId(id)}
              onClose={() => setPreviewSubmissionId(null)}
              canGrade={canGrade}
              onDownloadSubmission={handleSecureDownload}
            />
          )}

          {/* ================= SISWA VIEW: UPLOAD & SUBMISSION STATUS ================= */}
          {isStudent && !isPreviewOpen && (
            <div className="space-y-4 pt-4 border-t border-[#E9D8E0] dark:border-[#442E3B]">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#29212A] dark:text-[#FCF6F9] flex items-center gap-2">
                  <Upload className="w-4 h-4 text-[#970747]" /> Pengumpulan Tugas
                </h3>
                {studentSubmission && (
                  <span
                    className={`text-xs font-bold px-3 py-1 rounded-full flex items-center gap-1.5 ${
                      studentSubmission.status === 'graded'
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-800'
                        : studentSubmission.status === 'late'
                        ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/40 dark:text-rose-400 border border-rose-300 dark:border-rose-800'
                        : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-800'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {studentSubmission.status === 'graded'
                      ? 'Sudah Dinilai'
                      : studentSubmission.status === 'late'
                      ? 'Terkumpul (Terlambat)'
                      : 'Sudah Dikumpulkan'}
                  </span>
                )}
                {!studentSubmission && (
                  <span className="text-xs font-bold px-3 py-1 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-400 border border-amber-300 dark:border-amber-800 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" /> Belum Dikumpulkan
                  </span>
                )}
              </div>

              {/* Already Submitted Card */}
              {studentSubmission && !isReSubmitting && (
                <div className="p-4 rounded-2xl bg-[#F7E5ED]/40 dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="p-3 rounded-xl bg-white dark:bg-[#251A20] border border-[#E9D8E0] dark:border-[#442E3B]">
                        {getFileIcon(studentSubmission.file.name)}
                      </div>
                      <div>
                        <p className="text-xs font-bold text-[#29212A] dark:text-[#FCF6F9] break-all">
                          {studentSubmission.file.name}
                        </p>
                        <p className="text-[11px] text-[#756A73] dark:text-[#C5B4BF]">
                          {formatFileSize(studentSubmission.file.size)} • Dikumpulkan pada{' '}
                          {new Date(studentSubmission.submittedAt).toLocaleString('id-ID')} WIB
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {(studentSubmission.file.hasFile || studentSubmission.file.dataBase64) && (
                        <>
                          <button
                            type="button"
                            onClick={() => setPreviewSubmissionId(studentSubmission.id)}
                            className="px-3 py-2 rounded-xl bg-[#970747] hover:bg-[#7D063B] text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" /> Lihat Tugas
                          </button>
                          <button
                            type="button"
                            disabled={downloadingId === studentSubmission.id}
                            onClick={() => handleSecureDownload(studentSubmission)}
                            className="px-3 py-2 rounded-xl bg-white dark:bg-[#251A20] text-[#970747] hover:bg-[#F7E5ED] dark:hover:bg-[#351C29] border border-[#E9D8E0] dark:border-[#442E3B] text-xs font-semibold flex items-center gap-1 transition-colors disabled:opacity-60 cursor-pointer"
                            title="Unduh File"
                          >
                            {downloadingId === studentSubmission.id ? (
                              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Download className="w-3.5 h-3.5" />
                            )}
                            Unduh
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {studentSubmission.notes && (
                    <div className="p-3 rounded-xl bg-white dark:bg-[#251A20] border border-[#E9D8E0]/70 dark:border-[#442E3B] text-xs space-y-1">
                      <span className="font-semibold text-[#756A73] dark:text-[#C5B4BF] flex items-center gap-1">
                        <MessageSquare className="w-3.5 h-3.5" /> Catatan Siswa:
                      </span>
                      <p className="text-[#29212A] dark:text-[#FCF6F9] italic">
                        &quot;{studentSubmission.notes}&quot;
                      </p>
                    </div>
                  )}

                  {/* Teacher Grade & Feedback if graded */}
                  {studentSubmission.status === 'graded' && (
                    <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                          <Award className="w-4 h-4" /> Nilai dari Guru:
                        </span>
                        <span className="text-lg font-black text-emerald-700 dark:text-emerald-300 bg-white dark:bg-[#1E3326] px-3 py-1 rounded-xl border border-emerald-300 dark:border-emerald-700">
                          {studentSubmission.grade} / 100
                        </span>
                      </div>
                      {studentSubmission.feedback && (
                        <p className="text-xs text-emerald-900 dark:text-emerald-200 bg-emerald-100/50 dark:bg-emerald-900/20 p-2.5 rounded-xl">
                          <strong>Umpan Balik:</strong> {studentSubmission.feedback}
                        </p>
                      )}
                      <p className="text-[10px] text-emerald-700 dark:text-emerald-400">
                        Dinilai oleh: {studentSubmission.gradedBy || 'Guru Pengampu'} pada{' '}
                        {studentSubmission.gradedAt
                          ? new Date(studentSubmission.gradedAt).toLocaleString('id-ID')
                          : '-'}
                      </p>
                    </div>
                  )}

                  {/* Button to Re-submit if allowed */}
                  <div className="pt-2 flex justify-end">
                    <button
                      type="button"
                      onClick={() => setIsReSubmitting(true)}
                      className="px-4 py-2 rounded-xl border border-[#970747] text-[#970747] dark:text-[#E2568D] hover:bg-[#F7E5ED] dark:hover:bg-[#351C29] text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Kumpulkan Ulang Berkas Tugas
                    </button>
                  </div>
                </div>
              )}

              {/* Upload Form (when not submitted, or during re-submitting) */}
              {(!studentSubmission || isReSubmitting) && (
                <div className="p-5 rounded-2xl bg-[#FFFFFF] dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] space-y-4 shadow-2xs">
                  {isReSubmitting && (
                    <div className="flex items-center justify-between p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300 font-semibold">
                      <span>Anda sedang mengumpulkan ulang tugas ini. Berkas baru akan menggantikan pengumpulan sebelumnya.</span>
                      <button
                        type="button"
                        onClick={() => {
                          setIsReSubmitting(false);
                          handleCancelFile();
                        }}
                        className="text-amber-900 dark:text-amber-200 underline text-xs cursor-pointer ml-2"
                      >
                        Batal
                      </button>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-bold text-[#29212A] dark:text-[#FCF6F9] mb-1.5">
                      Pilih Berkas Tugas (Maksimal 10MB)
                    </label>
                    <input
                      type="file"
                      ref={fileInputRef}
                      onChange={handleFileChange}
                      accept={ALLOWED_EXTENSIONS.join(',')}
                      className="hidden"
                      id="student-task-upload-input"
                    />

                    {!selectedFile ? (
                      <label
                        htmlFor="student-task-upload-input"
                        className="flex flex-col items-center justify-center p-6 border-2 border-dashed border-[#E9D8E0] dark:border-[#442E3B] hover:border-[#970747] dark:hover:border-[#970747] rounded-2xl cursor-pointer bg-[#F7E5ED]/30 dark:bg-[#251A20] transition-colors group text-center"
                      >
                        <div className="w-12 h-12 rounded-2xl bg-[#F7E5ED] dark:bg-[#351C29] flex items-center justify-center text-[#970747] group-hover:scale-105 transition-transform">
                          <Upload className="w-6 h-6" />
                        </div>
                        <span className="mt-3 text-xs font-bold text-[#29212A] dark:text-[#FCF6F9]">
                          Klik untuk memilih berkas dari perangkat Anda
                        </span>
                        <span className="mt-1 text-[11px] text-[#756A73] dark:text-[#C5B4BF]">
                          Format yang didukung: PDF, DOCX, PPTX, XLSX, JPG, PNG, WEBP, TXT, ZIP
                        </span>
                      </label>
                    ) : (
                      <div className="p-4 rounded-2xl bg-[#F7E5ED]/40 dark:bg-[#251A20] border border-[#E9D8E0] dark:border-[#442E3B] space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div className="p-2.5 rounded-xl bg-white dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B]">
                              {getFileIcon(selectedFile.file.name)}
                            </div>
                            <div>
                              <p className="text-xs font-bold text-[#29212A] dark:text-[#FCF6F9] break-all">
                                {selectedFile.file.name}
                              </p>
                              <p className="text-[11px] text-[#756A73] dark:text-[#C5B4BF]">
                                {formatFileSize(selectedFile.file.size)}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <label
                              htmlFor="student-task-upload-input"
                              className="px-3 py-1.5 rounded-xl bg-white dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#756A73] hover:text-[#970747] text-xs font-semibold cursor-pointer transition-colors"
                            >
                              Ganti
                            </label>
                            <button
                              type="button"
                              onClick={handleCancelFile}
                              className="p-1.5 rounded-xl text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                              title="Batalkan File"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        {selectedFile.previewUrl && (
                          <div className="mt-2 rounded-xl overflow-hidden border border-[#E9D8E0] dark:border-[#442E3B] max-h-48 w-full bg-black/5 flex items-center justify-center">
                            <img
                              src={selectedFile.previewUrl}
                              alt="Preview tugas"
                              className="max-h-48 object-contain"
                            />
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#29212A] dark:text-[#FCF6F9] mb-1.5">
                      Catatan Tambahan untuk Guru (Opsional)
                    </label>
                    <textarea
                      rows={2}
                      value={studentNotes}
                      onChange={(e) => setStudentNotes(e.target.value)}
                      placeholder="Contoh: Lampiran laporan praktikum dan link repository GitHub..."
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-white dark:bg-[#251A20] border border-[#E9D8E0] dark:border-[#442E3B] text-xs text-[#29212A] dark:text-[#FCF6F9] focus:outline-none focus:border-[#970747]"
                    />
                  </div>

                  {uploadError && (
                    <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-400 flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{uploadError}</span>
                    </div>
                  )}

                  <div className="flex items-center justify-end gap-3 pt-2">
                    <button
                      type="button"
                      disabled={!selectedFile || isSubmitting}
                      onClick={handleKumpulkanTugas}
                      className="px-6 py-2.5 rounded-xl bg-[#970747] hover:bg-[#7D063B] text-white font-bold text-xs shadow-xs active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed transition-all cursor-pointer flex items-center gap-2"
                    >
                      {isSubmitting ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin" />
                          Mengunggah...
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-4 h-4" />
                          Kumpulkan Tugas Sekarang
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ================= GURU & ADMIN VIEW: SUBMISSION LIST & PREVIEW ================= */}
          {canGrade && !isPreviewOpen && (
            <div className="space-y-4 pt-4 border-t border-[#E9D8E0] dark:border-[#442E3B]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-[#29212A] dark:text-[#FCF6F9] flex items-center gap-2">
                    <FileText className="w-4 h-4 text-[#970747]" /> Pengumpulan Tugas Siswa
                  </h3>
                  <p className="text-xs text-[#756A73] dark:text-[#C5B4BF]">
                    {taskSubmissions.length} dari {targetGradeStudents.length} siswa telah mengumpulkan • Klik <strong>Lihat Tugas</strong> untuk pratinjau langsung tanpa mengunduh
                  </p>
                </div>
                <div className="flex items-center gap-2 text-xs font-semibold">
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400">
                    {taskSubmissions.length} Terkumpul
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-400">
                    {unsubmittedStudents.length} Belum
                  </span>
                </div>
              </div>

              <div className="space-y-3">
                {taskSubmissions.length === 0 ? (
                  <div className="p-8 text-center rounded-2xl bg-[#F7E5ED]/30 dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-xs text-[#756A73] dark:text-[#C5B4BF]">
                    Belum ada siswa yang mengumpulkan tugas ini.
                  </div>
                ) : (
                  taskSubmissions.map((sub) => {
                    const isBeingGraded = gradingSubmissionId === sub.id;
                    const canAccessFile = sub.file.hasFile !== false || Boolean(sub.file.dataBase64);
                    const statusText =
                      sub.status === 'graded'
                        ? 'Sudah Dinilai'
                        : sub.status === 'late'
                        ? 'Terlambat'
                        : 'Tepat Waktu';

                    return (
                      <div
                        key={sub.id}
                        className="p-4 rounded-2xl bg-[#FFFFFF] dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] space-y-3 shadow-2xs"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs font-bold text-[#29212A] dark:text-[#FCF6F9]">
                                {sub.studentName}
                              </span>
                              <span className="text-[10px] px-2 py-0.5 rounded-md bg-[#F7E5ED] dark:bg-[#351C29] text-[#970747] dark:text-[#E2568D] font-mono font-bold">
                                {sub.studentGrade}
                              </span>
                              <span
                                className={`text-[10px] px-2 py-0.5 rounded-md font-bold ${
                                  sub.status === 'late'
                                    ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400'
                                    : sub.status === 'graded'
                                    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                                    : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                                }`}
                              >
                                {statusText}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-[#756A73] dark:text-[#C5B4BF]">
                              <span className="inline-flex items-center gap-1 font-medium text-[#29212A] dark:text-[#FCF6F9]">
                                <BookOpen className="w-3 h-3 text-[#970747]" />
                                {task.title} • {task.subject}
                              </span>
                              <span>
                                Dikumpulkan: {new Date(sub.submittedAt).toLocaleString('id-ID')} WIB
                              </span>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {sub.grade !== undefined ? (
                              <span className="px-3 py-1 rounded-xl bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400 font-bold text-xs">
                                Nilai: {sub.grade}/100
                              </span>
                            ) : (
                              <span className="px-3 py-1 rounded-xl bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-400 font-bold text-xs">
                                Belum Dinilai
                              </span>
                            )}

                            <button
                              type="button"
                              onClick={() => handleStartGrading(sub)}
                              className="px-3 py-1.5 rounded-xl border border-[#E9D8E0] dark:border-[#442E3B] hover:border-[#970747] text-[#29212A] dark:text-[#FCF6F9] text-xs font-bold transition-colors cursor-pointer"
                            >
                              {sub.grade !== undefined ? 'Edit Nilai' : 'Beri Nilai'}
                            </button>
                          </div>
                        </div>

                        {/* File Details + Inline Preview ("Lihat Tugas") + Optional Download */}
                        <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-[#F7E5ED]/30 dark:bg-[#251A20] border border-[#E9D8E0] dark:border-[#442E3B] text-xs">
                          <div className="flex items-center gap-2 min-w-0">
                            {getFileIcon(sub.file.name)}
                            <span className="font-semibold text-[#29212A] dark:text-[#FCF6F9] break-all">
                              {sub.file.name} ({formatFileSize(sub.file.size)})
                            </span>
                          </div>
                          {canAccessFile && (
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => setPreviewSubmissionId(sub.id)}
                                className="px-3 py-1.5 rounded-lg bg-[#970747] hover:bg-[#7D063B] text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5" /> Lihat Tugas
                              </button>
                              <button
                                type="button"
                                disabled={downloadingId === sub.id}
                                onClick={() => handleSecureDownload(sub)}
                                className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#181115] text-[#970747] hover:bg-[#F7E5ED] border border-[#E9D8E0] dark:border-[#442E3B] text-xs font-semibold flex items-center gap-1 disabled:opacity-60 cursor-pointer"
                                title="Unduh file (opsional)"
                              >
                                {downloadingId === sub.id ? (
                                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Download className="w-3.5 h-3.5" />
                                )}
                                Unduh
                              </button>
                            </div>
                          )}
                        </div>

                        {sub.notes && (
                          <p className="text-xs text-[#756A73] dark:text-[#C5B4BF] italic px-1">
                            Catatan siswa: &quot;{sub.notes}&quot;
                          </p>
                        )}

                        {sub.feedback && !isBeingGraded && (
                          <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-300">
                            <strong>Feedback Guru:</strong> {sub.feedback}
                          </div>
                        )}

                        {isBeingGraded && (
                          <div className="p-3.5 rounded-xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 space-y-3">
                            <h5 className="text-xs font-bold text-[#29212A] dark:text-[#FCF6F9] flex items-center gap-1.5">
                              <Award className="w-3.5 h-3.5 text-[#970747]" /> Input Nilai & Umpan Balik:
                            </h5>
                            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                              <div>
                                <label className="block text-[11px] font-semibold text-[#756A73] dark:text-[#C5B4BF] mb-1">
                                  Nilai (0 - 100)
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  max={100}
                                  value={gradeScore}
                                  onChange={(e) => setGradeScore(e.target.value)}
                                  placeholder="0-100"
                                  className="w-full px-3 py-1.5 rounded-xl bg-white dark:bg-[#251A20] border border-[#E9D8E0] dark:border-[#442E3B] text-xs font-bold text-[#29212A] dark:text-[#FCF6F9] focus:outline-none focus:border-[#970747]"
                                />
                              </div>
                              <div className="sm:col-span-3">
                                <label className="block text-[11px] font-semibold text-[#756A73] dark:text-[#C5B4BF] mb-1">
                                  Catatan / Umpan Balik Guru
                                </label>
                                <input
                                  type="text"
                                  value={teacherFeedback}
                                  onChange={(e) => setTeacherFeedback(e.target.value)}
                                  placeholder="Contoh: Implementasi struktur kode rapi dan memenuhi KKM..."
                                  className="w-full px-3 py-1.5 rounded-xl bg-white dark:bg-[#251A20] border border-[#E9D8E0] dark:border-[#442E3B] text-xs text-[#29212A] dark:text-[#FCF6F9] focus:outline-none focus:border-[#970747]"
                                />
                              </div>
                            </div>
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setGradingSubmissionId(null)}
                                className="px-3 py-1.5 rounded-xl text-xs font-semibold text-[#756A73] hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
                              >
                                Batal
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSaveGrade(sub.id)}
                                className="px-4 py-1.5 rounded-xl bg-[#970747] hover:bg-[#7D063B] text-white text-xs font-bold shadow-xs cursor-pointer"
                              >
                                Simpan Nilai
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              {unsubmittedStudents.length > 0 && (
                <div className="mt-4 pt-3 border-t border-[#E9D8E0] dark:border-[#442E3B]">
                  <h4 className="text-xs font-bold text-[#756A73] dark:text-[#C5B4BF] mb-2">
                    Siswa yang Belum Mengumpulkan ({unsubmittedStudents.length}):
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {unsubmittedStudents.map((st) => (
                      <span
                        key={st.id}
                        className="px-2.5 py-1 rounded-lg bg-[#F7E5ED]/50 dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[11px] text-[#756A73] dark:text-[#C5B4BF]"
                      >
                        {st.name} ({st.grade || 'XII RPL 1'})
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between pt-3 border-t border-[#E9D8E0] dark:border-[#442E3B] shrink-0">
          {isPreviewOpen ? (
            <button
              type="button"
              onClick={() => setPreviewSubmissionId(null)}
              className="px-4 py-2 rounded-xl border border-[#E9D8E0] dark:border-[#442E3B] text-xs font-bold text-[#29212A] dark:text-[#FCF6F9] hover:border-[#970747] transition-colors cursor-pointer"
            >
              Kembali ke Daftar Pengumpulan
            </button>
          ) : (
            <div />
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-[#F7E5ED] hover:bg-[#E9D8E0] text-[#970747] dark:bg-[#351C29] dark:text-[#E2568D] font-bold text-xs transition-colors cursor-pointer"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};
