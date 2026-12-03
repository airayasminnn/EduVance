import React, { useState, useEffect } from 'react';
import { X, CheckSquare, Calendar, Flag, BookOpen, AlignLeft, AlertCircle, RefreshCw } from 'lucide-react';
import { Task, Priority, TaskStatus } from '../../types';
import { subjectOptions } from '../../data/dummyData';
import { useSchoolHub } from '../../context/SchoolHubContext';

interface TaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (task: Omit<Task, 'id' | 'createdAt' | 'createdBy' | 'creatorName' | 'creatorRole'>) => Promise<boolean> | boolean;
  initialData?: Task | null;
}

export const TaskModal: React.FC<TaskModalProps> = ({
  isOpen,
  onClose,
  onSave,
  initialData,
}) => {
  const { subjects } = useSchoolHub();
  const availableSubjects = subjects && subjects.length > 0 ? subjects : subjectOptions;

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [subject, setSubject] = useState(availableSubjects[0] || 'Pemrograman Web');
  const [deadline, setDeadline] = useState('');
  const [priority, setPriority] = useState<Priority>('medium');
  const [status, setStatus] = useState<TaskStatus>('pending');
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    setErrorMsg('');
    setIsSaving(false);
    if (initialData) {
      setTitle(initialData.title);
      setDescription(initialData.description);
      setSubject(initialData.subject);
      // Format deadline for datetime-local input YYYY-MM-DDTHH:mm
      const d = new Date(initialData.deadline);
      const isoLocal = new Date(d.getTime() - d.getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16);
      setDeadline(isoLocal);
      setPriority(initialData.priority);
      setStatus(initialData.status);
    } else {
      setTitle('');
      setDescription('');
      setSubject(availableSubjects[0] || 'Pemrograman Web');
      // Default deadline: 2 days from now at 23:59
      const targetDate = new Date();
      targetDate.setDate(targetDate.getDate() + 2);
      targetDate.setHours(23, 59, 0, 0);
      const isoLocal = new Date(targetDate.getTime() - targetDate.getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16);
      setDeadline(isoLocal);
      setPriority('medium');
      setStatus('pending');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialData, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!title.trim() || !subject || !deadline) {
      setErrorMsg('Mohon lengkapi judul tugas, mata pelajaran, dan batas waktu pengumpulan.');
      return;
    }

    const parsedDeadline = new Date(deadline);
    if (Number.isNaN(parsedDeadline.getTime())) {
      setErrorMsg('Format tanggal dan jam deadline tidak valid.');
      return;
    }

    setIsSaving(true);
    try {
      const saved = await onSave({
        title: title.trim(),
        description: description.trim(),
        subject,
        deadline: parsedDeadline.toISOString(),
        priority,
        status,
        targetGrade: initialData?.targetGrade || 'Semua Kelas',
      });
      if (saved) {
        onClose();
      } else {
        setErrorMsg('Gagal menyimpan tugas ke server. Periksa koneksi Anda dan coba kembali.');
      }
    } catch {
      setErrorMsg('Terjadi kesalahan saat menyimpan tugas. Silakan coba kembali.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#29212A]/50 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white dark:bg-[#251A20] rounded-3xl max-w-lg w-full shadow-2xl border border-[#E9D8E0] dark:border-[#442E3B] p-6 space-y-5 transform animate-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[#E9D8E0] dark:border-[#442E3B]">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-[#F7E5ED] dark:bg-[#321C28] text-[#970747] dark:text-[#E2568D] border border-[#E9D8E0] dark:border-[#442E3B]">
              <CheckSquare className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#29212A] dark:text-[#FCF6F9]">
                {initialData ? 'Edit Tugas & PR' : 'Tambah Tugas Baru'}
              </h3>
              {!initialData && (
                <p className="text-[11px] text-[#756A73] dark:text-[#C5B4BF]">
                  Tugas akan langsung tampil dan mengirimkan notifikasi ke seluruh akun Siswa
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            disabled={isSaving}
            onClick={onClose}
            className="p-1 rounded-xl text-[#756A73] hover:text-[#29212A] dark:hover:text-[#FCF6F9] hover:bg-[#F7E5ED] dark:hover:bg-[#321C28] disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-[#FDECEF] dark:bg-[#381B23] border border-[#C43D52]/40 text-[#C43D52] dark:text-[#F48797] flex items-center gap-2 font-semibold">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Judul Tugas */}
          <div className="space-y-1">
            <label className="font-bold text-[#29212A] dark:text-[#FCF6F9]">
              Judul Tugas / PR <span className="text-[#C43D52]">*</span>
            </label>
            <input
              type="text"
              required
              disabled={isSaving}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Membuat Website Sederhana"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFFFFF] dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9] focus:outline-hidden focus:border-[#970747] font-medium disabled:opacity-60"
            />
          </div>

          {/* Mata Pelajaran & Priority */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="font-bold text-[#29212A] dark:text-[#FCF6F9] flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-[#970747] dark:text-[#E2568D]" />
                <span>Mata Pelajaran</span>
              </label>
              <select
                disabled={isSaving}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#FFFFFF] dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9] focus:outline-hidden focus:border-[#970747] disabled:opacity-60"
              >
                {availableSubjects.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="font-bold text-[#29212A] dark:text-[#FCF6F9] flex items-center gap-1.5">
                <Flag className="w-3.5 h-3.5 text-[#C58A24]" />
                <span>Prioritas</span>
              </label>
              <div className="grid grid-cols-3 gap-1">
                {(['low', 'medium', 'high'] as Priority[]).map((p) => {
                  const labels = { low: 'Rendah', medium: 'Sedang', high: 'Tinggi' };
                  const isSelected = priority === p;
                  return (
                    <button
                      key={p}
                      type="button"
                      disabled={isSaving}
                      onClick={() => setPriority(p)}
                      className={`py-1.5 rounded-lg font-bold text-[11px] transition-all cursor-pointer border disabled:opacity-60 ${
                        isSelected
                          ? p === 'high'
                            ? 'bg-[#C43D52] text-white border-[#C43D52]'
                            : p === 'medium'
                            ? 'bg-[#970747] text-white border-[#970747]'
                            : 'bg-[#39845A] text-white border-[#39845A]'
                          : 'bg-[#F7E5ED] dark:bg-[#181115] text-[#756A73] dark:text-[#C5B4BF] border-[#E9D8E0] dark:border-[#442E3B]'
                      }`}
                    >
                      {labels[p]}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Deadline */}
          <div className="space-y-1">
            <label className="font-bold text-[#29212A] dark:text-[#FCF6F9] flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-[#39845A]" />
              <span>Batas Waktu Pengumpulan (Deadline) <span className="text-[#C43D52]">*</span></span>
            </label>
            <input
              type="datetime-local"
              required
              disabled={isSaving}
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFFFFF] dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9] font-mono focus:outline-hidden focus:border-[#970747] disabled:opacity-60"
            />
          </div>

          {/* Deskripsi */}
          <div className="space-y-1">
            <label className="font-bold text-[#29212A] dark:text-[#FCF6F9] flex items-center gap-1.5">
              <AlignLeft className="w-3.5 h-3.5 text-[#970747] dark:text-[#E2568D]" />
              <span>Deskripsi / Petunjuk Pengerjaan</span>
            </label>
            <textarea
              rows={3}
              disabled={isSaving}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Instruksi tugas, format pengumpulan, link referensi materi, dll..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFFFFF] dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9] resize-none focus:outline-hidden focus:border-[#970747] disabled:opacity-60"
            />
          </div>

          {/* Status if editing */}
          {initialData && (
            <div className="flex items-center gap-3 p-3 rounded-2xl bg-[#F7E5ED] dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B]">
              <input
                type="checkbox"
                id="taskStatusToggle"
                disabled={isSaving}
                checked={status === 'completed'}
                onChange={(e) => setStatus(e.target.checked ? 'completed' : 'pending')}
                className="w-4 h-4 rounded text-[#970747] focus:ring-[#970747]"
              />
              <label htmlFor="taskStatusToggle" className="font-bold text-[#29212A] dark:text-[#FCF6F9] cursor-pointer">
                Tandai tugas ini telah selesai dikerjakan
              </label>
            </div>
          )}

          {/* Buttons */}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E9D8E0] dark:border-[#442E3B]">
            <button
              type="button"
              disabled={isSaving}
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-[#756A73] dark:text-[#C5B4BF] hover:bg-[#F7E5ED] dark:hover:bg-[#321C28] font-semibold cursor-pointer disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2 rounded-xl bg-[#970747] hover:bg-[#7D063B] text-white font-bold shadow-xs active:scale-95 transition-all cursor-pointer disabled:opacity-60 flex items-center gap-2"
            >
              {isSaving && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
              <span>
                {isSaving
                  ? 'Menyimpan...'
                  : initialData
                  ? 'Simpan Perubahan'
                  : 'Tambahkan Tugas'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
