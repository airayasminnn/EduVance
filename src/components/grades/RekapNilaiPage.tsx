import React, { useState, useMemo } from 'react';
import {
  Award,
  Search,
  Filter,
  Download,
  Plus,
  Edit2,
  Trash2,
  CheckCircle2,
  AlertCircle,
  TrendingUp,
  BarChart3,
  Layers,
  GraduationCap,
  Users,
  Calendar,
  X,
  FileSpreadsheet,
  Clock,
  User,
  BookOpen,
} from 'lucide-react';
import { useSchoolHub } from '../../context/SchoolHubContext';
import { StudentGrade, AssessmentType } from '../../types';
import { Pagination } from '../common/Pagination';
import { MultideleteBar } from '../common/MultideleteBar';

export const RekapNilaiPage: React.FC = () => {
  const {
    currentUser,
    grades,
    addStudentGrade,
    updateStudentGrade,
    deleteStudentGrade,
    deleteMultipleGrades,
    accounts,
    subjects,
    requestConfirm,
    showToast,
  } = useSchoolHub();

  const isStudent = currentUser.role === 'siswa';
  const isTeacher = currentUser.role === 'guru';
  const isAdmin = currentUser.role === 'admin';

  // Filters state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGradeClass, setSelectedGradeClass] = useState<string>(
    isStudent ? currentUser.grade || 'XII RPL 1' : isTeacher ? 'XII RPL 1' : 'all'
  );
  const [selectedSubject, setSelectedSubject] = useState<string>(
    isTeacher && currentUser.subjectTaught ? currentUser.subjectTaught : 'all'
  );
  const [selectedAssessmentType, setSelectedAssessmentType] = useState<string>('all');
  const [selectedPeriod, setSelectedPeriod] = useState<string>('Semester Ganjil 2026/2027');

  // Pagination & Multi-delete states
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selectedGradeIds, setSelectedGradeIds] = useState<string[]>([]);

  // Add / Edit Modal state for Teacher & Admin
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingGrade, setEditingGrade] = useState<StudentGrade | null>(null);

  // Form states
  const [formStudentId, setFormStudentId] = useState('');
  const [formSubject, setFormSubject] = useState(
    isTeacher && currentUser.subjectTaught ? currentUser.subjectTaught : subjects[0] || 'Pemrograman Web'
  );
  const [formAssessmentType, setFormAssessmentType] = useState<AssessmentType>('tugas');
  const [formScore, setFormScore] = useState('');
  const [formWeight, setFormWeight] = useState('30');
  const [formFeedback, setFormFeedback] = useState('');
  const [formPeriod, setFormPeriod] = useState('Semester Ganjil 2026/2027');
  const [formError, setFormError] = useState('');

  // Available students list
  const allStudents = useMemo(() => {
    return accounts.filter((a) => a.role === 'siswa');
  }, [accounts]);

  // Handle Search Input Change
  const handleSearchChange = (val: string) => {
    setSearchQuery(val);
    setCurrentPage(1);
    setSelectedGradeIds([]);
  };

  // Base list of grades filtered by role & permissions
  const roleFilteredGrades = useMemo(() => {
    return grades.filter((g) => {
      // Siswa only sees their own grades
      if (isStudent) {
        return g.studentId === currentUser.id;
      }
      // Guru only sees subjects they teach (unless teaching multiple)
      if (isTeacher && currentUser.subjectTaught) {
        if (g.subject.toLowerCase() !== currentUser.subjectTaught.toLowerCase()) {
          return false;
        }
      }
      return true;
    });
  }, [grades, isStudent, isTeacher, currentUser]);

  // Apply UI Filters: Class, Subject, Assessment Type, Period, Search
  const filteredGrades = useMemo(() => {
    return roleFilteredGrades.filter((g) => {
      if (selectedGradeClass !== 'all' && g.studentGrade !== selectedGradeClass) {
        return false;
      }
      if (selectedSubject !== 'all' && g.subject !== selectedSubject) {
        return false;
      }
      if (selectedAssessmentType !== 'all' && g.assessmentType !== selectedAssessmentType) {
        return false;
      }
      if (selectedPeriod !== 'all' && g.period !== selectedPeriod) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchStudent = g.studentName.toLowerCase().includes(q);
        const matchSubject = g.subject.toLowerCase().includes(q);
        const matchClass = g.studentGrade.toLowerCase().includes(q);
        const matchType = g.assessmentType.toLowerCase().includes(q);
        const matchTeacher = g.teacherName.toLowerCase().includes(q);
        if (!matchStudent && !matchSubject && !matchClass && !matchType && !matchTeacher) {
          return false;
        }
      }
      return true;
    });
  }, [
    roleFilteredGrades,
    selectedGradeClass,
    selectedSubject,
    selectedAssessmentType,
    selectedPeriod,
    searchQuery,
  ]);

  // Analytics & Stats
  const stats = useMemo(() => {
    if (filteredGrades.length === 0) {
      return {
        avgScore: 0,
        maxScore: 0,
        minScore: 0,
        totalItems: 0,
        studentsWithGrades: 0,
        distribution: { a: 0, b: 0, c: 0, d: 0 },
      };
    }

    const scores = filteredGrades.map((g) => g.score);
    const sum = scores.reduce((acc, curr) => acc + curr, 0);
    const avg = Math.round((sum / scores.length) * 10) / 10;
    const max = Math.max(...scores);
    const min = Math.min(...scores);

    const uniqueStudents = new Set(filteredGrades.map((g) => g.studentId));

    // Grade Distribution (A: >=85, B: 75-84, C: 65-74, D: <65)
    const dist = { a: 0, b: 0, c: 0, d: 0 };
    scores.forEach((s) => {
      if (s >= 85) dist.a += 1;
      else if (s >= 75) dist.b += 1;
      else if (s >= 65) dist.c += 1;
      else dist.d += 1;
    });

    return {
      avgScore: avg,
      maxScore: max,
      minScore: min,
      totalItems: filteredGrades.length,
      studentsWithGrades: uniqueStudents.size,
      distribution: dist,
    };
  }, [filteredGrades]);

  // Pagination Slice
  const totalPages = Math.ceil(filteredGrades.length / pageSize) || 1;
  const paginatedGrades = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredGrades.slice(start, start + pageSize);
  }, [filteredGrades, currentPage, pageSize]);

  // Multi-delete handlers
  const canModifyGrade = (g: StudentGrade) =>
    isAdmin ||
    (isTeacher && (!currentUser.subjectTaught || g.subject.toLowerCase() === currentUser.subjectTaught.toLowerCase()));

  const handleToggleSelectGrade = (id: string) => {
    const target = grades.find((g) => g.id === id);
    if (!target || !canModifyGrade(target)) return;
    setSelectedGradeIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSelectAllOnPage = () => {
    const pageIds = paginatedGrades.filter(canModifyGrade).map((g) => g.id);
    if (pageIds.length === 0) return;
    const allSelected = pageIds.every((id) => selectedGradeIds.includes(id));
    if (allSelected) {
      setSelectedGradeIds((prev) => prev.filter((id) => !pageIds.includes(id)));
    } else {
      setSelectedGradeIds((prev) => Array.from(new Set([...prev, ...pageIds])));
    }
  };

  const handleMultidelete = () => {
    if (isStudent || selectedGradeIds.length === 0) return;
    requestConfirm({
      title: 'Hapus Rekap Nilai yang Dipilih?',
      message: `Apakah Anda yakin ingin menghapus ${selectedGradeIds.length} rekaman nilai siswa? Tindakan ini tidak dapat dibatalkan.`,
      confirmLabel: `Ya, Hapus (${selectedGradeIds.length} Nilai)`,
      isDestructive: true,
      onConfirm: () => {
        const ok = deleteMultipleGrades(selectedGradeIds);
        if (ok) {
          setSelectedGradeIds([]);
        }
      },
    });
  };

  React.useEffect(() => {
    const validIds = new Set(grades.filter(canModifyGrade).map((g) => g.id));
    setSelectedGradeIds((prev) => {
      const next = prev.filter((id) => validIds.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, [grades, isAdmin, isTeacher, currentUser.subjectTaught]);

  const handleDeleteSingle = (grade: StudentGrade) => {
    if (isStudent) return;
    requestConfirm({
      title: 'Hapus Nilai Siswa?',
      message: `Apakah Anda yakin ingin menghapus nilai ${grade.assessmentType.toUpperCase()} milik ${grade.studentName}?`,
      confirmLabel: 'Hapus Nilai',
      isDestructive: true,
      onConfirm: () => {
        deleteStudentGrade(grade.id);
      },
    });
  };

  // Open Form Modal
  const handleOpenAddModal = () => {
    setEditingGrade(null);
    setFormStudentId(allStudents[0]?.id || '');
    setFormSubject(
      isTeacher && currentUser.subjectTaught ? currentUser.subjectTaught : subjects[0] || 'Pemrograman Web'
    );
    setFormAssessmentType('tugas');
    setFormScore('');
    setFormWeight('30');
    setFormFeedback('');
    setFormPeriod('Semester Ganjil 2026/2027');
    setFormError('');
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (grade: StudentGrade) => {
    setEditingGrade(grade);
    setFormStudentId(grade.studentId);
    setFormSubject(grade.subject);
    setFormAssessmentType(grade.assessmentType);
    setFormScore(grade.score.toString());
    setFormWeight(grade.weight?.toString() || '30');
    setFormFeedback(grade.feedback || '');
    setFormPeriod(grade.period);
    setFormError('');
    setIsModalOpen(true);
  };

  const handleSaveGradeForm = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const numScore = parseFloat(formScore);
    if (isNaN(numScore) || numScore < 0 || numScore > 100) {
      setFormError('Nilai harus berupa angka antara 0 hingga 100.');
      return;
    }

    const numWeight = formWeight ? parseFloat(formWeight) : undefined;
    if (numWeight !== undefined && (isNaN(numWeight) || numWeight < 0 || numWeight > 100)) {
      setFormError('Bobot nilai harus berupa angka antara 0 hingga 100.');
      return;
    }

    const studentObj = allStudents.find((s) => s.id === formStudentId);
    if (!studentObj && !editingGrade) {
      setFormError('Silakan pilih siswa yang sah.');
      return;
    }

    if (editingGrade) {
      const ok = updateStudentGrade(editingGrade.id, {
        subject: formSubject,
        assessmentType: formAssessmentType,
        score: numScore,
        weight: numWeight,
        feedback: formFeedback.trim() || undefined,
        period: formPeriod,
      });
      if (ok) setIsModalOpen(false);
    } else if (studentObj) {
      const ok = addStudentGrade({
        studentId: studentObj.id,
        studentName: studentObj.name,
        studentGrade: studentObj.grade || selectedGradeClass !== 'all' ? selectedGradeClass : 'XII RPL 1',
        subject: formSubject,
        teacherId: currentUser.id,
        teacherName: currentUser.name,
        period: formPeriod,
        assessmentType: formAssessmentType,
        score: numScore,
        weight: numWeight,
        feedback: formFeedback.trim() || undefined,
      });
      if (ok) setIsModalOpen(false);
    }
  };

  // Export CSV Handler
  const handleExportCsv = () => {
    if (filteredGrades.length === 0) {
      showToast('Tidak ada data rekap nilai untuk diekspor.', 'warning');
      return;
    }

    const headers = [
      'ID Siswa',
      'Nama Siswa',
      'Kelas',
      'Mata Pelajaran',
      'Jenis Penilaian',
      'Nilai (0-100)',
      'Bobot (%)',
      'Guru Pengampu',
      'Periode',
      'Catatan / Feedback',
      'Terakhir Diperbarui',
    ];

    const rows = filteredGrades.map((g) => [
      `"${g.studentId}"`,
      `"${g.studentName}"`,
      `"${g.studentGrade}"`,
      `"${g.subject}"`,
      `"${g.assessmentType.toUpperCase()}"`,
      g.score,
      g.weight || 0,
      `"${g.teacherName}"`,
      `"${g.period}"`,
      `"${(g.feedback || '').replace(/"/g, '""')}"`,
      `"${new Date(g.updatedAt).toLocaleDateString('id-ID')}"`,
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,\uFEFF' +
      [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute(
      'download',
      `Rekap_Nilai_SMKN46_Jakarta_${new Date().toISOString().split('T')[0]}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Rekap nilai berhasil diekspor ke format CSV!', 'success');
  };

  // Student subject average group calculation (for student view cards)
  const studentSubjectSummaries = useMemo(() => {
    if (!isStudent) return [];
    const map = new Map<string, { total: number; count: number; teacher: string }>();
    grades
      .filter((g) => g.studentId === currentUser.id)
      .forEach((g) => {
        const existing = map.get(g.subject) || { total: 0, count: 0, teacher: g.teacherName };
        map.set(g.subject, {
          total: existing.total + g.score,
          count: existing.count + 1,
          teacher: g.teacherName,
        });
      });

    return Array.from(map.entries()).map(([sub, data]) => ({
      subject: sub,
      average: Math.round((data.total / data.count) * 10) / 10,
      count: data.count,
      teacher: data.teacher,
    }));
  }, [isStudent, grades, currentUser.id]);

  return (
    <div className="space-y-6 sm:space-y-8 animate-in fade-in duration-200">
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-[#970747] dark:text-[#E2568D] uppercase tracking-wider mb-1">
            <Award className="w-4 h-4" />
            <span>Transkrip & Penilaian Akademik</span>
          </div>
          <h2 className="text-2xl font-black text-[#29212A] dark:text-[#FCF6F9] tracking-tight flex items-center gap-3">
            <span>
              {isStudent
                ? 'Rekap Nilai Belajar Saya'
                : isTeacher
                ? 'Rekap Nilai Kelas Pengampu'
                : 'Rekap Nilai Seluruh Siswa'}
            </span>
            {isStudent && (
              <span className="text-xs font-bold px-3 py-1 rounded-full bg-[#970747] text-white flex items-center gap-1.5 shadow-2xs">
                <GraduationCap className="w-3.5 h-3.5" />
                Kelas {currentUser.grade || 'XII RPL 1'}
              </span>
            )}
          </h2>
          <p className="text-xs text-[#756A73] dark:text-[#C5B4BF]">
            {isStudent
              ? 'Rincian capaian nilai tugas, kuis, dan ulangan harian Anda yang telah dinilai guru di SMKN 46 Jakarta'
              : 'Pusat pengelolaan penilaian formatif dan sumatif siswa resmi SMKN 46 Jakarta'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Export CSV Button (Admin & Guru) */}
          {!isStudent && (
            <button
              onClick={handleExportCsv}
              className="px-4 py-2.5 rounded-2xl bg-white dark:bg-[#251A20] hover:bg-[#F7E5ED] dark:hover:bg-[#351C29] text-[#29212A] dark:text-[#FCF6F9] border border-[#E9D8E0] dark:border-[#442E3B] font-bold text-xs shadow-2xs flex items-center gap-2 transition-all cursor-pointer"
            >
              <Download className="w-4 h-4 text-[#970747]" />
              <span>Ekspor CSV</span>
            </button>
          )}

          {/* Add Grade Button (Guru & Admin) */}
          {!isStudent && (
            <button
              onClick={handleOpenAddModal}
              className="px-4 py-2.5 rounded-2xl bg-[#970747] hover:bg-[#7D063B] text-white font-bold text-xs shadow-xs flex items-center gap-2 active:scale-95 transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Input Nilai Baru</span>
            </button>
          )}
        </div>
      </div>

      {/* Summary Stat Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-4 rounded-3xl bg-white dark:bg-[#251A20] border border-[#E9D8E0] dark:border-[#442E3B] shadow-2xs space-y-1">
          <span className="text-[11px] font-semibold text-[#756A73] dark:text-[#C5B4BF] flex items-center gap-1.5">
            <TrendingUp className="w-4 h-4 text-[#970747]" /> Rata-Rata Nilai
          </span>
          <p className="text-2xl font-black text-[#29212A] dark:text-[#FCF6F9]">
            {stats.avgScore} <span className="text-xs font-normal text-[#756A73]">/ 100</span>
          </p>
          <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
            Berdasarkan {stats.totalItems} penilaian
          </span>
        </div>

        <div className="p-4 rounded-3xl bg-white dark:bg-[#251A20] border border-[#E9D8E0] dark:border-[#442E3B] shadow-2xs space-y-1">
          <span className="text-[11px] font-semibold text-[#756A73] dark:text-[#C5B4BF] flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Nilai Tertinggi
          </span>
          <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400">
            {stats.maxScore}
          </p>
          <span className="text-[10px] text-[#756A73] dark:text-[#C5B4BF]">
            Capaian maksimal
          </span>
        </div>

        <div className="p-4 rounded-3xl bg-white dark:bg-[#251A20] border border-[#E9D8E0] dark:border-[#442E3B] shadow-2xs space-y-1">
          <span className="text-[11px] font-semibold text-[#756A73] dark:text-[#C5B4BF] flex items-center gap-1.5">
            <AlertCircle className="w-4 h-4 text-amber-600" /> Nilai Terendah
          </span>
          <p className="text-2xl font-black text-amber-600 dark:text-amber-400">
            {stats.minScore}
          </p>
          <span className="text-[10px] text-[#756A73] dark:text-[#C5B4BF]">
            Batas evaluasi
          </span>
        </div>

        <div className="p-4 rounded-3xl bg-white dark:bg-[#251A20] border border-[#E9D8E0] dark:border-[#442E3B] shadow-2xs space-y-1">
          <span className="text-[11px] font-semibold text-[#756A73] dark:text-[#C5B4BF] flex items-center gap-1.5">
            <Users className="w-4 h-4 text-[#970747]" /> {isStudent ? 'Jumlah Penilaian' : 'Siswa Ternilai'}
          </span>
          <p className="text-2xl font-black text-[#29212A] dark:text-[#FCF6F9]">
            {isStudent ? stats.totalItems : stats.studentsWithGrades}
          </p>
          <span className="text-[10px] text-[#756A73] dark:text-[#C5B4BF]">
            {isStudent ? 'Komponen terselesaikan' : `Dari ${allStudents.length} siswa terdaftar`}
          </span>
        </div>
      </div>

      {/* Student View Cards Summary (Subject Averages) */}
      {isStudent && studentSubjectSummaries.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-bold text-[#29212A] dark:text-[#FCF6F9] flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[#970747]" /> Ringkasan Nilai Per Mata Pelajaran
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {studentSubjectSummaries.map((sub) => (
              <div
                key={sub.subject}
                className="p-4 rounded-2xl bg-white dark:bg-[#251A20] border border-[#E9D8E0] dark:border-[#442E3B] shadow-2xs space-y-2 border-l-4 border-l-[#970747]"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#29212A] dark:text-[#FCF6F9] truncate">
                    {sub.subject}
                  </span>
                  <span className="text-xs font-mono font-black text-[#970747] dark:text-[#E2568D] bg-[#F7E5ED] dark:bg-[#351C29] px-2 py-0.5 rounded-md">
                    {sub.average}
                  </span>
                </div>
                <div className="text-[11px] text-[#756A73] dark:text-[#C5B4BF] space-y-0.5">
                  <p className="truncate">Guru: {sub.teacher}</p>
                  <p>{sub.count} komponen penilaian</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filters and Search Bar */}
      <div className="p-4 rounded-3xl bg-white dark:bg-[#251A20] border border-[#E9D8E0] dark:border-[#442E3B] shadow-2xs space-y-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          {/* Search Box */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#756A73] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder="Cari nama siswa, mata pelajaran, jenis penilaian, atau guru..."
              className="w-full pl-10 pr-9 py-2.5 rounded-2xl bg-[#F7E5ED]/30 dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-xs text-[#29212A] dark:text-[#FCF6F9] placeholder-[#756A73] focus:outline-none focus:border-[#970747]"
            />
            {searchQuery && (
              <button
                onClick={() => handleSearchChange('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#756A73] hover:text-[#29212A] dark:hover:text-[#FCF6F9]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Filter dropdowns row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 border-t border-[#E9D8E0]/60 dark:border-[#442E3B] text-xs">
          {/* Class Filter */}
          <div>
            <label className="block text-[10px] font-semibold text-[#756A73] dark:text-[#C5B4BF] mb-1">
              Kelas
            </label>
            <select
              disabled={isStudent}
              value={selectedGradeClass}
              onChange={(e) => {
                setSelectedGradeClass(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full px-2.5 py-1.5 rounded-xl bg-[#F7E5ED]/30 dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-xs font-semibold text-[#29212A] dark:text-[#FCF6F9] focus:outline-none focus:border-[#970747] cursor-pointer disabled:opacity-75"
            >
              <option value="all">Semua Kelas</option>
              <option value="XII RPL 1">XII RPL 1</option>
              <option value="XII RPL 2">XII RPL 2</option>
              <option value="XI RPL 1">XI RPL 1</option>
              <option value="X PPLG 1">X PPLG 1</option>
            </select>
          </div>

          {/* Subject Filter */}
          <div>
            <label className="block text-[10px] font-semibold text-[#756A73] dark:text-[#C5B4BF] mb-1">
              Mata Pelajaran
            </label>
            <select
              value={selectedSubject}
              onChange={(e) => {
                setSelectedSubject(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full px-2.5 py-1.5 rounded-xl bg-[#F7E5ED]/30 dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-xs font-semibold text-[#29212A] dark:text-[#FCF6F9] focus:outline-none focus:border-[#970747] cursor-pointer"
            >
              <option value="all">Semua Mata Pelajaran</option>
              {subjects.map((sub) => (
                <option key={sub} value={sub}>
                  {sub}
                </option>
              ))}
            </select>
          </div>

          {/* Assessment Type Filter */}
          <div>
            <label className="block text-[10px] font-semibold text-[#756A73] dark:text-[#C5B4BF] mb-1">
              Jenis Penilaian
            </label>
            <select
              value={selectedAssessmentType}
              onChange={(e) => {
                setSelectedAssessmentType(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full px-2.5 py-1.5 rounded-xl bg-[#F7E5ED]/30 dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-xs font-semibold text-[#29212A] dark:text-[#FCF6F9] focus:outline-none focus:border-[#970747] cursor-pointer"
            >
              <option value="all">Semua Jenis</option>
              <option value="tugas">Tugas</option>
              <option value="kuis">Kuis</option>
              <option value="ulangan">Ulangan</option>
              <option value="uts">UTS</option>
              <option value="uas">UAS</option>
            </select>
          </div>

          {/* Period Filter */}
          <div>
            <label className="block text-[10px] font-semibold text-[#756A73] dark:text-[#C5B4BF] mb-1">
              Periode
            </label>
            <select
              value={selectedPeriod}
              onChange={(e) => {
                setSelectedPeriod(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full px-2.5 py-1.5 rounded-xl bg-[#F7E5ED]/30 dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-xs font-semibold text-[#29212A] dark:text-[#FCF6F9] focus:outline-none focus:border-[#970747] cursor-pointer"
            >
              <option value="Semester Ganjil 2026/2027">Semester Ganjil 2026/2027</option>
              <option value="Semester Genap 2026/2027">Semester Genap 2026/2027</option>
              <option value="all">Semua Periode</option>
            </select>
          </div>
        </div>
      </div>

      {/* Multidelete Action Bar for Admin / Guru */}
      {!isStudent && (
        <MultideleteBar
          selectedCount={selectedGradeIds.length}
          totalSelectableCount={paginatedGrades.filter(canModifyGrade).length}
          allSelectableSelected={
            paginatedGrades.filter(canModifyGrade).length > 0 &&
            paginatedGrades.filter(canModifyGrade).every((g) => selectedGradeIds.includes(g.id))
          }
          onToggleSelectAll={handleSelectAllOnPage}
          onClearSelection={() => setSelectedGradeIds([])}
          onDeleteSelected={handleMultidelete}
          itemLabel="Nilai"
          showSelectAllCheckbox
        />
      )}

      {/* Main Table Container */}
      <div className="bg-white dark:bg-[#251A20] rounded-3xl border border-[#E9D8E0] dark:border-[#442E3B] shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F7E5ED]/60 dark:bg-[#181115] text-[#29212A] dark:text-[#FCF6F9] font-bold border-b border-[#E9D8E0] dark:border-[#442E3B]">
                {!isStudent && (
                  <th className="p-3.5 w-10 text-center">
                    <input
                      type="checkbox"
                      disabled={paginatedGrades.filter(canModifyGrade).length === 0}
                      checked={
                        paginatedGrades.filter(canModifyGrade).length > 0 &&
                        paginatedGrades.filter(canModifyGrade).every((g) => selectedGradeIds.includes(g.id))
                      }
                      onChange={handleSelectAllOnPage}
                      className="w-4 h-4 rounded text-[#970747] focus:ring-[#970747] border-[#E9D8E0] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      title="Pilih semua di halaman ini"
                    />
                  </th>
                )}
                {!isStudent && <th className="p-3.5">Nama Siswa</th>}
                {!isStudent && <th className="p-3.5">Kelas</th>}
                <th className="p-3.5">Mata Pelajaran</th>
                <th className="p-3.5">Jenis</th>
                <th className="p-3.5">Nilai (0-100)</th>
                <th className="p-3.5">Bobot</th>
                <th className="p-3.5">Guru Pengampu</th>
                <th className="p-3.5">Umpan Balik Guru</th>
                <th className="p-3.5">Periode</th>
                {!isStudent && <th className="p-3.5 text-center w-24">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E9D8E0]/70 dark:divide-[#442E3B]">
              {paginatedGrades.length === 0 ? (
                <tr>
                  <td
                    colSpan={isStudent ? 7 : 11}
                    className="p-12 text-center text-[#756A73] dark:text-[#C5B4BF]"
                  >
                    <Award className="w-10 h-10 mx-auto text-[#E9D8E0] dark:text-[#442E3B] mb-2" />
                    <p className="font-bold text-[#29212A] dark:text-[#FCF6F9]">
                      Tidak ada data rekap nilai yang ditemukan
                    </p>
                    <p className="text-xs mt-1">
                      {searchQuery
                        ? `Tidak ada hasil untuk pencarian "${searchQuery}". Coba bersihkan filter pencarian.`
                        : 'Belum ada penilaian yang dicatat untuk filter saat ini.'}
                    </p>
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => handleSearchChange('')}
                        className="mt-3 px-3.5 py-1.5 rounded-xl bg-[#F7E5ED] text-[#970747] text-xs font-bold hover:bg-[#E9D8E0] cursor-pointer"
                      >
                        Reset Pencarian
                      </button>
                    )}
                  </td>
                </tr>
              ) : (
                paginatedGrades.map((grade) => {
                  const isSelected = selectedGradeIds.includes(grade.id);
                  return (
                    <tr
                      key={grade.id}
                      className={`hover:bg-[#F7E5ED]/30 dark:hover:bg-[#181115]/50 transition-colors ${
                        isSelected ? 'bg-[#F7E5ED]/50 dark:bg-[#351C29]/30' : ''
                      }`}
                    >
                      {!isStudent && (
                        <td className="p-3.5 text-center">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => handleToggleSelectGrade(grade.id)}
                            className="w-4 h-4 rounded text-[#970747] focus:ring-[#970747] border-[#E9D8E0] cursor-pointer"
                          />
                        </td>
                      )}
                      {!isStudent && (
                        <td className="p-3.5 font-bold text-[#29212A] dark:text-[#FCF6F9]">
                          {grade.studentName}
                        </td>
                      )}
                      {!isStudent && (
                        <td className="p-3.5 font-mono text-[#756A73] dark:text-[#C5B4BF]">
                          {grade.studentGrade}
                        </td>
                      )}
                      <td className="p-3.5 font-semibold text-[#29212A] dark:text-[#FCF6F9]">
                        {grade.subject}
                      </td>
                      <td className="p-3.5">
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-[#F7E5ED] dark:bg-[#351C29] text-[#970747] dark:text-[#E2568D]">
                          {grade.assessmentType}
                        </span>
                      </td>
                      <td className="p-3.5">
                        <span
                          className={`font-black font-mono text-sm px-2.5 py-1 rounded-xl inline-block ${
                            grade.score >= 85
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400'
                              : grade.score >= 75
                              ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/40 dark:text-blue-400'
                              : 'bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-400'
                          }`}
                        >
                          {grade.score}
                        </span>
                      </td>
                      <td className="p-3.5 font-mono text-[#756A73] dark:text-[#C5B4BF]">
                        {grade.weight ? `${grade.weight}%` : '-'}
                      </td>
                      <td className="p-3.5 text-[#756A73] dark:text-[#C5B4BF] truncate max-w-xs">
                        {grade.teacherName}
                      </td>
                      <td className="p-3.5 text-[#29212A] dark:text-[#FCF6F9] italic max-w-xs truncate">
                        {grade.feedback ? `"${grade.feedback}"` : '-'}
                      </td>
                      <td className="p-3.5 text-[#756A73] dark:text-[#C5B4BF] text-[11px]">
                        {grade.period}
                      </td>
                      {!isStudent && (
                        <td className="p-3.5 text-center">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              onClick={() => handleOpenEditModal(grade)}
                              className="p-1.5 rounded-lg text-[#756A73] hover:text-[#970747] hover:bg-[#F7E5ED] dark:hover:bg-[#321C28] transition-colors cursor-pointer"
                              title="Edit Nilai"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteSingle(grade)}
                              className="p-1.5 rounded-lg text-[#756A73] hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                              title="Hapus Nilai"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Controls */}
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          totalItems={filteredGrades.length}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
          onPageSizeChange={(sz) => {
            setPageSize(sz);
            setCurrentPage(1);
          }}
          itemName="data nilai"
          className="border-t border-[#E9D8E0] dark:border-[#442E3B] p-4"
        />
      </div>

      {/* Add / Edit Grade Modal (Guru & Admin) */}
      {!isStudent && isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#29212A]/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white dark:bg-[#251A20] rounded-3xl max-w-lg w-full shadow-2xl border border-[#E9D8E0] dark:border-[#442E3B] p-6 space-y-5 transform animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-[#E9D8E0] dark:border-[#442E3B]">
              <h3 className="text-base font-bold text-[#29212A] dark:text-[#FCF6F9] flex items-center gap-2">
                <Award className="w-4 h-4 text-[#970747]" />
                <span>{editingGrade ? 'Perbarui Nilai Siswa' : 'Input Nilai Siswa Baru'}</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-[#756A73] hover:text-[#29212A] dark:hover:text-[#FCF6F9] p-1 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveGradeForm} className="space-y-4 text-xs">
              {/* Student Chooser (disabled in edit mode) */}
              <div>
                <label className="block font-semibold text-[#756A73] dark:text-[#C5B4BF] mb-1">
                  Pilih Siswa
                </label>
                <select
                  disabled={Boolean(editingGrade)}
                  value={formStudentId}
                  onChange={(e) => setFormStudentId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#F7E5ED]/30 dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-xs font-bold text-[#29212A] dark:text-[#FCF6F9] focus:outline-none focus:border-[#970747] disabled:opacity-75 cursor-pointer"
                >
                  {allStudents.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.grade || 'XII RPL 1'}) - NISN: {s.nisn || '-'}
                    </option>
                  ))}
                </select>
              </div>

              {/* Subject */}
              <div>
                <label className="block font-semibold text-[#756A73] dark:text-[#C5B4BF] mb-1">
                  Mata Pelajaran
                </label>
                <select
                  value={formSubject}
                  onChange={(e) => setFormSubject(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#F7E5ED]/30 dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-xs font-bold text-[#29212A] dark:text-[#FCF6F9] focus:outline-none focus:border-[#970747] cursor-pointer"
                >
                  {subjects.map((sub) => (
                    <option key={sub} value={sub}>
                      {sub}
                    </option>
                  ))}
                </select>
              </div>

              {/* Assessment Type & Period */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#756A73] dark:text-[#C5B4BF] mb-1">
                    Jenis Penilaian
                  </label>
                  <select
                    value={formAssessmentType}
                    onChange={(e) => setFormAssessmentType(e.target.value as AssessmentType)}
                    className="w-full px-3 py-2 rounded-xl bg-[#F7E5ED]/30 dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-xs font-bold text-[#29212A] dark:text-[#FCF6F9] focus:outline-none focus:border-[#970747] cursor-pointer"
                  >
                    <option value="tugas">Tugas</option>
                    <option value="kuis">Kuis</option>
                    <option value="ulangan">Ulangan</option>
                    <option value="uts">UTS</option>
                    <option value="uas">UAS</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-[#756A73] dark:text-[#C5B4BF] mb-1">
                    Periode
                  </label>
                  <select
                    value={formPeriod}
                    onChange={(e) => setFormPeriod(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#F7E5ED]/30 dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-xs font-bold text-[#29212A] dark:text-[#FCF6F9] focus:outline-none focus:border-[#970747] cursor-pointer"
                  >
                    <option value="Semester Ganjil 2026/2027">Semester Ganjil 2026/2027</option>
                    <option value="Semester Genap 2026/2027">Semester Genap 2026/2027</option>
                  </select>
                </div>
              </div>

              {/* Score & Weight */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#756A73] dark:text-[#C5B4BF] mb-1">
                    Nilai Skala (0 - 100) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step={1}
                    required
                    value={formScore}
                    onChange={(e) => setFormScore(e.target.value)}
                    placeholder="85"
                    className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-xs font-black text-[#29212A] dark:text-[#FCF6F9] focus:outline-none focus:border-[#970747]"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-[#756A73] dark:text-[#C5B4BF] mb-1">
                    Bobot Penilaian (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={formWeight}
                    onChange={(e) => setFormWeight(e.target.value)}
                    placeholder="30"
                    className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-xs font-bold text-[#29212A] dark:text-[#FCF6F9] focus:outline-none focus:border-[#970747]"
                  />
                </div>
              </div>

              {/* Feedback / Notes */}
              <div>
                <label className="block font-semibold text-[#756A73] dark:text-[#C5B4BF] mb-1">
                  Catatan / Umpan Balik Guru
                </label>
                <textarea
                  rows={2}
                  value={formFeedback}
                  onChange={(e) => setFormFeedback(e.target.value)}
                  placeholder="Contoh: Kinerja praktikum sangat baik, algoritma berjalan efisien..."
                  className="w-full px-3.5 py-2 rounded-xl bg-white dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-xs text-[#29212A] dark:text-[#FCF6F9] focus:outline-none focus:border-[#970747]"
                />
              </div>

              {formError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-400 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E9D8E0] dark:border-[#442E3B]">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-[#756A73] hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#970747] hover:bg-[#7D063B] text-white text-xs font-bold shadow-xs active:scale-95 transition-all cursor-pointer"
                >
                  {editingGrade ? 'Simpan Perubahan' : 'Simpan Nilai'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
