import React, { useState } from 'react';
import {
  Calendar as CalendarIcon,
  Clock,
  Plus,
  MapPin,
  User,
  Edit2,
  Trash2,
  Search,
  X,
  GraduationCap,
  Layers,
  AlertTriangle,
} from 'lucide-react';
import { useSchoolHub } from '../../context/SchoolHubContext';
import { ScheduleItem, DayOfWeek } from '../../types';
import { ScheduleModal } from './ScheduleModal';
import { MultideleteBar } from '../common/MultideleteBar';
import {
  ALLOWED_WEEKDAYS,
  isWeekendDay,
  canUserManageSchedule as checkCanManageSchedule,
} from '../../utils/authUtils';

const daysList: DayOfWeek[] = [...ALLOWED_WEEKDAYS];

export const SchedulePage: React.FC = () => {
  const {
    currentUser,
    schedules,
    addSchedule,
    updateSchedule,
    deleteSchedule,
    deleteMultipleSchedules,
    requestConfirm,
  } = useSchoolHub();

  const isStudent = currentUser.role === 'siswa';
  const canCreateSchedule = currentUser.role === 'admin' || currentUser.role === 'guru';
  const studentGrade = currentUser.grade || 'XII RPL 1';

  // Determine initial weekday cleanly (defaults to Senin on Saturday/Sunday)
  const jsDay = new Date().getDay(); // 0=Sun, 1=Mon..5=Fri, 6=Sat
  const initialDay: DayOfWeek =
    jsDay >= 1 && jsDay <= 5 ? ALLOWED_WEEKDAYS[jsDay - 1] : 'Senin';

  const [selectedDay, setSelectedDay] = useState<DayOfWeek>(initialDay);
  const [viewMode, setViewMode] = useState<'day' | 'week'>('day');
  const [searchQuery, setSearchQuery] = useState('');
  const [gradeFilter, setGradeFilter] = useState<string>(isStudent ? studentGrade : 'all');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState<ScheduleItem | null>(null);
  const [selectedScheduleIds, setSelectedScheduleIds] = useState<string[]>([]);

  // Filter schedules strictly based on role and class
  const classFilteredSchedules = schedules.filter((s) => {
    // Siswa must ONLY see schedules for their own class
    if (isStudent) {
      if (s.grade && s.grade !== 'Semua Kelas' && s.grade !== studentGrade) {
        return false;
      }
    } else if (gradeFilter !== 'all') {
      if (s.grade && s.grade !== 'Semua Kelas' && s.grade !== gradeFilter) {
        return false;
      }
    }
    return true;
  });

  // Apply search query across subject or teacher name
  const searchedSchedules = classFilteredSchedules.filter((s) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    return (
      s.subject.toLowerCase().includes(q) ||
      s.teacher.toLowerCase().includes(q) ||
      (s.room && s.room.toLowerCase().includes(q))
    );
  });

  // Preserve & surface any legacy Saturday/Sunday schedules without auto-deleting them
  const legacyWeekendSchedules = classFilteredSchedules.filter((s) => isWeekendDay(s.day));

  const weekdaySchedules = searchedSchedules.filter((s) => !isWeekendDay(s.day));

  const dailySchedules = weekdaySchedules
    .filter((s) => s.day === selectedDay)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  const handleEdit = (schedule: ScheduleItem) => {
    if (!checkCanManageSchedule(currentUser, schedule)) return;
    setEditingSchedule(schedule);
    setIsModalOpen(true);
  };

  const handleDelete = (schedule: ScheduleItem) => {
    if (!checkCanManageSchedule(currentUser, schedule)) return;
    requestConfirm({
      title: 'Hapus Jadwal Pelajaran?',
      message: `Apakah Anda yakin ingin menghapus jadwal "${schedule.subject}" pada hari ${schedule.day}?`,
      confirmLabel: 'Hapus Jadwal',
      isDestructive: true,
      onConfirm: async () => {
        await deleteSchedule(schedule.id);
      },
    });
  };

  const visibleSchedulesForSelection = viewMode === 'day' ? dailySchedules : weekdaySchedules;
  const selectableVisibleSchedules = visibleSchedulesForSelection.filter((s) =>
    checkCanManageSchedule(currentUser, s)
  );

  const handleToggleSelectSchedule = (sch: ScheduleItem) => {
    if (!checkCanManageSchedule(currentUser, sch)) return;
    setSelectedScheduleIds((prev) =>
      prev.includes(sch.id) ? prev.filter((id) => id !== sch.id) : [...prev, sch.id]
    );
  };

  const handleSelectAllVisibleSchedules = () => {
    const selectableIds = selectableVisibleSchedules.map((s) => s.id);
    if (selectableIds.length === 0) return;
    const allSelected = selectableIds.every((id) => selectedScheduleIds.includes(id));
    if (allSelected) {
      setSelectedScheduleIds((prev) => prev.filter((id) => !selectableIds.includes(id)));
    } else {
      setSelectedScheduleIds((prev) => Array.from(new Set([...prev, ...selectableIds])));
    }
  };

  const handleMultideleteSchedules = () => {
    if (!canCreateSchedule || selectedScheduleIds.length === 0) return;
    requestConfirm({
      title: 'Hapus Banyak Jadwal Pelajaran',
      message: `Apakah Anda yakin ingin menghapus ${selectedScheduleIds.length} jadwal pelajaran yang dipilih secara permanen?`,
      confirmLabel: `Ya, Hapus (${selectedScheduleIds.length} Jadwal)`,
      isDestructive: true,
      onConfirm: async () => {
        const ok = await deleteMultipleSchedules(selectedScheduleIds);
        if (ok) {
          setSelectedScheduleIds([]);
        }
      },
    });
  };

  React.useEffect(() => {
    const validOwned = new Set(
      schedules.filter((s) => checkCanManageSchedule(currentUser, s)).map((s) => s.id)
    );
    setSelectedScheduleIds((prev) => {
      const next = prev.filter((id) => validOwned.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, [schedules, currentUser]);

  const getColorClasses = (color: string) => {
    switch (color) {
      case 'amber':
      case 'yellow':
        return 'bg-[#F7E5ED] text-[#970747] dark:bg-[#321C28] dark:text-[#E2568D] border-[#E9D8E0] dark:border-[#442E3B]';
      case 'emerald':
        return 'bg-[#EAF5EF] text-[#39845A] dark:bg-[#1E3326] dark:text-[#39845A] border-[#39845A]/30';
      case 'rose':
        return 'bg-[#FDECEF] text-[#C43D52] dark:bg-[#381B23] dark:text-[#D45468] border-[#C43D52]/30';
      case 'purple':
      case 'indigo':
      case 'blue':
      default:
        return 'bg-[#F7E5ED] text-[#970747] dark:bg-[#181115] dark:text-[#E2568D] border-[#E9D8E0] dark:border-[#442E3B]';
    }
  };

  return (
    <div className="space-y-6 sm:space-y-8 animate-in fade-in duration-200">
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-[#970747] dark:text-[#E2568D] uppercase tracking-wider mb-1">
            <CalendarIcon className="w-4 h-4" />
            <span>Agenda & Jadwal Akademik (Senin–Jumat)</span>
          </div>
          <h2 className="text-2xl font-black text-[#29212A] dark:text-[#FCF6F9] tracking-tight flex items-center gap-3">
            <span>{isStudent ? 'Jadwal Mengajar & Pelajaran' : 'Jadwal Mengajar & Pelajaran'}</span>
            {isStudent && (
              <span className="text-xs font-bold px-3 py-1 rounded-full bg-[#970747] text-white flex items-center gap-1.5 shadow-2xs">
                <GraduationCap className="w-3.5 h-3.5" />
                Kelas {studentGrade}
              </span>
            )}
          </h2>
          <p className="text-xs text-[#756A73] dark:text-[#C5B4BF]">
            {isStudent
              ? `Jadwal mata pelajaran Senin–Jumat resmi SMKN 46 Jakarta untuk kelas ${studentGrade}`
              : 'Manajemen jadwal kegiatan belajar mengajar Senin–Jumat SMKN 46 Jakarta'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Day / Week View Mode Toggle */}
          <div className="p-1 rounded-2xl bg-[#F7E5ED] dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] flex items-center text-xs font-bold">
            <button
              onClick={() => setViewMode('day')}
              className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
                viewMode === 'day'
                  ? 'bg-[#970747] text-white shadow-2xs'
                  : 'text-[#756A73] hover:text-[#29212A] dark:text-[#C5B4BF] dark:hover:text-[#FCF6F9]'
              }`}
            >
              Jadwal Harian
            </button>
            <button
              onClick={() => setViewMode('week')}
              className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
                viewMode === 'week'
                  ? 'bg-[#970747] text-white shadow-2xs'
                  : 'text-[#756A73] hover:text-[#29212A] dark:text-[#C5B4BF] dark:hover:text-[#FCF6F9]'
              }`}
            >
              Tabel Mingguan
            </button>
          </div>

          {/* Admin / Guru Add Schedule Button */}
          {canCreateSchedule && (
            <button
              onClick={() => {
                setEditingSchedule(null);
                setIsModalOpen(true);
              }}
              className="px-4 py-2.5 rounded-2xl bg-[#970747] hover:bg-[#7D063B] text-white font-bold text-xs shadow-xs flex items-center gap-2 active:scale-95 transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Jadwal</span>
            </button>
          )}
        </div>
      </div>

      {/* Legacy Saturday/Sunday Schedule Preservation Banner */}
      {legacyWeekendSchedules.length > 0 && (
        <div className="p-4 rounded-3xl bg-[#FCF6E9] dark:bg-[#362A19] border border-[#D99B35]/40 space-y-3">
          <div className="flex items-start gap-2.5 text-[#C58A24]">
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h3 className="text-xs font-extrabold uppercase tracking-wider">
                Pemberitahuan Data Jadwal Lama (Sabtu / Minggu)
              </h3>
              <p className="text-xs leading-relaxed text-[#756A73] dark:text-[#F0DFC2]">
                Ditemukan {legacyWeekendSchedules.length} jadwal lama pada hari Sabtu atau Minggu. Jadwal mengajar kini hanya beroperasi <strong>Senin–Jumat</strong>. Data lama tidak dihapus otomatis agar dapat Anda periksa dan sesuaikan ke hari kerja atau hapus secara manual.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {legacyWeekendSchedules.map((sch) => {
              const canEditThis = checkCanManageSchedule(currentUser, sch);
              return (
                <div
                  key={sch.id}
                  className="p-3 rounded-2xl bg-white dark:bg-[#251A20] border border-[#D99B35]/30 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-md bg-[#FCF6E9] dark:bg-[#362A19] text-[#C58A24] font-bold text-[10px] uppercase">
                        {sch.day}
                      </span>
                      <span className="font-mono text-[11px] text-[#756A73] dark:text-[#C5B4BF]">
                        {sch.startTime} - {sch.endTime}
                      </span>
                    </div>
                    <p className="font-bold text-[#29212A] dark:text-[#FCF6F9] truncate mt-1">
                      {sch.subject}
                    </p>
                    <p className="text-[11px] text-[#756A73] dark:text-[#C5B4BF] truncate">
                      {sch.teacher} &bull; {sch.grade || 'Semua Kelas'}
                    </p>
                  </div>

                  {canEditThis ? (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleEdit(sch)}
                        className="px-2.5 py-1.5 rounded-xl bg-[#970747] hover:bg-[#7D063B] text-white font-bold text-[11px] cursor-pointer"
                      >
                        Sesuaikan
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(sch)}
                        className="px-2.5 py-1.5 rounded-xl bg-[#FDECEF] dark:bg-[#381B23] text-[#C43D52] hover:bg-[#F8D2D9] font-bold text-[11px] cursor-pointer"
                      >
                        Hapus
                      </button>
                    </div>
                  ) : (
                    <span className="text-[10px] font-semibold text-[#756A73] dark:text-[#C5B4BF] shrink-0">
                      Menunggu penyesuaian
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Search and Filters Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-3 rounded-2xl bg-white dark:bg-[#251A20] border border-[#E9D8E0] dark:border-[#442E3B] shadow-2xs">
        {/* Search Input */}
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#756A73] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari mata pelajaran, nama guru pengampu, atau ruangan..."
            className="w-full pl-10 pr-9 py-2 rounded-xl bg-[#F7E5ED]/40 dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-xs text-[#29212A] dark:text-[#FCF6F9] placeholder-[#756A73] focus:outline-none focus:border-[#970747]"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#756A73] hover:text-[#29212A] dark:hover:text-[#FCF6F9]"
              title="Hapus pencarian"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Filter Kelas for Guru / Admin */}
        {!isStudent && (
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs font-semibold text-[#756A73] dark:text-[#C5B4BF]">Kelas:</span>
            <select
              value={gradeFilter}
              onChange={(e) => setGradeFilter(e.target.value)}
              className="px-3 py-2 rounded-xl bg-[#F7E5ED]/50 dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-xs font-bold text-[#29212A] dark:text-[#FCF6F9] focus:outline-none focus:border-[#970747] cursor-pointer"
            >
              <option value="all">Semua Kelas</option>
              <option value="X RPL 1">X RPL 1</option>
              <option value="X RPL 2">X RPL 2</option>
              <option value="XI RPL 1">XI RPL 1</option>
              <option value="XI RPL 2">XI RPL 2</option>
              <option value="XII RPL 1">XII RPL 1</option>
              <option value="XII RPL 2">XII RPL 2</option>
              <option value="X PPLG 1">X PPLG 1</option>
              <option value="X TKJ 1">X TKJ 1</option>
              <option value="XI TKJ 1">XI TKJ 1</option>
              <option value="XII TKJ 1">XII TKJ 1</option>
              <option value="X MM 1">X MM 1</option>
              <option value="XI MM 1">XI MM 1</option>
              <option value="XII MM 1">XII MM 1</option>
            </select>
          </div>
        )}
      </div>

      {/* Day Selector Pills (Senin - Jumat) */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
        {daysList.map((day) => {
          const count = weekdaySchedules.filter((s) => s.day === day).length;
          const isSelected = selectedDay === day;
          return (
            <button
              key={day}
              onClick={() => {
                setSelectedDay(day);
                if (viewMode === 'week') setViewMode('day');
              }}
              className={`px-4 py-2.5 rounded-2xl text-xs font-bold shrink-0 flex items-center gap-2.5 transition-all cursor-pointer border ${
                isSelected && viewMode === 'day'
                  ? 'bg-[#970747] text-white border-[#970747] shadow-xs'
                  : 'bg-white dark:bg-[#251A20] text-[#756A73] dark:text-[#C5B4BF] border-[#E9D8E0] dark:border-[#442E3B] hover:border-[#970747]'
              }`}
            >
              <span>{day}</span>
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded-full font-mono ${
                  isSelected && viewMode === 'day'
                    ? 'bg-white/20 text-white'
                    : 'bg-[#F7E5ED] dark:bg-[#181115] text-[#970747] dark:text-[#E2568D]'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Multidelete Bar for Guru & Admin */}
      {canCreateSchedule && (
        <MultideleteBar
          selectedCount={selectedScheduleIds.length}
          totalSelectableCount={selectableVisibleSchedules.length}
          allSelectableSelected={
            selectableVisibleSchedules.length > 0 &&
            selectableVisibleSchedules.every((s) => selectedScheduleIds.includes(s.id))
          }
          onToggleSelectAll={handleSelectAllVisibleSchedules}
          onClearSelection={() => setSelectedScheduleIds([])}
          onDeleteSelected={handleMultideleteSchedules}
          itemLabel="Jadwal"
          showSelectAllCheckbox
        />
      )}

      {/* View Mode: Harian (Day Timeline / List) */}
      {viewMode === 'day' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-sm font-bold text-[#29212A] dark:text-[#FCF6F9]">
              Jadwal Kelas: <span className="text-[#970747] dark:text-[#E2568D]">{selectedDay}</span>
            </h3>
            <span className="text-xs text-[#756A73] dark:text-[#C5B4BF]">
              {dailySchedules.length} mata pelajaran terdaftar
            </span>
          </div>

          {dailySchedules.length === 0 ? (
            <div className="p-12 text-center rounded-3xl bg-white dark:bg-[#251A20] border border-[#E9D8E0] dark:border-[#442E3B] space-y-3 shadow-2xs">
              <CalendarIcon className="w-12 h-12 text-[#E9D8E0] dark:text-[#442E3B] mx-auto" />
              <p className="text-sm font-bold text-[#29212A] dark:text-[#FCF6F9]">
                {searchQuery
                  ? `Tidak ada jadwal yang cocok dengan pencarian "${searchQuery}" pada hari ${selectedDay}`
                  : `Tidak ada jadwal pelajaran di hari ${selectedDay} ${isStudent ? `untuk kelas ${studentGrade}` : ''}`}
              </p>
              <p className="text-xs text-[#756A73] dark:text-[#C5B4BF] max-w-sm mx-auto">
                {searchQuery
                  ? 'Coba gunakan kata kunci mata pelajaran atau nama guru lainnya.'
                  : 'Hari ini tidak ada kelas terjadwal. Manfaatkan waktu luang untuk belajar mandiri atau mengerjakan tugas.'}
              </p>
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="px-4 py-2 rounded-xl bg-[#F7E5ED] text-[#970747] text-xs font-bold hover:bg-[#E9D8E0] cursor-pointer"
                >
                  Reset Pencarian
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {dailySchedules.map((sch) => {
                const colorStyle = getColorClasses(sch.color);
                const canManageThis = checkCanManageSchedule(currentUser, sch);
                return (
                  <div
                    key={sch.id}
                    className="p-5 rounded-3xl bg-white dark:bg-[#251A20] border border-[#E9D8E0] dark:border-[#442E3B] shadow-2xs hover:shadow-md transition-all flex flex-col justify-between space-y-4 group relative border-l-4 border-l-[#970747]"
                  >
                    {/* Time & Badges */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {canManageThis && (
                          <input
                            type="checkbox"
                            checked={selectedScheduleIds.includes(sch.id)}
                            onChange={() => handleToggleSelectSchedule(sch)}
                            className="w-4 h-4 rounded text-[#970747] focus:ring-[#970747] border-[#E9D8E0] cursor-pointer"
                            title="Pilih jadwal untuk dihapus massal"
                          />
                        )}
                        <span className="text-xs font-mono font-bold text-[#970747] dark:text-[#E2568D] bg-[#F7E5ED] dark:bg-[#351C29] px-2.5 py-1 rounded-xl flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5" />
                          {sch.startTime} - {sch.endTime} WIB
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-[#F7E5ED]/80 dark:bg-[#181115] text-[#970747] dark:text-[#E2568D] border border-[#E9D8E0] dark:border-[#442E3B]">
                          {sch.grade || studentGrade}
                        </span>

                        {canManageThis && (
                          <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100 transition-opacity">
                            <button
                              onClick={() => handleEdit(sch)}
                              className="p-1 rounded-lg text-[#756A73] hover:text-[#970747] dark:hover:text-[#E2568D] hover:bg-[#F7E5ED] dark:hover:bg-[#321C28] transition-colors cursor-pointer"
                              title="Edit Jadwal"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDelete(sch)}
                              className="p-1 rounded-lg text-[#756A73] hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer"
                              title="Hapus Jadwal"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Subject title */}
                    <div className="space-y-1">
                      <div
                        className={`inline-block px-2.5 py-0.5 rounded-md text-[10px] font-bold border uppercase tracking-wider ${colorStyle}`}
                      >
                        Mata Pelajaran
                      </div>
                      <h4 className="text-base font-extrabold text-[#29212A] dark:text-[#FCF6F9]">
                        {sch.subject}
                      </h4>
                    </div>

                    {/* Meta info: teacher & room */}
                    <div className="space-y-2 text-xs text-[#756A73] dark:text-[#C5B4BF] pt-2 border-t border-[#E9D8E0]/60 dark:border-[#442E3B]">
                      <div className="flex items-center gap-2">
                        <User className="w-3.5 h-3.5 text-[#970747] shrink-0" />
                        <span className="font-semibold text-[#29212A] dark:text-[#FCF6F9] truncate">
                          {sch.teacher}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <MapPin className="w-3.5 h-3.5 text-[#970747] shrink-0" />
                        <span className="text-[#29212A] dark:text-[#FCF6F9]">
                          {sch.room || 'Ruang Teori 302'}
                        </span>
                      </div>
                    </div>

                    {/* Notes if any */}
                    {sch.notes && (
                      <div className="p-2.5 rounded-xl bg-[#F7E5ED]/50 dark:bg-[#181115] text-[11px] text-[#756A73] dark:text-[#C5B4BF] italic border border-[#E9D8E0] dark:border-[#442E3B]">
                        &quot;{sch.notes}&quot;
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* View Mode: Tabel Mingguan (Senin - Jumat Weekly Timetable View) */}
      {viewMode === 'week' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-sm font-bold text-[#29212A] dark:text-[#FCF6F9] flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#970747]" /> Tabel Jadwal Pelajaran Mingguan (Senin–Jumat)
            </h3>
            <span className="text-xs text-[#756A73] dark:text-[#C5B4BF]">
              Total: {weekdaySchedules.length} jadwal pelajaran
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
            {daysList.map((day) => {
              const dayItems = weekdaySchedules
                .filter((s) => s.day === day)
                .sort((a, b) => a.startTime.localeCompare(b.startTime));

              return (
                <div
                  key={day}
                  className="p-4 rounded-3xl bg-white dark:bg-[#251A20] border border-[#E9D8E0] dark:border-[#442E3B] shadow-2xs space-y-3 flex flex-col justify-between"
                >
                  <div className="flex items-center justify-between pb-2.5 border-b border-[#E9D8E0] dark:border-[#442E3B]">
                    <div className="flex items-center gap-2">
                      <div className="w-2.5 h-2.5 rounded-full bg-[#970747]" />
                      <h4 className="text-sm font-black text-[#29212A] dark:text-[#FCF6F9]">{day}</h4>
                    </div>
                    <span className="text-xs font-mono font-bold text-[#756A73] dark:text-[#C5B4BF] px-2 py-0.5 rounded-md bg-[#F7E5ED] dark:bg-[#181115]">
                      {dayItems.length} mapel
                    </span>
                  </div>

                  <div className="space-y-2.5 flex-1">
                    {dayItems.length === 0 ? (
                      <p className="text-xs text-[#756A73] dark:text-[#C5B4BF] py-8 text-center italic">
                        Tidak ada kelas terjadwal
                      </p>
                    ) : (
                      dayItems.map((item) => {
                        const canManageThis = checkCanManageSchedule(currentUser, item);
                        return (
                          <div
                            key={item.id}
                            className="p-3 rounded-2xl bg-[#FFFFFF] dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] space-y-1.5 hover:border-[#970747] transition-colors group"
                          >
                            <div className="flex items-center justify-between text-[11px] gap-1">
                              <div className="flex items-center gap-1.5">
                                {canManageThis && (
                                  <input
                                    type="checkbox"
                                    checked={selectedScheduleIds.includes(item.id)}
                                    onChange={() => handleToggleSelectSchedule(item)}
                                    className="w-3.5 h-3.5 rounded text-[#970747] focus:ring-[#970747] border-[#E9D8E0] cursor-pointer"
                                    title="Pilih jadwal"
                                  />
                                )}
                                <span className="font-mono font-bold text-[#970747] dark:text-[#E2568D] bg-[#F7E5ED] dark:bg-[#351C29] px-2 py-0.5 rounded-md">
                                  {item.startTime} - {item.endTime}
                                </span>
                              </div>
                              {canManageThis && (
                                <div className="flex items-center gap-0.5 opacity-70 group-hover:opacity-100">
                                  <button
                                    onClick={() => handleEdit(item)}
                                    className="p-1 rounded-md text-[#756A73] hover:text-[#970747] cursor-pointer"
                                    title="Edit Jadwal"
                                  >
                                    <Edit2 className="w-3 h-3" />
                                  </button>
                                  <button
                                    onClick={() => handleDelete(item)}
                                    className="p-1 rounded-md text-[#756A73] hover:text-rose-600 cursor-pointer"
                                    title="Hapus Jadwal"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </div>
                              )}
                            </div>

                            <p className="text-xs font-bold text-[#29212A] dark:text-[#FCF6F9] pt-0.5">
                              {item.subject}
                            </p>

                            <p className="text-[10px] text-[#756A73] dark:text-[#C5B4BF] truncate">
                              {item.room || 'R. Teori'}
                            </p>

                            <div className="flex items-center justify-between text-[11px] text-[#756A73] dark:text-[#C5B4BF] pt-1 border-t border-[#E9D8E0]/40 dark:border-[#442E3B]">
                              <span className="truncate">{item.teacher}</span>
                              <span className="text-[10px] font-mono text-[#970747] dark:text-[#E2568D] shrink-0 ml-1">
                                {item.grade || studentGrade}
                              </span>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Modal Add/Edit (Guru & Admin) */}
      {canCreateSchedule && (
        <ScheduleModal
          isOpen={isModalOpen}
          onClose={() => {
            setIsModalOpen(false);
            setEditingSchedule(null);
          }}
          initialData={editingSchedule}
          onSave={async (data) => {
            if (editingSchedule) {
              return updateSchedule(editingSchedule.id, data);
            }
            return addSchedule(data);
          }}
        />
      )}
    </div>
  );
};
