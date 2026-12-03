import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  X,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Maximize2,
  Minimize2,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Image as ImageIcon,
  AlertCircle,
  RefreshCw,
  Award,
  Clock,
  CheckCircle2,
  User,
  BookOpen,
  MessageSquare,
  Layers,
  FileSpreadsheet,
  FileArchive,
} from 'lucide-react';
import { useSchoolHub } from '../../context/SchoolHubContext';
import { Task, TaskSubmission } from '../../types';

// Configure PDF.js Web Worker bundled by Vite
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface SubmissionPreviewPanelProps {
  task: Task;
  submissions: TaskSubmission[];
  selectedSubmissionId: string;
  onSelectSubmission: (id: string) => void;
  onClose: () => void;
  canGrade: boolean;
  onDownloadSubmission?: (sub: TaskSubmission) => void;
}

type ViewerKind = 'pdf' | 'image' | 'text' | 'unsupported';

const IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp', '.gif'];
const TEXT_EXTENSIONS = ['.txt', '.csv', '.md', '.json'];

const getExtension = (fileName: string): string => {
  const idx = fileName.lastIndexOf('.');
  return idx >= 0 ? fileName.slice(idx).toLowerCase() : '';
};

const detectViewerKind = (fileName: string, mimeType?: string): ViewerKind => {
  const ext = getExtension(fileName);
  const mime = (mimeType || '').toLowerCase();

  if (ext === '.pdf' || mime === 'application/pdf') return 'pdf';
  if (
    IMAGE_EXTENSIONS.includes(ext) ||
    ['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(mime)
  ) {
    return 'image';
  }
  if (TEXT_EXTENSIONS.includes(ext) || mime === 'text/plain' || mime === 'text/csv') {
    return 'text';
  }
  return 'unsupported';
};

const formatFileSize = (bytes: number): string => {
  if (!bytes) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
};

const dataUriToBlob = (dataUri: string, fallbackType?: string): Blob | null => {
  try {
    const parts = dataUri.split(',');
    if (parts.length < 2) return null;
    const header = parts[0];
    const base64 = parts[1];
    const mimeMatch = header.match(/data:([^;]+);/i);
    const mime = mimeMatch ? mimeMatch[1] : fallbackType || 'application/octet-stream';
    const binary = atob(base64);
    const len = binary.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new Blob([bytes], { type: mime });
  } catch {
    return null;
  }
};

export const SubmissionPreviewPanel: React.FC<SubmissionPreviewPanelProps> = ({
  task,
  submissions,
  selectedSubmissionId,
  onSelectSubmission,
  onClose,
  canGrade,
  onDownloadSubmission,
}) => {
  const { fetchSubmissionFileBlob, gradeTaskSubmission, showToast } = useSchoolHub();

  const currentIndex = Math.max(
    0,
    submissions.findIndex((s) => s.id === selectedSubmissionId)
  );
  const submission = submissions[currentIndex] || submissions[0];

  // Document fetch & object URL state
  const [isLoadingFile, setIsLoadingFile] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [fileBlob, setFileBlob] = useState<Blob | null>(null);
  const [resolvedMime, setResolvedMime] = useState<string>('');
  const [imageObjectUrl, setImageObjectUrl] = useState<string | null>(null);
  const [textContent, setTextContent] = useState<string>('');
  const [reloadNonce, setReloadNonce] = useState(0);

  // PDF viewer state
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [renderAllPages, setRenderAllPages] = useState(false);
  const [isRenderingPage, setIsRenderingPage] = useState(false);
  const [zoom, setZoom] = useState(1.0);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Inline grading state
  const [gradeInput, setGradeInput] = useState('');
  const [feedbackInput, setFeedbackInput] = useState('');
  const [isSavingGrade, setIsSavingGrade] = useState(false);

  const singleCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const multiCanvasRefs = useRef<Record<number, HTMLCanvasElement | null>>({});
  const renderTaskRef = useRef<pdfjsLib.RenderTask | null>(null);
  const multiRenderTasksRef = useRef<pdfjsLib.RenderTask[]>([]);

  const viewerKind = submission
    ? detectViewerKind(submission.file.name, resolvedMime || submission.file.type)
    : 'unsupported';

  // Sync grading form when switching student submission
  useEffect(() => {
    if (!submission) return;
    setGradeInput(submission.grade !== undefined ? String(submission.grade) : '');
    setFeedbackInput(submission.feedback || '');
  }, [submission?.id, submission?.grade, submission?.feedback]);

  // Escape exits fullscreen mode cleanly
  useEffect(() => {
    if (!isFullscreen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFullscreen]);

  // Load authenticated binary blob from /api/submissions/:id/file
  useEffect(() => {
    if (!submission) return;
    let cancelled = false;

    setIsLoadingFile(true);
    setLoadError(null);
    setFileBlob(null);
    setTextContent('');
    setCurrentPage(1);
    setNumPages(0);
    setPdfDoc(null);

    const load = async () => {
      try {
        // First check if inline base64 exists in local offline state
        if (submission.file.dataBase64) {
          const localBlob = dataUriToBlob(submission.file.dataBase64, submission.file.type);
          if (localBlob && !cancelled) {
            setFileBlob(localBlob);
            setResolvedMime(localBlob.type || submission.file.type || '');
            setIsLoadingFile(false);
            return;
          }
        }

        const res = await fetchSubmissionFileBlob(submission.id, false);
        if (cancelled) return;

        if (!res.ok || !res.blob) {
          setLoadError(res.message || 'Gagal memuat berkas tugas dari server.');
          setIsLoadingFile(false);
          return;
        }

        setFileBlob(res.blob);
        setResolvedMime(res.contentType || res.blob.type || submission.file.type || '');
        setIsLoadingFile(false);
      } catch {
        if (!cancelled) {
          setLoadError('Terjadi gangguan saat memuat pratinjau dokumen.');
          setIsLoadingFile(false);
        }
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [submission?.id, submission?.submittedAt, reloadNonce, fetchSubmissionFileBlob]);

  // Manage ephemeral Blob URL / PDF document / text decoding from loaded Blob
  useEffect(() => {
    if (!fileBlob || !submission) {
      setImageObjectUrl(null);
      return;
    }

    let cancelled = false;
    let createdUrl: string | null = null;
    let loadedPdf: pdfjsLib.PDFDocumentProxy | null = null;

    let loadingTask: pdfjsLib.PDFDocumentLoadingTask | null = null;

    const kind = detectViewerKind(submission.file.name, resolvedMime || submission.file.type);

    if (kind === 'image') {
      createdUrl = URL.createObjectURL(fileBlob);
      setImageObjectUrl(createdUrl);
    } else if (kind === 'text') {
      fileBlob
        .text()
        .then((txt) => {
          if (!cancelled) setTextContent(txt);
        })
        .catch(() => {
          if (!cancelled) setLoadError('Gagal membaca isi berkas teks.');
        });
    } else if (kind === 'pdf') {
      fileBlob
        .arrayBuffer()
        .then((buffer) => {
          if (cancelled) return null;
          loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
          return loadingTask.promise;
        })
        .then((doc) => {
          if (!doc) return;
          if (cancelled) {
            doc.cleanup().catch(() => undefined);
            return;
          }
          loadedPdf = doc;
          setPdfDoc(doc);
          setNumPages(doc.numPages);
          setCurrentPage(1);
        })
        .catch(() => {
          if (!cancelled) {
            setLoadError(
              'Dokumen PDF tidak dapat dirender. Pastikan berkas PDF valid dan tidak rusak.'
            );
          }
        });
    }

    return () => {
      cancelled = true;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
      if (loadedPdf) {
        loadedPdf.cleanup().catch(() => undefined);
      }
      if (loadingTask) {
        loadingTask.destroy().catch(() => undefined);
      }
    };
  }, [fileBlob, submission?.id, resolvedMime]);

  // Render single PDF page cleanly on canvas
  useEffect(() => {
    if (!pdfDoc || renderAllPages) return;
    const canvas = singleCanvasRef.current;
    if (!canvas) return;

    let cancelled = false;
    setIsRenderingPage(true);

    if (renderTaskRef.current) {
      try {
        renderTaskRef.current.cancel();
      } catch {
        // ignore cancel error
      }
      renderTaskRef.current = null;
    }

    const renderPage = async () => {
      try {
        const safePageNum = Math.min(Math.max(1, currentPage), pdfDoc.numPages);
        const page = await pdfDoc.getPage(safePageNum);
        if (cancelled) return;

        const outputScale = Math.min(window.devicePixelRatio || 1, 2);
        const viewport = page.getViewport({ scale: zoom * 1.15 });
        const context = canvas.getContext('2d');
        if (!context) return;

        canvas.width = Math.floor(viewport.width * outputScale);
        canvas.height = Math.floor(viewport.height * outputScale);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        const transform =
          outputScale !== 1 ? [outputScale, 0, 0, outputScale, 0, 0] : undefined;

        const taskRender = page.render({
          canvas,
          canvasContext: context,
          transform,
          viewport,
        });
        renderTaskRef.current = taskRender;
        await taskRender.promise;
        if (!cancelled) {
          setIsRenderingPage(false);
        }
      } catch (err: any) {
        if (!cancelled && err?.name !== 'RenderingCancelledException') {
          setIsRenderingPage(false);
        }
      }
    };

    renderPage();

    return () => {
      cancelled = true;
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {
          // ignore
        }
        renderTaskRef.current = null;
      }
    };
  }, [pdfDoc, currentPage, zoom, renderAllPages, isFullscreen]);

  // Render all PDF pages vertically when "Semua Halaman" mode is enabled
  useEffect(() => {
    if (!pdfDoc || !renderAllPages) return;
    let cancelled = false;
    setIsRenderingPage(true);

    multiRenderTasksRef.current.forEach((t) => {
      try {
        t.cancel();
      } catch {
        // ignore
      }
    });
    multiRenderTasksRef.current = [];

    const renderAll = async () => {
      try {
        const outputScale = Math.min(window.devicePixelRatio || 1, 2);
        for (let pageNo = 1; pageNo <= pdfDoc.numPages; pageNo++) {
          if (cancelled) return;
          const canvas = multiCanvasRefs.current[pageNo];
          if (!canvas) continue;

          const page = await pdfDoc.getPage(pageNo);
          if (cancelled) return;

          const viewport = page.getViewport({ scale: zoom * 1.1 });
          const context = canvas.getContext('2d');
          if (!context) continue;

          canvas.width = Math.floor(viewport.width * outputScale);
          canvas.height = Math.floor(viewport.height * outputScale);
          canvas.style.width = `${Math.floor(viewport.width)}px`;
          canvas.style.height = `${Math.floor(viewport.height)}px`;

          const transform =
            outputScale !== 1 ? [outputScale, 0, 0, outputScale, 0, 0] : undefined;

          const renderTask = page.render({
            canvas,
            canvasContext: context,
            transform,
            viewport,
          });
          multiRenderTasksRef.current.push(renderTask);
          await renderTask.promise;
        }
        if (!cancelled) setIsRenderingPage(false);
      } catch (err: any) {
        if (!cancelled && err?.name !== 'RenderingCancelledException') {
          setIsRenderingPage(false);
        }
      }
    };

    renderAll();

    return () => {
      cancelled = true;
      multiRenderTasksRef.current.forEach((t) => {
        try {
          t.cancel();
        } catch {
          // ignore
        }
      });
      multiRenderTasksRef.current = [];
    };
  }, [pdfDoc, renderAllPages, zoom, isFullscreen]);

  const handleZoomIn = useCallback(() => {
    setZoom((z) => Math.min(2.5, Math.round((z + 0.25) * 100) / 100));
  }, []);

  const handleZoomOut = useCallback(() => {
    setZoom((z) => Math.max(0.5, Math.round((z - 0.25) * 100) / 100));
  }, []);

  const handleZoomReset = useCallback(() => {
    setZoom(1.0);
  }, []);

  const handlePrevStudent = () => {
    if (currentIndex > 0) {
      onSelectSubmission(submissions[currentIndex - 1].id);
    }
  };

  const handleNextStudent = () => {
    if (currentIndex < submissions.length - 1) {
      onSelectSubmission(submissions[currentIndex + 1].id);
    }
  };

  const handleSaveInlineGrade = async () => {
    if (!submission || !canGrade) return;
    const numericScore = parseFloat(gradeInput);
    if (isNaN(numericScore) || numericScore < 0 || numericScore > 100) {
      showToast('Nilai harus berupa angka antara 0 hingga 100.', 'error');
      return;
    }
    setIsSavingGrade(true);
    await gradeTaskSubmission(submission.id, numericScore, feedbackInput);
    setIsSavingGrade(false);
  };

  if (!submission) return null;

  const statusBadge =
    submission.status === 'graded'
      ? {
          label: 'Sudah Dinilai',
          cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800',
          icon: <CheckCircle2 className="w-3.5 h-3.5" />,
        }
      : submission.status === 'late'
      ? {
          label: 'Terlambat',
          cls: 'bg-rose-100 text-rose-800 dark:bg-rose-950/40 dark:text-rose-300 border-rose-300 dark:border-rose-800',
          icon: <AlertCircle className="w-3.5 h-3.5" />,
        }
      : {
          label: 'Tepat Waktu',
          cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800',
          icon: <Clock className="w-3.5 h-3.5" />,
        };

  return (
    <div
      className={
        isFullscreen
          ? 'fixed inset-0 z-[70] bg-white dark:bg-[#181115] flex flex-col overflow-hidden animate-in fade-in duration-150'
          : 'rounded-2xl border border-[#970747]/30 dark:border-[#970747]/40 bg-[#FFFFFF] dark:bg-[#181115] shadow-md overflow-hidden flex flex-col'
      }
    >
      {/* Top Preview Metadata & Navigation Header */}
      <div className="bg-[#F7E5ED]/60 dark:bg-[#251A20] border-b border-[#E9D8E0] dark:border-[#442E3B] p-4 space-y-3 shrink-0">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#970747] dark:text-[#E2568D] bg-white dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] px-2.5 py-1 rounded-lg">
                <User className="w-3.5 h-3.5" />
                {submission.studentName}
              </span>
              <span className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-[#970747] text-white">
                {submission.studentGrade || 'XII'}
              </span>
              <span
                className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-lg border ${statusBadge.cls}`}
              >
                {statusBadge.icon}
                {statusBadge.label}
              </span>
              {submission.grade !== undefined && (
                <span className="inline-flex items-center gap-1 text-[11px] font-extrabold px-2.5 py-1 rounded-lg bg-emerald-600 text-white">
                  <Award className="w-3.5 h-3.5" />
                  Nilai: {submission.grade}/100
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#29212A] dark:text-[#FCF6F9]">
              <span className="inline-flex items-center gap-1.5 font-bold">
                <BookOpen className="w-3.5 h-3.5 text-[#970747]" />
                {task.title} ({task.subject})
              </span>
              <span className="text-[11px] text-[#756A73] dark:text-[#C5B4BF]">
                Dikumpulkan: {new Date(submission.submittedAt).toLocaleString('id-ID')} WIB
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#756A73] dark:text-[#C5B4BF]">
              <span className="font-semibold text-[#29212A] dark:text-[#FCF6F9] break-all">
                Berkas: {submission.file.name}
              </span>
              <span>• {formatFileSize(submission.file.size)}</span>
              {submission.notes && (
                <span className="inline-flex items-center gap-1 italic text-[#970747] dark:text-[#E2568D]">
                  <MessageSquare className="w-3 h-3" /> &quot;{submission.notes}&quot;
                </span>
              )}
            </div>
          </div>

          {/* Right Header Actions: Download, Fullscreen, Close Preview */}
          <div className="flex items-center gap-2 shrink-0">
            {onDownloadSubmission && (
              <button
                type="button"
                onClick={() => onDownloadSubmission(submission)}
                className="px-3 py-1.5 rounded-xl bg-white dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#970747] dark:text-[#E2568D] hover:bg-[#F7E5ED] dark:hover:bg-[#351C29] text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                title="Unduh file secara opsional"
              >
                <Download className="w-3.5 h-3.5" />
                Unduh
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsFullscreen((f) => !f)}
              className="px-3 py-1.5 rounded-xl bg-white dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9] hover:border-[#970747] text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              title={isFullscreen ? 'Keluar Layar Penuh' : 'Layar Penuh'}
            >
              {isFullscreen ? (
                <>
                  <Minimize2 className="w-3.5 h-3.5 text-[#970747]" /> Perkecil
                </>
              ) : (
                <>
                  <Maximize2 className="w-3.5 h-3.5 text-[#970747]" /> Fullscreen
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-xl bg-[#970747] hover:bg-[#7D063B] text-white text-xs font-bold inline-flex items-center gap-1 transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              Tutup Preview
            </button>
          </div>
        </div>

        {/* Direct Student Switcher Bar (for Guru / Admin when >= 1 submissions) */}
        {submissions.length > 1 && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E9D8E0]/80 dark:border-[#442E3B]">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handlePrevStudent}
                disabled={currentIndex <= 0}
                className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-xs font-bold text-[#29212A] dark:text-[#FCF6F9] hover:border-[#970747] disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" /> Siswa Sebelumnya
              </button>
              <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[11px] font-bold text-[#970747] dark:text-[#E2568D]">
                Siswa {currentIndex + 1} / {submissions.length}
              </span>
              <button
                type="button"
                onClick={handleNextStudent}
                disabled={currentIndex >= submissions.length - 1}
                className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-xs font-bold text-[#29212A] dark:text-[#FCF6F9] hover:border-[#970747] disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1 cursor-pointer"
              >
                Siswa Berikutnya <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <label
                htmlFor="student-submission-switcher"
                className="text-[11px] font-bold text-[#756A73] dark:text-[#C5B4BF]"
              >
                Pilih Siswa:
              </label>
              <select
                id="student-submission-switcher"
                value={submission.id}
                onChange={(e) => onSelectSubmission(e.target.value)}
                className="px-3 py-1.5 rounded-xl bg-white dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-xs font-semibold text-[#29212A] dark:text-[#FCF6F9] focus:outline-none focus:border-[#970747] cursor-pointer"
              >
                {submissions.map((item, idx) => (
                  <option key={item.id} value={item.id}>
                    {idx + 1}. {item.studentName} ({item.studentGrade}){' '}
                    {item.grade !== undefined ? `— Nilai ${item.grade}` : '— Belum Dinilai'}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
      </div>

      {/* Document Controls Toolbar (Zoom + PDF Page Navigation) */}
      {(viewerKind === 'pdf' || viewerKind === 'image') && !isLoadingFile && !loadError && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-white dark:bg-[#251A20] border-b border-[#E9D8E0] dark:border-[#442E3B] shrink-0">
          {/* Zoom Controls */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleZoomOut}
              disabled={zoom <= 0.5}
              className="p-1.5 rounded-lg border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9] hover:border-[#970747] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              title="Zoom Out"
              aria-label="Zoom Out"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="min-w-[54px] text-center text-xs font-bold text-[#29212A] dark:text-[#FCF6F9] font-mono">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={handleZoomIn}
              disabled={zoom >= 2.5}
              className="p-1.5 rounded-lg border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9] hover:border-[#970747] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              title="Zoom In"
              aria-label="Zoom In"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleZoomReset}
              className="px-2 py-1 rounded-lg border border-[#E9D8E0] dark:border-[#442E3B] text-[11px] font-semibold text-[#756A73] dark:text-[#C5B4BF] hover:text-[#970747] inline-flex items-center gap-1 cursor-pointer"
              title="Reset Zoom"
            >
              <RotateCcw className="w-3 h-3" /> Reset
            </button>
          </div>

          {/* PDF Pagination & Mode Controls */}
          {viewerKind === 'pdf' && numPages > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {!renderAllPages && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={currentPage <= 1}
                    className="px-2.5 py-1 rounded-lg border border-[#E9D8E0] dark:border-[#442E3B] text-xs font-bold text-[#29212A] dark:text-[#FCF6F9] hover:border-[#970747] disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" /> Sebelumnya
                  </button>
                  <span className="px-2.5 py-1 rounded-lg bg-[#F7E5ED] dark:bg-[#351C29] text-[#970747] dark:text-[#E2568D] text-xs font-bold font-mono">
                    Halaman {currentPage} / {numPages}
                  </span>
                  <button
                    type="button"
                    onClick={() => setCurrentPage((p) => Math.min(numPages, p + 1))}
                    disabled={currentPage >= numPages}
                    className="px-2.5 py-1 rounded-lg border border-[#E9D8E0] dark:border-[#442E3B] text-xs font-bold text-[#29212A] dark:text-[#FCF6F9] hover:border-[#970747] disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1 cursor-pointer"
                  >
                    Berikutnya <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {numPages > 1 && (
                <button
                  type="button"
                  onClick={() => setRenderAllPages((v) => !v)}
                  className={`px-2.5 py-1 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                    renderAllPages
                      ? 'bg-[#970747] text-white border-[#970747]'
                      : 'bg-white dark:bg-[#181115] text-[#29212A] dark:text-[#FCF6F9] border-[#E9D8E0] dark:border-[#442E3B] hover:border-[#970747]'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  {renderAllPages ? `Semua Halaman (${numPages})` : 'Tampilkan Semua'}
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Main Content Area: Document Canvas + Optional Inline Grading Sidebar */}
      <div
        className={`flex flex-col lg:flex-row flex-1 min-h-0 ${
          isFullscreen ? 'overflow-hidden' : ''
        }`}
      >
        {/* Document Viewport */}
        <div
          className={`flex-1 bg-[#F5EDF1] dark:bg-[#120C0F] overflow-auto p-4 flex flex-col items-center ${
            isFullscreen ? 'h-full' : 'min-h-[380px] max-h-[62vh]'
          }`}
        >
          {isLoadingFile ? (
            <div className="my-auto py-16 flex flex-col items-center gap-3 text-center">
              <RefreshCw className="w-8 h-8 text-[#970747] animate-spin" />
              <p className="text-xs font-bold text-[#29212A] dark:text-[#FCF6F9]">
                Memuat pratinjau dokumen siswa...
              </p>
              <p className="text-[11px] text-[#756A73] dark:text-[#C5B4BF]">
                Akses berkas terenkripsi dan diverifikasi sesuai hak akses akun Anda.
              </p>
            </div>
          ) : loadError ? (
            <div className="my-auto max-w-md p-6 rounded-2xl bg-white dark:bg-[#251A20] border border-rose-200 dark:border-rose-800 text-center space-y-3 shadow-xs">
              <AlertCircle className="w-8 h-8 text-rose-600 mx-auto" />
              <h4 className="text-sm font-bold text-[#29212A] dark:text-[#FCF6F9]">
                Gagal Memuat Pratinjau Dokumen
              </h4>
              <p className="text-xs text-rose-700 dark:text-rose-300">{loadError}</p>
              <div className="flex items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setReloadNonce((n) => n + 1)}
                  className="px-4 py-2 rounded-xl bg-[#970747] hover:bg-[#7D063B] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Coba Muat Ulang
                </button>
                {onDownloadSubmission && (
                  <button
                    type="button"
                    onClick={() => onDownloadSubmission(submission)}
                    className="px-4 py-2 rounded-xl border border-[#E9D8E0] dark:border-[#442E3B] text-xs font-bold text-[#29212A] dark:text-[#FCF6F9] hover:border-[#970747] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" /> Unduh
                  </button>
                )}
              </div>
            </div>
          ) : viewerKind === 'pdf' ? (
            <div className="w-full flex flex-col items-center gap-4">
              {isRenderingPage && (
                <div className="px-3 py-1 rounded-full bg-white/90 dark:bg-[#251A20]/90 border border-[#E9D8E0] dark:border-[#442E3B] text-[11px] font-semibold text-[#970747] inline-flex items-center gap-1.5 shadow-2xs">
                  <RefreshCw className="w-3 h-3 animate-spin" /> Merender halaman PDF...
                </div>
              )}

              {!renderAllPages ? (
                <div className="bg-white rounded-xl shadow-md border border-[#E9D8E0] p-1 overflow-auto max-w-full">
                  <canvas ref={singleCanvasRef} className="block mx-auto" />
                </div>
              ) : (
                <div className="flex flex-col items-center gap-4 w-full">
                  {Array.from({ length: numPages }, (_, idx) => idx + 1).map((pageNo) => (
                    <div
                      key={pageNo}
                      className="bg-white rounded-xl shadow-md border border-[#E9D8E0] p-2 max-w-full overflow-auto"
                    >
                      <div className="text-[10px] font-bold text-[#756A73] text-center pb-1.5">
                        Halaman {pageNo} dari {numPages}
                      </div>
                      <canvas
                        ref={(el) => {
                          multiCanvasRefs.current[pageNo] = el;
                        }}
                        className="block mx-auto"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : viewerKind === 'image' && imageObjectUrl ? (
            <div className="my-auto flex items-center justify-center p-2 max-w-full">
              <img
                src={imageObjectUrl}
                alt={`Lampiran tugas ${submission.studentName}`}
                style={{ transform: `scale(${zoom})`, transformOrigin: 'center center' }}
                className="max-w-full max-h-[54vh] rounded-xl shadow-md border border-[#E9D8E0] dark:border-[#442E3B] bg-white object-contain transition-transform duration-150"
              />
            </div>
          ) : viewerKind === 'text' ? (
            <div className="w-full max-w-3xl bg-white dark:bg-[#251A20] rounded-2xl border border-[#E9D8E0] dark:border-[#442E3B] p-4 shadow-xs overflow-auto">
              <pre className="text-xs font-mono text-[#29212A] dark:text-[#FCF6F9] whitespace-pre-wrap break-words leading-relaxed">
                {textContent || '(Berkas teks kosong)'}
              </pre>
            </div>
          ) : (
            <div className="my-auto max-w-md p-6 rounded-2xl bg-white dark:bg-[#251A20] border border-[#E9D8E0] dark:border-[#442E3B] text-center space-y-3 shadow-xs">
              <div className="w-12 h-12 rounded-2xl bg-[#F7E5ED] dark:bg-[#351C29] text-[#970747] flex items-center justify-center mx-auto">
                {getExtension(submission.file.name).includes('xls') ? (
                  <FileSpreadsheet className="w-6 h-6" />
                ) : getExtension(submission.file.name).includes('zip') ? (
                  <FileArchive className="w-6 h-6" />
                ) : getExtension(submission.file.name).includes('jpg') ||
                  getExtension(submission.file.name).includes('png') ? (
                  <ImageIcon className="w-6 h-6" />
                ) : (
                  <FileText className="w-6 h-6" />
                )}
              </div>
              <h4 className="text-sm font-bold text-[#29212A] dark:text-[#FCF6F9]">
                Pratinjau Langsung Tidak Tersedia untuk Format Ini
              </h4>
              <p className="text-xs text-[#756A73] dark:text-[#C5B4BF] leading-relaxed">
                Berkas <strong>{submission.file.name}</strong> ({formatFileSize(submission.file.size)}) berformat{' '}
                <span className="font-mono font-bold uppercase">
                  {getExtension(submission.file.name) || 'dokumen'}
                </span>{' '}
                sehingga belum dapat dirender langsung di browser. Anda tetap dapat mengunduh berkas secara opsional jika diperlukan.
              </p>
              {onDownloadSubmission && (
                <button
                  type="button"
                  onClick={() => onDownloadSubmission(submission)}
                  className="px-4 py-2 rounded-xl bg-[#970747] hover:bg-[#7D063B] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> Unduh Berkas Tugas
                </button>
              )}
            </div>
          )}
        </div>

        {/* Inline Grading Sidebar for Guru & Admin */}
        {canGrade && (
          <div className="lg:w-80 border-t lg:border-t-0 lg:border-l border-[#E9D8E0] dark:border-[#442E3B] bg-white dark:bg-[#251A20] p-4 space-y-4 shrink-0 overflow-y-auto">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-[#29212A] dark:text-[#FCF6F9] flex items-center gap-1.5 uppercase tracking-wider">
                <Award className="w-4 h-4 text-[#970747]" /> Penilaian Guru
              </h4>
              {submission.grade !== undefined && (
                <span className="text-xs font-black text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-950/40 px-2.5 py-0.5 rounded-lg">
                  {submission.grade}/100
                </span>
              )}
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-[#756A73] dark:text-[#C5B4BF] mb-1">
                  Nilai Tugas (0 - 100)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={gradeInput}
                  onChange={(e) => setGradeInput(e.target.value)}
                  placeholder="Contoh: 88"
                  className="w-full px-3 py-2 rounded-xl bg-[#F7E5ED]/30 dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-sm font-bold text-[#29212A] dark:text-[#FCF6F9] focus:outline-none focus:border-[#970747]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#756A73] dark:text-[#C5B4BF] mb-1">
                  Umpan Balik / Komentar Guru
                </label>
                <textarea
                  rows={4}
                  value={feedbackInput}
                  onChange={(e) => setFeedbackInput(e.target.value)}
                  placeholder="Tuliskan apresiasi atau catatan perbaikan untuk siswa..."
                  className="w-full px-3 py-2 rounded-xl bg-[#F7E5ED]/30 dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-xs text-[#29212A] dark:text-[#FCF6F9] focus:outline-none focus:border-[#970747]"
                />
              </div>

              <button
                type="button"
                disabled={isSavingGrade}
                onClick={handleSaveInlineGrade}
                className="w-full py-2.5 px-4 rounded-xl bg-[#970747] hover:bg-[#7D063B] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60 cursor-pointer"
              >
                {isSavingGrade ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Menyimpan...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {submission.grade !== undefined ? 'Perbarui Nilai' : 'Simpan Nilai'}
                  </>
                )}
              </button>

              {submission.gradedAt && (
                <p className="text-[10px] text-[#756A73] dark:text-[#C5B4BF] pt-1 border-t border-[#E9D8E0]/60 dark:border-[#442E3B]">
                  Terakhir dinilai oleh <strong>{submission.gradedBy || 'Guru'}</strong> pada{' '}
                  {new Date(submission.gradedAt).toLocaleString('id-ID')} WIB
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
