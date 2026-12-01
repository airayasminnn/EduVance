import React, { useState, useEffect } from 'react';
import { X, Calendar, Clock, BookOpen, User, MapPin, AlertCircle, AlertTriangle, GraduationCap } from 'lucide-react';
import { ScheduleItem, DayOfWeek } from '../../types';
import { subjectOptions } from '../../data/dummyData';
import { ALLOWED_WEEKDAYS, isValidWeekday, isWeekendDay } from '../../utils/authUtils';
import { useSchoolHub } from '../../context/SchoolHubContext';

interface ScheduleModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (schedule: Omit<ScheduleItem, 'id'>) => Promise<boolean> | boolean | void;
  initialData?: ScheduleItem | null;
}

const colorPresets = [
  { id: 'amber', name: 'Merah Muda Tua', bg: 'bg-[#970747]' },
  { id: 'yellow', name: 'Pastel', bg: 'bg-[#F7E5ED]' },
  { id: 'emerald', name: 'Hijau Sage', bg: 'bg-[#39845A]' },
  { id: 'rose', name: 'Merah Soft', bg: 'bg-[#C43D52]' },
  { id: 'blue', name: 'Krem Hangat', bg: 'bg-[#970747]' },
];

const gradeOptions = [
  'Semua Kelas',
  'X RPL 1',
  'X RPL 2',
  'XI RPL 1',
  'XI RPL 2',
  'XII RPL 1',
  'XII RPL 2',
  'X PPLG 1',
  'X TKJ 1',
  'XI TKJ 1',
  'XII TKJ 1',
  'X MM 1',
  'XI MM 1',
  'XII MM 1',
];

