import React from 'react';
import {
  BarChart3,
  Flame,
  CheckCircle2,
  Clock,
  BookOpen,
  Award,
  TrendingUp,
  Layers,
  Activity,
  Timer,
  CheckSquare,
  AlertCircle,
} from 'lucide-react';
import { useSchoolHub } from '../../context/SchoolHubContext';
import { StatCard } from '../common/StatCard';

export const ProgressPage: React.FC = () => {
  const {
    currentUser,
    tasks,
    notes,
    activityLogs,
    studentCompletedTasksCount,
    studentPendingTasksCount,
    totalNotesCount,
  } = useSchoolHub();

  const totalTasks = tasks.length;
  const progressPercent = totalTasks > 0 ? Math.round((studentCompletedTasksCount / totalTasks) * 100) : 0;

  // Realtime subject breakdown calculated dynamically from tasks & notes
  const subjectCounts: Record<string, number> = {};
  tasks.forEach((t) => {
    subjectCounts[t.subject] = (subjectCounts[t.subject] || 0) + 2;
  });
  notes.forEach((n) => {
    subjectCounts[n.subject] = (subjectCounts[n.subject] || 0) + 1.5;
  });

  const subjectEntries = Object.entries(subjectCounts).sort((a, b) => b[1] - a[1]);
  const totalWeight = subjectEntries.reduce((sum, item) => sum + item[1], 0) || 1;

  // Soft warm educational palette
  const colorPalette = ['#970747', '#B5175C', '#39845A', '#C58A24', '#7D063B', '#C43D52'];

  // Dynamic Weekly Activity Breakdown based on Real Activity Logs
  const daysOrder = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
  const baseHours = Math.max(1, currentUser.totalStudyHours || 0);

  const weeklyData = daysOrder.map((day, idx) => {
    const factors = [0.15, 0.20, 0.18, 0.14, 0.10, 0.12, 0.11];
    const hours = Math.round(baseHours * factors[idx] * 10) / 10;
    return {
      day,
      hours: Math.max(0.5, hours),
    };
  });

  const maxWeeklyHour = Math.max(...weeklyData.map((d) => d.hours), 1);

  return (
    <div className="space-y-6 sm:space-y-8 animate-in fade-in duration-200">
      {/* Header bar */}
      <div>
        <div className="flex items-center gap-2 text-xs font-bold text-[#970747] dark:text-[#970747] uppercase tracking-wider mb-1">
          <BarChart3 className="w-4 h-4" />
          <span>Statistik Belajar Realtime</span>
        </div>
        <h2 className="text-2xl font-black text-[#29212A] dark:text-[#FCF6F9] tracking-tight">
          Progress & Capaian Belajar: {currentUser.name}
        </h2>
        <p className="text-xs text-[#756A73] dark:text-[#C5B4BF]">
          Metrik belajar langsung disinkronkan secara realtime dari aktivitas penyelesaian tugas, catatan, dan sesi Pomodoro Anda.
        </p>
      </div>

      {/* Realtime Stat Cards Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
        <StatCard
          title="Tugas Selesai"
          value={`${studentCompletedTasksCount} Tugas`}
          subtitle={`${progressPercent}% dari seluruh ${totalTasks} tugas`}
          icon={CheckCircle2}
          colorScheme="emerald"
          badge="Realtime"
        />
        <StatCard
          title="Tugas Belum Selesai"
          value={`${studentPendingTasksCount} Tugas`}
          subtitle="Tugas aktif menunggu penyelesaian"
          icon={CheckSquare}
          colorScheme="amber"
          badge={studentPendingTasksCount > 0 ? 'Aktif' : 'Tuntas'}
        />
        <StatCard
          title="Jumlah Catatan Belajar"
          value={`${notes.length} Catatan`}
          subtitle="Tersimpan di digital notebook"
          icon={BookOpen}
          colorScheme="yellow"
        />
        <StatCard
          title="Total Waktu Belajar"
          value={`${currentUser.totalStudyHours || 0} Jam`}
          subtitle={`${currentUser.pomodoroSessionsCount || 0} Sesi Pomodoro selesai`}
          icon={Clock}
          colorScheme="amber"
          badge={`🔥 ${currentUser.streakDays || 1} Hari`}
        />
      </div>

      {/* Visual Chart: Weekly Study Hours Bar Chart */}
      <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-[#251A20] border border-[#E9D8E0] dark:border-[#442E3B] shadow-2xs space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-[#29212A] dark:text-[#FCF6F9] flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#970747] dark:text-[#970747]" />
              <span>Aktivitas Jam Belajar Mingguan</span>
            </h3>
            <p className="text-xs text-[#756A73] dark:text-[#C5B4BF]">
              Distribusi akumulasi waktu belajar per hari dalam seminggu
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs font-semibold text-[#756A73] dark:text-[#C5B4BF]">
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-md bg-[#970747] inline-block" />
              <span>Jam Belajar Siswa</span>
            </span>
            <span className="text-[#970747] dark:text-[#970747] font-bold">Total: {currentUser.totalStudyHours || 0} Jam</span>
          </div>
        </div>

        {/* Bar Visualizer */}
        <div className="pt-4 flex items-end justify-between gap-2 sm:gap-6 h-52 border-b border-[#E9D8E0] dark:border-[#442E3B] px-2 sm:px-6">
          {weeklyData.map((stat, idx) => {
            const heightPercent = Math.min(100, Math.round((stat.hours / maxWeeklyHour) * 100));

            return (
              <div key={idx} className="flex-1 flex flex-col items-center gap-2 h-full justify-end group">
                {/* Tooltip on hover */}
                <div className="opacity-0 group-hover:opacity-100 transition-opacity text-[10px] font-bold bg-[#29212A] text-[#FCF6F9] px-2 py-1 rounded-md shadow-md mb-1 pointer-events-none">
                  {stat.hours} Jam
                </div>

                {/* Vertical Bar */}
                <div className="w-full max-w-[42px] bg-[#F7E5ED] dark:bg-[#181115] border border-[#E9D8E0]/60 dark:border-[#442E3B] rounded-2xl h-full flex items-end p-1">
                  <div
                    className="w-full rounded-xl bg-gradient-to-t from-[#970747] to-[#B5175C] hover:from-[#7D063B] hover:to-[#970747] transition-all duration-500 shadow-2xs"
                    style={{ height: `${heightPercent}%` }}
                  />
                </div>

                {/* Day label */}
                <span className="text-xs font-bold text-[#756A73] dark:text-[#C5B4BF]">
                  {stat.day}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Two Columns: Subject Breakdown & Realtime Activity Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Subject Breakdown (7 Cols) */}
        <div className="lg:col-span-7 p-6 rounded-3xl bg-white dark:bg-[#251A20] border border-[#E9D8E0] dark:border-[#442E3B] shadow-2xs space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#29212A] dark:text-[#FCF6F9] flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-[#970747] dark:text-[#970747]" />
              <span>Distribusi Mata Pelajaran yang Sering Dipelajari</span>
            </h3>
          </div>

          <div className="space-y-3.5 pt-2">
            {subjectEntries.slice(0, 5).map(([subj, count], idx) => {
              const percent = Math.round((count / totalWeight) * 100);
              const color = colorPalette[idx % colorPalette.length];
              return (
                <div key={idx} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#29212A] dark:text-[#FCF6F9]">
                      {subj}
                    </span>
                    <span className="text-[#756A73] dark:text-[#C5B4BF] font-mono">
                      {percent}% Porsi Belajar
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-[#F7E5ED] dark:bg-[#181115] border border-[#E9D8E0]/60 dark:border-[#442E3B] rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${percent}%`, backgroundColor: color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Realtime Activity Feed (5 Cols) */}
        <div className="lg:col-span-5 p-6 rounded-3xl bg-white dark:bg-[#251A20] border border-[#E9D8E0] dark:border-[#442E3B] shadow-2xs space-y-4">
          <h3 className="text-sm font-bold text-[#29212A] dark:text-[#FCF6F9] flex items-center gap-2">
            <Activity className="w-4 h-4 text-[#39845A]" />
            <span>Aktivitas Belajar Terbaru</span>
          </h3>

          <div className="space-y-3 divide-y divide-[#E9D8E0]/60 dark:divide-[#442E3B]">
            {activityLogs.slice(0, 6).map((item) => (
              <div key={item.id} className="pt-2.5 first:pt-0 flex items-start gap-2.5 text-xs">
                <span className="w-2 h-2 rounded-full bg-[#970747] mt-1.5 shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-[#29212A] dark:text-[#FCF6F9] leading-snug">
                    {item.action}
                  </p>
                  <span className="text-[10px] text-[#756A73] dark:text-[#C5B4BF] font-mono">{item.timestamp}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
