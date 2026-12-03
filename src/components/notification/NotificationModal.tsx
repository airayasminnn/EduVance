import React, { useState } from 'react';
import {
  Bell,
  Clock,
  Calendar,
  AlertCircle,
  Megaphone,
  CheckCheck,
  Check,
  Trash2,
  X,
  CheckCircle2,
  BookOpen,
  ArrowRight,
} from 'lucide-react';
import { useSchoolHub } from '../../context/SchoolHubContext';
import { NotificationItem } from '../../types';

interface NotificationModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const formatNotifTimestamp = (ts: string): string => {
  const parsed = new Date(ts);
  if (Number.isNaN(parsed.getTime())) return ts;
  const diffMs = Date.now() - parsed.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return 'Baru saja';
  if (diffMin < 60) return `${diffMin} menit lalu`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours} jam lalu`;
  return parsed.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const formatDeadlineDateOnly = (deadline?: string): string => {
  if (!deadline) return '-';
  const parsed = new Date(deadline);
  if (Number.isNaN(parsed.getTime())) return deadline;
  return parsed.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
};

export const NotificationModal: React.FC<NotificationModalProps> = ({ isOpen, onClose }) => {
  const {
    notifications,
    markNotificationAsRead,
    markAllNotificationsAsRead,
    clearAllNotifications,
    setActivePage,
    setSelectedTaskIdForDetail,
  } = useSchoolHub();

  const [activeFilter, setActiveFilter] = useState<'all' | 'tasks' | 'schedule'>('all');

  if (!isOpen) return null;

  const isTaskNotification = (type: NotificationItem['type']) =>
    type === 'task_new' || type === 'task_updated' || type === 'deadline';

  const filteredNotifs = notifications.filter((item) => {
    if (activeFilter === 'all') return true;
    if (activeFilter === 'tasks') return isTaskNotification(item.type);
    return item.type === 'schedule';
  });

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const getNotifIcon = (type: NotificationItem['type']) => {
    switch (type) {
      case 'task_new':
      case 'task_updated':
        return <BookOpen className="w-4 h-4 text-[#970747]" />;
      case 'deadline':
        return <Clock className="w-4 h-4 text-[#C43D52]" />;
      case 'schedule':
        return <Calendar className="w-4 h-4 text-[#39845A]" />;
      case 'reminder':
        return <AlertCircle className="w-4 h-4 text-[#C58A24]" />;
      case 'announcement':
        return <Megaphone className="w-4 h-4 text-[#756A73]" />;
      default:
        return <Bell className="w-4 h-4 text-[#756A73]" />;
    }
  };

  const handleNotificationClick = (item: NotificationItem) => {
    markNotificationAsRead(item.id);
    if (isTaskNotification(item.type) || item.relatedId) {
      if (item.relatedId) {
        setSelectedTaskIdForDetail(item.relatedId);
      }
      setActivePage('tugas');
    } else if (item.type === 'schedule') {
      setActivePage('jadwal');
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-end p-4 pt-16 sm:p-6 bg-[#29212A]/50 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white dark:bg-[#251A20] rounded-3xl w-full max-w-md shadow-2xl border border-[#E9D8E0] dark:border-[#442E3B] overflow-hidden transform animate-in slide-in-from-top-4 duration-200 flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="p-4 px-5 border-b border-[#E9D8E0] dark:border-[#442E3B] flex items-center justify-between bg-[#FDF9FB] dark:bg-[#181115]">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-[#F7E5ED] dark:bg-[#321C28] text-[#970747] dark:text-[#E2568D]">
              <Bell className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#29212A] dark:text-[#FCF6F9] flex items-center gap-2">
                Notifikasi
                {unreadCount > 0 && (
                  <span className="text-[10px] bg-[#C43D52] text-white font-extrabold px-1.5 py-0.5 rounded-full">
                    {unreadCount} baru
                  </span>
                )}
              </h3>
              <p className="text-[11px] text-[#756A73] dark:text-[#C5B4BF]">
                Pemberitahuan tugas, jadwal &amp; info SMKN 46 Jakarta
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-[#756A73] hover:text-[#29212A] dark:hover:text-[#FCF6F9] hover:bg-[#F7E5ED]/50 dark:hover:bg-[#321C28] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Quick Filter tabs & actions */}
        <div className="p-2.5 px-4 bg-white dark:bg-[#251A20] border-b border-[#E9D8E0] dark:border-[#442E3B] flex items-center justify-between text-xs">
          <div className="flex gap-1">
            <button
              onClick={() => setActiveFilter('all')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                activeFilter === 'all'
                  ? 'bg-[#970747] text-white shadow-xs'
                  : 'text-[#756A73] dark:text-[#C5B4BF] hover:bg-[#F7E5ED]/50 dark:hover:bg-[#321C28]'
              }`}
            >
              Semua
            </button>
            <button
              onClick={() => setActiveFilter('tasks')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                activeFilter === 'tasks'
                  ? 'bg-[#970747] text-white shadow-xs'
                  : 'text-[#756A73] dark:text-[#C5B4BF] hover:bg-[#F7E5ED]/50 dark:hover:bg-[#321C28]'
              }`}
            >
              Tugas
            </button>
            <button
              onClick={() => setActiveFilter('schedule')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                activeFilter === 'schedule'
                  ? 'bg-[#970747] text-white shadow-xs'
                  : 'text-[#756A73] dark:text-[#C5B4BF] hover:bg-[#F7E5ED]/50 dark:hover:bg-[#321C28]'
              }`}
            >
              Jadwal
            </button>
          </div>

          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <button
                onClick={markAllNotificationsAsRead}
                className="text-[11px] font-semibold text-[#970747] dark:text-[#E2568D] hover:underline flex items-center gap-1 cursor-pointer"
                title="Tandai semua telah dibaca"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Tandai Dibaca</span>
              </button>
            )}
            {notifications.length > 0 && (
              <button
                onClick={clearAllNotifications}
                className="text-[11px] font-semibold text-[#756A73] hover:text-[#C43D52] transition-colors p-1 cursor-pointer"
                title="Bersihkan notifikasi"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Notifications list */}
        <div className="p-3 overflow-y-auto space-y-2.5 flex-1">
          {filteredNotifs.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <CheckCircle2 className="w-10 h-10 text-[#39845A] mx-auto opacity-70" />
              <p className="text-xs font-bold text-[#29212A] dark:text-[#FCF6F9]">
                Tidak ada notifikasi baru!
              </p>
              <p className="text-[11px] text-[#756A73] dark:text-[#C5B4BF]">
                Semua tugas dan jadwalmu terpantau rapi.
              </p>
            </div>
          ) : (
            filteredNotifs.map((item) => {
              const hasTaskMeta = Boolean(item.taskTitle || item.subject);
              return (
                <div
                  key={item.id}
                  onClick={() => handleNotificationClick(item)}
                  className={`rounded-2xl p-3 border transition-all cursor-pointer flex items-start gap-3 ${
                    !item.isRead
                      ? 'bg-[#F7E5ED]/45 dark:bg-[#321C28]/70 border-[#970747]/30 dark:border-[#970747]/50 hover:bg-[#F7E5ED]/70'
                      : 'bg-white dark:bg-[#181115] border-[#E9D8E0] dark:border-[#442E3B] hover:bg-[#F7E5ED]/25 dark:hover:bg-[#321C28]/40'
                  }`}
                >
                  <div className="p-2 rounded-xl bg-white dark:bg-[#251A20] shadow-xs border border-[#E9D8E0] dark:border-[#442E3B] mt-0.5 shrink-0">
                    {getNotifIcon(item.type)}
                  </div>
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <p
                        className={`text-xs font-extrabold ${
                          !item.isRead
                            ? 'text-[#970747] dark:text-[#E2568D]'
                            : 'text-[#29212A] dark:text-[#FCF6F9]'
                        }`}
                      >
                        {item.title}
                      </p>
                      <span className="text-[10px] text-[#756A73] dark:text-[#C5B4BF] shrink-0">
                        {formatNotifTimestamp(item.timestamp)}
                      </span>
                    </div>

                    {hasTaskMeta ? (
                      <div className="text-[11px] text-[#29212A] dark:text-[#FCF6F9] space-y-0.5 leading-snug">
                        <p className="text-[#756A73] dark:text-[#C5B4BF]">
                          {item.teacherName ? `${item.teacherName} telah memberikan tugas baru.` : 'Guru telah memberikan tugas baru.'}
                        </p>
                        {item.subject && (
                          <p>
                            <span className="font-semibold text-[#756A73] dark:text-[#C5B4BF]">Mata Pelajaran:</span>{' '}
                            <span className="font-bold text-[#970747] dark:text-[#E2568D]">{item.subject}</span>
                          </p>
                        )}
                        {item.taskTitle && (
                          <p>
                            <span className="font-semibold text-[#756A73] dark:text-[#C5B4BF]">Judul:</span>{' '}
                            <span className="font-bold">{item.taskTitle}</span>
                          </p>
                        )}
                        {item.deadline && (
                          <p>
                            <span className="font-semibold text-[#756A73] dark:text-[#C5B4BF]">Deadline:</span>{' '}
                            <span className="font-semibold">{formatDeadlineDateOnly(item.deadline)}</span>
                          </p>
                        )}
                      </div>
                    ) : (
                      <p className="text-[11px] text-[#756A73] dark:text-[#C5B4BF] leading-relaxed whitespace-pre-line">
                        {item.message}
                      </p>
                    )}

                    <div className="pt-1 flex items-center justify-between gap-2">
                      {(isTaskNotification(item.type) || item.relatedId) && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#970747] dark:text-[#E2568D] hover:underline">
                          <span>Klik untuk melihat detail tugas</span>
                          <ArrowRight className="w-3 h-3" />
                        </span>
                      )}

                      {!item.isRead && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            markNotificationAsRead(item.id);
                          }}
                          className="ml-auto inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-lg bg-white dark:bg-[#251A20] border border-[#E9D8E0] dark:border-[#442E3B] text-[#756A73] hover:text-[#970747] dark:text-[#C5B4BF] cursor-pointer"
                          title="Tandai sudah dibaca"
                        >
                          <Check className="w-3 h-3" />
                          <span>Tandai dibaca</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
