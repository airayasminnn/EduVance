import React, { useState } from 'react';
import {
  Bell,
  Clock,
  Calendar,
  AlertCircle,
  Megaphone,
  CheckCheck,
  Trash2,
  X,
  CheckCircle2,
} from 'lucide-react';
import { useSchoolHub } from '../../context/SchoolHubContext';

interface NotificationModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const NotificationModal: React.FC<NotificationModalProps> = ({ isOpen, onClose }) => {
  const {
    notifications,
    markNotificationAsRead,
    markAllNotificationsAsRead,
    clearAllNotifications,
    setActivePage,
  } = useSchoolHub();

  const [activeFilter, setActiveFilter] = useState<'all' | 'deadline' | 'schedule' | 'reminder'>('all');

  if (!isOpen) return null;

  const filteredNotifs = notifications.filter((item) => {
    if (activeFilter === 'all') return true;
    return item.type === activeFilter;
  });

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const getNotifIcon = (type: string) => {
    switch (type) {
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
              <p className="text-[11px] text-[#756A73] dark:text-[#C5B4BF]">Pemberitahuan tugas, jadwal &amp; info SMKN 46 Jakarta</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-[#756A73] hover:text-[#29212A] dark:hover:text-[#FCF6F9] hover:bg-[#F7E5ED]/50 dark:hover:bg-[#321C28] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Quick Filter tabs & actions */}
        <div className="p-2.5 px-4 bg-white dark:bg-[#251A20] border-b border-[#E9D8E0] dark:border-[#442E3B] flex items-center justify-between text-xs">
          <div className="flex gap-1">
            <button
              onClick={() => setActiveFilter('all')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                activeFilter === 'all'
                  ? 'bg-[#970747] text-white shadow-xs'
                  : 'text-[#756A73] dark:text-[#C5B4BF] hover:bg-[#F7E5ED]/50 dark:hover:bg-[#321C28]'
              }`}
            >
              Semua
            </button>
            <button
              onClick={() => setActiveFilter('deadline')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                activeFilter === 'deadline'
                  ? 'bg-[#970747] text-white shadow-xs'
                  : 'text-[#756A73] dark:text-[#C5B4BF] hover:bg-[#F7E5ED]/50 dark:hover:bg-[#321C28]'
              }`}
            >
              Tugas
            </button>
            <button
              onClick={() => setActiveFilter('schedule')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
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
                className="text-[11px] font-semibold text-[#970747] dark:text-[#E2568D] hover:underline flex items-center gap-1"
                title="Tandai semua telah dibaca"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Tandai Dibaca</span>
              </button>
            )}
            {notifications.length > 0 && (
              <button
                onClick={clearAllNotifications}
                className="text-[11px] font-semibold text-[#756A73] hover:text-[#C43D52] transition-colors p-1"
                title="Bersihkan notifikasi"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Notifications list */}
        <div className="p-3 overflow-y-auto space-y-2 flex-1 divide-y divide-[#E9D8E0]/70 dark:divide-[#442E3B]">
          {filteredNotifs.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <CheckCircle2 className="w-10 h-10 text-[#39845A] mx-auto opacity-70" />
              <p className="text-xs font-bold text-[#29212A] dark:text-[#FCF6F9]">
                Tidak ada notifikasi baru!
              </p>
              <p className="text-[11px] text-[#756A73] dark:text-[#C5B4BF]">Semua tugas dan jadwalmu terpantau rapi.</p>
            </div>
          ) : (
            filteredNotifs.map((item) => (
              <div
                key={item.id}
                onClick={() => {
                  markNotificationAsRead(item.id);
                  if (item.type === 'deadline') setActivePage('tugas');
                  else if (item.type === 'schedule') setActivePage('jadwal');
                  onClose();
                }}
                className={`pt-2.5 first:pt-0 pb-1 rounded-2xl p-2.5 transition-all cursor-pointer hover:bg-[#F7E5ED]/30 dark:hover:bg-[#321C28]/60 flex items-start gap-3 ${
                  !item.isRead ? 'bg-[#F7E5ED]/20 dark:bg-[#321C28]/40' : ''
                }`}
              >
                <div className="p-2 rounded-xl bg-white dark:bg-[#181115] shadow-xs border border-[#E9D8E0] dark:border-[#442E3B] mt-0.5">
                  {getNotifIcon(item.type)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-1">
                    <p className={`text-xs font-bold ${!item.isRead ? 'text-[#970747] dark:text-[#E2568D]' : 'text-[#29212A] dark:text-[#FCF6F9]'}`}>
                      {item.title}
                    </p>
                    <span className="text-[10px] text-[#756A73] dark:text-[#C5B4BF] shrink-0">
                      {item.timestamp}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#756A73] dark:text-[#C5B4BF] mt-0.5 leading-relaxed line-clamp-2">
                    {item.message}
                  </p>
                </div>
                {!item.isRead && (
                  <span className="w-2 h-2 rounded-full bg-[#970747] dark:bg-[#E2568D] shrink-0 mt-2" />
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