export const ScheduleModal: React.FC<ScheduleModalProps> = ({
  isOpen,
  onClose,
  onSave,
  initialData,
}) => {
  const { currentUser } = useSchoolHub();

  const [subject, setSubject] = useState('');
  const [teacher, setTeacher] = useState('');
  const [day, setDay] = useState<DayOfWeek>('Senin');
  const [grade, setGrade] = useState('XII RPL 1');
  const [startTime, setStartTime] = useState('08:00');
  const [endTime, setEndTime] = useState('09:30');
  const [room, setRoom] = useState('Ruang Teori 302');
  const [color, setColor] = useState('amber');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isLegacyWeekendItem = Boolean(initialData && isWeekendDay(initialData.day));

  useEffect(() => {
    setFormError('');
    if (initialData) {
      setSubject(initialData.subject);
      setTeacher(initialData.teacher);
      setDay(isValidWeekday(initialData.day) ? initialData.day : 'Senin');
      setGrade(initialData.grade || 'XII RPL 1');
      setStartTime(initialData.startTime);
      setEndTime(initialData.endTime);
      setRoom(initialData.room);
      setColor(initialData.color);
      setNotes(initialData.notes || '');
    } else {
      setSubject(currentUser.role === 'guru' && currentUser.subjectTaught ? currentUser.subjectTaught : 'Pemrograman Web');
      setTeacher(currentUser.role === 'guru' ? currentUser.name : '');
      setDay('Senin');
      setGrade('XII RPL 1');
      setStartTime('08:00');
      setEndTime('09:30');
      setRoom('Lab Komputer 2');
      setColor('amber');
      setNotes('');
    }
  }, [initialData, isOpen, currentUser]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!subject.trim() || !teacher.trim() || !startTime || !endTime || !room.trim()) {
      setFormError('Mohon lengkapi semua kolom wajib (mata pelajaran, guru, jam, dan ruangan).');
      return;
    }

    if (!isValidWeekday(day)) {
      setFormError('Hari jadwal hanya diperbolehkan Senin sampai Jumat. Sabtu dan Minggu tidak tersedia.');
      return;
    }

    if (startTime >= endTime) {
      setFormError('Jam mulai harus lebih awal daripada jam selesai.');
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await onSave({
        subject: subject.trim(),
        teacher: teacher.trim(),
        day,
        grade: grade || 'Semua Kelas',
        startTime,
        endTime,
        room: room.trim(),
        color,
        notes: notes.trim(),
        createdBy: initialData?.createdBy || currentUser.id,
      });

      if (result !== false) {
        onClose();
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#29212A]/50 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white dark:bg-[#251A20] rounded-3xl max-w-lg w-full shadow-2xl border border-[#E9D8E0] dark:border-[#442E3B] p-6 space-y-5 transform animate-in zoom-in-95 duration-150 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-3 border-b border-[#E9D8E0] dark:border-[#442E3B]">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-[#F7E5ED] dark:bg-[#321C28] text-[#970747] dark:text-[#E2568D] border border-[#E9D8E0] dark:border-[#442E3B]">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#29212A] dark:text-[#FCF6F9]">
                {initialData ? 'Edit Jadwal Pelajaran' : 'Tambah Jadwal Pelajaran Baru'}
              </h3>
              <p className="text-[10px] text-[#756A73] dark:text-[#C5B4BF]">
                Hari belajar efektif SMKN 46 Jakarta: Senin – Jumat
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-xl text-[#756A73] hover:text-[#29212A] dark:hover:text-[#FCF6F9] hover:bg-[#F7E5ED] dark:hover:bg-[#321C28] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {isLegacyWeekendItem && (
          <div className="p-3 rounded-2xl bg-[#FCF6E9] dark:bg-[#362A19] border border-[#D99B35]/30 text-[#C58A24] text-[11px] flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              Jadwal ini sebelumnya tercatat pada hari <strong>{initialData?.day}</strong>. Karena jadwal sekolah kini berlaku <strong>Senin–Jumat</strong>, silakan sesuaikan hari ke salah satu hari kerja sebelum menyimpan.
            </p>
          </div>
        )}

        {formError && (
          <div className="p-3 rounded-2xl bg-[#FDECEF] dark:bg-[#381B23] border border-[#F8D2D9] dark:border-[#522530] text-[#C43D52] text-xs font-semibold flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{formError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          {/* Hari (Senin-Jumat) & Kelas */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="font-bold text-[#29212A] dark:text-[#FCF6F9]">Hari (Senin–Jumat)</label>
              <select
                value={day}
                onChange={(e) => setDay(e.target.value as DayOfWeek)}
                className="w-full px-3 py-2 rounded-xl bg-[#FFFFFF] dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9] font-medium focus:outline-hidden focus:border-[#970747] cursor-pointer"
              >
                {ALLOWED_WEEKDAYS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="font-bold text-[#29212A] dark:text-[#FCF6F9] flex items-center gap-1.5">
                <GraduationCap className="w-3.5 h-3.5 text-[#970747]" />
                <span>Kelas</span>
              </label>
              <select
                value={grade}
                onChange={(e) => setGrade(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#FFFFFF] dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9] font-medium focus:outline-hidden focus:border-[#970747] cursor-pointer"
              >
                {gradeOptions.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Tema Warna */}
          <div className="space-y-1">
            <label className="font-bold text-[#29212A] dark:text-[#FCF6F9]">Tema Warna</label>
            <div className="flex items-center gap-2 pt-1">
              {colorPresets.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setColor(c.id)}
                  className={`w-6 h-6 rounded-full ${c.bg} transition-transform cursor-pointer ${
                    color === c.id ? 'ring-2 ring-offset-2 ring-[#970747] scale-110' : 'opacity-70 hover:opacity-100'
                  }`}
                  title={c.name}
                />
              ))}
            </div>
          </div>

          {/* Mata Pelajaran */}
          <div className="space-y-1">
            <label className="font-bold text-[#29212A] dark:text-[#FCF6F9] flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5 text-[#970747] dark:text-[#E2568D]" />
              <span>Nama Mata Pelajaran</span>
            </label>
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Contoh: Pemrograman Web"
              list="subjectSuggestions"
              className="w-full px-3 py-2 rounded-xl bg-[#FFFFFF] dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9] focus:outline-hidden focus:border-[#970747]"
            />
            <datalist id="subjectSuggestions">
              {subjectOptions.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </div>

          {/* Guru Pengajar */}
          <div className="space-y-1">
            <label className="font-bold text-[#29212A] dark:text-[#FCF6F9] flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-[#970747] dark:text-[#E2568D]" />
              <span>Guru Pengajar</span>
            </label>
            <input
              type="text"
              required
              value={teacher}
              onChange={(e) => setTeacher(e.target.value)}
              placeholder="Contoh: Pak Budi Hartono, S.Kom"
              className="w-full px-3 py-2 rounded-xl bg-[#FFFFFF] dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9] focus:outline-hidden focus:border-[#970747]"
            />
          </div>

          {/* Jam Mulai & Jam Selesai */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="font-bold text-[#29212A] dark:text-[#FCF6F9] flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#39845A]" />
                <span>Jam Mulai</span>
              </label>
              <input
                type="time"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#FFFFFF] dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9] font-mono focus:outline-hidden focus:border-[#970747]"
              />
            </div>
            <div className="space-y-1">
              <label className="font-bold text-[#29212A] dark:text-[#FCF6F9] flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#39845A]" />
                <span>Jam Selesai</span>
              </label>
              <input
                type="time"
                required
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#FFFFFF] dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9] font-mono focus:outline-hidden focus:border-[#970747]"
              />
            </div>
          </div>

          {/* Ruangan */}
          <div className="space-y-1">
            <label className="font-bold text-[#29212A] dark:text-[#FCF6F9] flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#C58A24]" />
              <span>Ruangan Kelas / Lab</span>
            </label>
            <input
              type="text"
              required
              value={room}
              onChange={(e) => setRoom(e.target.value)}
              placeholder="Contoh: Lab Komputer 2 / R. 302"
              className="w-full px-3 py-2 rounded-xl bg-[#FFFFFF] dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9] focus:outline-hidden focus:border-[#970747]"
            />
          </div>

          {/* Catatan tambahan */}
          <div className="space-y-1">
            <label className="font-bold text-[#29212A] dark:text-[#FCF6F9]">Catatan Khusus (Opsional)</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Contoh: Bawa laptop atau modul praktikum"
              className="w-full px-3 py-2 rounded-xl bg-[#FFFFFF] dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9] resize-none focus:outline-hidden focus:border-[#970747]"
            />
          </div>

          {/* Buttons */}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E9D8E0] dark:border-[#442E3B]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-[#756A73] dark:text-[#C5B4BF] hover:bg-[#F7E5ED] dark:hover:bg-[#321C28] font-semibold cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 rounded-xl bg-[#970747] hover:bg-[#7D063B] disabled:opacity-50 text-white font-bold shadow-xs active:scale-95 transition-all cursor-pointer"
            >
              {isSubmitting ? 'Menyimpan...' : initialData ? 'Simpan Perubahan' : 'Tambahkan Jadwal'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
