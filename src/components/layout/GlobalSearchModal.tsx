import React, { useState, useEffect, useRef } from 'react';
import { Search, X, CheckSquare, BookOpen, Calendar, ArrowRight } from 'lucide-react';
import { useSchoolHub } from '../../context/SchoolHubContext';

export const GlobalSearchModal: React.FC = () => {
  const { isSearchOpen, setIsSearchOpen, tasks, notes, schedules, setActivePage, setSelectedTaskIdForDetail } = useSchoolHub();
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isSearchOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
    } else {
      setQuery('');
    }
  }, [isSearchOpen]);

  // Keyboard shortcut Ctrl+K or Cmd+K
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setIsSearchOpen(!isSearchOpen);
      } else if (e.key === 'Escape' && isSearchOpen) {
        setIsSearchOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSearchOpen, setIsSearchOpen]);

  if (!isSearchOpen) return null;

  const cleanQ = query.trim().toLowerCase();

  const matchingTasks = cleanQ
    ? tasks.filter(
        (t) =>
          t.title.toLowerCase().includes(cleanQ) ||
          t.subject.toLowerCase().includes(cleanQ) ||
          t.description.toLowerCase().includes(cleanQ)
      )
    : [];

  const matchingNotes = cleanQ
    ? notes.filter(
        (n) =>
          n.title.toLowerCase().includes(cleanQ) ||
          n.subject.toLowerCase().includes(cleanQ) ||
          n.content.toLowerCase().includes(cleanQ)
      )
    : [];

  const matchingSchedules = cleanQ
    ? schedules.filter(
        (s) =>
          s.subject.toLowerCase().includes(cleanQ) ||
          s.teacher.toLowerCase().includes(cleanQ) ||
          s.room.toLowerCase().includes(cleanQ) ||
          s.day.toLowerCase().includes(cleanQ)
      )
    : [];

  const totalResults = matchingTasks.length + matchingNotes.length + matchingSchedules.length;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-16 sm:pt-24 bg-[#29212A]/50 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white dark:bg-[#251A20] rounded-3xl max-w-2xl w-full shadow-2xl border border-[#E9D8E0] dark:border-[#442E3B] overflow-hidden transform animate-in zoom-in-95 duration-150 flex flex-col max-h-[80vh]">
        {/* Search Input Box */}
        <div className="p-4 border-b border-[#E9D8E0] dark:border-[#442E3B] flex items-center gap-3 bg-white dark:bg-[#181115]">
          <Search className="w-5 h-5 text-[#970747] dark:text-[#E2568D] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari tugas, catatan pelajaran, jadwal, atau guru..."
            className="flex-1 bg-transparent text-sm text-[#29212A] dark:text-[#FCF6F9] placeholder:text-[#756A73] dark:placeholder:text-[#C5B4BF] focus:outline-hidden"
          />
          {query && (
            <button
              onClick={() => setQuery('')}
              className="text-[#756A73] hover:text-[#29212A] dark:hover:text-[#FCF6F9] text-xs px-1.5 py-0.5 rounded-md"
            >
              Hapus
            </button>
          )}
          <button
            onClick={() => setIsSearchOpen(false)}
            className="text-[#756A73] hover:text-[#29212A] dark:hover:text-[#FCF6F9] p-1.5 rounded-xl hover:bg-[#F7E5ED]/50 dark:hover:bg-[#321C28] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Results Body */}
        <div className="p-4 overflow-y-auto space-y-5 flex-1 bg-white dark:bg-[#251A20]">
          {!cleanQ ? (
            <div className="py-8 text-center space-y-2">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-[#F7E5ED] dark:bg-[#321C28] text-[#970747] dark:text-[#E2568D] flex items-center justify-center">
                <Search className="w-6 h-6" />
              </div>
              <p className="text-sm font-bold text-[#29212A] dark:text-[#FCF6F9]">
                Pencarian Cepat SchoolHub
              </p>
              <p className="text-xs text-[#756A73] dark:text-[#C5B4BF] max-w-xs mx-auto">
                Ketik kata kunci nama tugas, materi catatan, jadwal harian, atau ruangan kelas.
              </p>
            </div>
          ) : totalResults === 0 ? (
            <div className="py-8 text-center text-xs text-[#756A73] dark:text-[#C5B4BF]">
              Tidak ada hasil yang cocok dengan &quot;{query}&quot;. Coba gunakan kata kunci lain.
            </div>
          ) : (
            <>
              {/* Tasks Results */}
              {matchingTasks.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#756A73] dark:text-[#C5B4BF] uppercase tracking-wider px-2">
                    <CheckSquare className="w-3.5 h-3.5 text-[#970747] dark:text-[#E2568D]" />
                    <span>Tugas ({matchingTasks.length})</span>
                  </div>
                  <div className="space-y-1">
                    {matchingTasks.map((task) => (
                      <div
                        key={task.id}
                        onClick={() => {
                          setSelectedTaskIdForDetail(task.id);
                          setActivePage('tugas');
                          setIsSearchOpen(false);
                        }}
                        className="p-3 rounded-2xl hover:bg-[#F7E5ED]/50 dark:hover:bg-[#321C28] cursor-pointer flex items-center justify-between group transition-colors border border-transparent hover:border-[#E9D8E0] dark:hover:border-[#442E3B]"
                      >
                        <div className="space-y-0.5">
                          <p className="text-xs font-bold text-[#29212A] dark:text-[#FCF6F9] group-hover:text-[#970747] dark:group-hover:text-[#E2568D] transition-colors">
                            {task.title}
                          </p>
                          <p className="text-[11px] text-[#756A73] dark:text-[#C5B4BF]">
                            {task.subject} &bull; Deadline:{' '}
                            {new Date(task.deadline).toLocaleDateString('id-ID', {
                              day: 'numeric',
                              month: 'short',
                            })}
                          </p>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[#756A73] group-hover:text-[#970747] transform group-hover:translate-x-1 transition-all" />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Notes Results */}
              {matchingNotes.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#756A73] dark:text-[#C5B4BF] uppercase tracking-wider px-2">
                    <BookOpen className="w-3.5 h-3.5 text-[#970747] dark:text-[#E2568D]" />
                    <span>Catatan Pelajaran ({matchingNotes.length})</span>
                  </div>
                  <div className="space-y-1">
                    {matchingNotes.map((note) => (
                      <div
                        key={note.id}
                        onClick={() => {
                          setActivePage('catatan');
                          setIsSearchOpen(false);
                        }}
                        className="p-3 rounded-2xl hover:bg-[#F7E5ED]/50 dark:hover:bg-[#321C28] cursor-pointer flex items-center justify-between group transition-colors border border-transparent hover:border-[#E9D8E0] dark:hover:border-[#442E3B]"
                      >
                        <div className="space-y-0.5 max-w-md">
                          <p className="text-xs font-bold text-[#29212A] dark:text-[#FCF6F9] group-hover:text-[#970747] dark:group-hover:text-[#E2568D] transition-colors">
                            {note.title}
                          </p>
                          <p className="text-[11px] text-[#756A73] dark:text-[#C5B4BF] truncate">
                            {note.subject} &bull; {note.content.substring(0, 70)}...
                          </p>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[#756A73] group-hover:text-[#970747] transform group-hover:translate-x-1 transition-all" />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Schedules Results */}
              {matchingSchedules.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#756A73] dark:text-[#C5B4BF] uppercase tracking-wider px-2">
                    <Calendar className="w-3.5 h-3.5 text-[#39845A] dark:text-[#4E9A6F]" />
                    <span>Jadwal Pelajaran ({matchingSchedules.length})</span>
                  </div>
                  <div className="space-y-1">
                    {matchingSchedules.map((sch) => (
                      <div
                        key={sch.id}
                        onClick={() => {
                          setActivePage('jadwal');
                          setIsSearchOpen(false);
                        }}
                        className="p-3 rounded-2xl hover:bg-[#F7E5ED]/50 dark:hover:bg-[#321C28] cursor-pointer flex items-center justify-between group transition-colors border border-transparent hover:border-[#E9D8E0] dark:hover:border-[#442E3B]"
                      >
                        <div className="space-y-0.5">
                          <p className="text-xs font-bold text-[#29212A] dark:text-[#FCF6F9] group-hover:text-[#39845A] transition-colors">
                            {sch.subject} ({sch.day})
                          </p>
                          <p className="text-[11px] text-[#756A73] dark:text-[#C5B4BF]">
                            {sch.startTime} - {sch.endTime} &bull; {sch.teacher} &bull; {sch.room}
                          </p>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[#756A73] group-hover:text-[#39845A] transform group-hover:translate-x-1 transition-all" />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer shortcuts info */}
        <div className="p-3 border-t border-[#E9D8E0] dark:border-[#442E3B] bg-[#FDF9FB] dark:bg-[#181115] text-[11px] text-[#756A73] dark:text-[#C5B4BF] flex items-center justify-between px-5">
          <span>Tekan <kbd className="px-1.5 py-0.5 bg-white dark:bg-[#251A20] border border-[#E9D8E0] dark:border-[#442E3B] rounded font-mono text-[10px] text-[#29212A] dark:text-[#FCF6F9]">Esc</kbd> untuk menutup</span>
          <span>SchoolHub SMKN 46 Jakarta &bull; Unified Search</span>
        </div>
      </div>
    </div>
  );
};
