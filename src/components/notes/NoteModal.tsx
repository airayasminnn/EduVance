import React, { useState, useEffect } from 'react';
import { X, BookOpen, FolderTree, AlignLeft, Pin } from 'lucide-react';
import { Note, NoteCategory } from '../../types';
import { useSchoolHub } from '../../context/SchoolHubContext';

interface NoteModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (note: Omit<Note, 'id' | 'createdAt' | 'updatedAt' | 'authorId' | 'authorName' | 'authorRole'>) => void;
  initialData?: Note | null;
}

export const NoteModal: React.FC<NoteModalProps> = ({
  isOpen,
  onClose,
  onSave,
  initialData,
}) => {
  const { categories, subjects } = useSchoolHub();

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [subject, setSubject] = useState(subjects[0] || 'Pemrograman Web');
  const [categoryId, setCategoryId] = useState(categories[0]?.id || '');
  const [isPinned, setIsPinned] = useState(false);

  useEffect(() => {
    if (initialData) {
      setTitle(initialData.title);
      setContent(initialData.content);
      setSubject(initialData.subject);
      setCategoryId(initialData.categoryId);
      setIsPinned(initialData.isPinned || false);
    } else {
      setTitle('');
      setContent('');
      setSubject(subjects[0] || 'Pemrograman Web');
      setCategoryId(categories[0]?.id || '');
      setIsPinned(false);
    }
  }, [initialData, isOpen, categories, subjects]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) {
      alert('Mohon isi judul dan konten catatan.');
      return;
    }

    const selectedCat = categories.find((c) => c.id === categoryId);
    const categoryName = selectedCat?.name || 'Catatan Pelajaran';
    const colorTag = selectedCat?.colorTag || 'amber';

    onSave({
      title: title.trim(),
      content: content.trim(),
      subject,
      categoryId,
      categoryName,
      colorTag,
      isPinned,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#29212A]/50 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white dark:bg-[#251A20] rounded-3xl max-w-xl w-full shadow-2xl border border-[#E9D8E0] dark:border-[#442E3B] p-6 sm:p-7 space-y-4 transform animate-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[#E9D8E0] dark:border-[#442E3B]">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-[#F7E5ED] dark:bg-[#321C28] text-[#970747] dark:text-[#970747] border border-[#E9D8E0] dark:border-[#442E3B]">
              <BookOpen className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-[#29212A] dark:text-[#FCF6F9]">
              {initialData ? 'Edit Catatan Belajar' : 'Tulis Catatan Pelajaran Baru'}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-xl text-[#756A73] hover:text-[#29212A] dark:hover:text-[#FCF6F9] hover:bg-[#F7E5ED] dark:hover:bg-[#321C28]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          {/* Judul Catatan */}
          <div className="space-y-1">
            <label className="font-bold text-[#29212A] dark:text-[#FCF6F9]">
              Judul Catatan <span className="text-[#C43D52]">*</span>
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Ringkasan Sintaks SQL JOIN & Subquery"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFFFFF] dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9] font-bold focus:outline-hidden focus:border-[#970747]"
            />
          </div>

          {/* Mata Pelajaran & Dynamic Kategori Selector */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="font-bold text-[#29212A] dark:text-[#FCF6F9] flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-[#970747] dark:text-[#970747]" />
                <span>Mata Pelajaran</span>
              </label>
              <select
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#FFFFFF] dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9] font-medium focus:outline-hidden focus:border-[#970747]"
              >
                {subjects.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="font-bold text-[#29212A] dark:text-[#FCF6F9] flex items-center gap-1.5">
                <FolderTree className="w-3.5 h-3.5 text-[#970747] dark:text-[#970747]" />
                <span>Pilih Kategori Catatan</span>
              </label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#FFFFFF] dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9] font-bold focus:outline-hidden focus:border-[#970747]"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Pin Toggle */}
          <div className="flex items-center gap-2 p-2.5 rounded-xl bg-[#F7E5ED] dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B]">
            <input
              type="checkbox"
              id="pinNoteModal"
              checked={isPinned}
              onChange={(e) => setIsPinned(e.target.checked)}
              className="w-4 h-4 rounded text-[#970747] focus:ring-[#970747] cursor-pointer"
            />
            <label htmlFor="pinNoteModal" className="font-bold text-[#29212A] dark:text-[#FCF6F9] flex items-center gap-1.5 cursor-pointer">
              <Pin className="w-3.5 h-3.5 text-[#970747] dark:text-[#970747]" />
              <span>Sematkan catatan ini di posisi teratas (Pin)</span>
            </label>
          </div>

          {/* Isi Catatan */}
          <div className="space-y-1">
            <label className="font-bold text-[#29212A] dark:text-[#FCF6F9] flex items-center gap-1.5">
              <AlignLeft className="w-3.5 h-3.5 text-[#756A73]" />
              <span>Isi Rangkuman / Catatan Pelajaran <span className="text-[#C43D52]">*</span></span>
            </label>
            <textarea
              rows={8}
              required
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Tuliskan materi pelajaran, rumus, poin pembahasan guru, atau catatan praktikum..."
              className="w-full p-3 rounded-2xl bg-[#FFFFFF] dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9] leading-relaxed resize-none font-mono text-xs focus:outline-hidden focus:border-[#970747]"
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
              className="px-5 py-2 rounded-xl bg-[#970747] hover:bg-[#7D063B] text-white font-bold shadow-xs active:scale-95 transition-all cursor-pointer"
            >
              {initialData ? 'Simpan Perubahan' : 'Simpan Catatan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
