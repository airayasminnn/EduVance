import React, { useState } from 'react';
import {
  BookOpen,
  Plus,
  Search,
  Pin,
  Tag,
  Edit2,
  Trash2,
  Copy,
  Check,
  Calendar,
  FolderTree,
  Eye,
  X,
  Layers,
  FileText,
  CheckSquare,
} from 'lucide-react';
import { useSchoolHub } from '../../context/SchoolHubContext';
import { Note, NoteCategory } from '../../types';
import { NoteModal } from './NoteModal';
import { Pagination } from '../common/Pagination';
import { MultideleteBar } from '../common/MultideleteBar';

export const NotesPage: React.FC = () => {
  const {
    currentUser,
    notes,
    categories,
    subjects,
    addNote,
    updateNote,
    deleteNote,
    deleteMultipleNotes,
    togglePinNote,
    addCategory,
    updateCategory,
    deleteCategory,
    requestConfirm,
    showToast,
  } = useSchoolHub();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [selectedSubject, setSelectedSubject] = useState<string>('all');

  // Multi-delete and pagination states
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [selectedNoteIds, setSelectedNoteIds] = useState<string[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const handleEnterSelectionMode = () => {
    setIsSelectionMode(true);
    setSelectedNoteIds([]);
  };

  const handleExitSelectionMode = () => {
    setIsSelectionMode(false);
    setSelectedNoteIds([]);
  };

  const handleSearchChange = (q: string) => {
    setSearchQuery(q);
    setCurrentPage(1);
    setSelectedNoteIds([]);
  };

  const handleCategoryFilterChange = (catId: string) => {
    setSelectedCategoryId(catId);
    setCurrentPage(1);
    setSelectedNoteIds([]);
  };

  const handleSubjectFilterChange = (subj: string) => {
    setSelectedSubject(subj);
    setCurrentPage(1);
    setSelectedNoteIds([]);
  };

  const canModifyNote = (note: Note) =>
    currentUser.role === 'admin' || note.authorId === currentUser.id;

  const handleToggleSelectNote = (id: string) => {
    const target = notes.find((n) => n.id === id);
    if (!target) return;
    if (!canModifyNote(target)) {
      showToast('Catatan milik pengguna lain tidak dapat dipilih untuk dihapus.', 'warning');
      return;
    }
    setSelectedNoteIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSelectAllNotes = (pageNotes: Note[]) => {
    const selectable = pageNotes.filter(canModifyNote).map((n) => n.id);
    if (selectable.length === 0) {
      showToast('Tidak ada catatan milik Anda di halaman ini yang dapat dipilih.', 'info');
      return;
    }
    const allSelected = selectable.every((id) => selectedNoteIds.includes(id));
    if (allSelected) {
      setSelectedNoteIds((prev) => prev.filter((id) => !selectable.includes(id)));
    } else {
      setSelectedNoteIds((prev) => Array.from(new Set([...prev, ...selectable])));
    }
  };

  const handleMultideleteNotes = () => {
    if (selectedNoteIds.length === 0) return;
    const idsToDelete = [...selectedNoteIds];
    requestConfirm({
      title: 'Hapus Banyak Catatan Belajar',
      message: `Apakah Anda yakin ingin menghapus ${idsToDelete.length} catatan belajar yang dipilih? Tindakan ini tidak dapat dibatalkan.`,
      confirmLabel: `Ya, Hapus (${idsToDelete.length} Catatan)`,
      isDestructive: true,
      onConfirm: async () => {
        const ok = await deleteMultipleNotes(idsToDelete);
        if (ok) {
          if (selectedDetailNote && idsToDelete.includes(selectedDetailNote.id)) {
            setSelectedDetailNote(null);
          }
          setSelectedNoteIds([]);
          setIsSelectionMode(false);
        }
      },
    });
  };

  React.useEffect(() => {
    const validOwned = new Set(notes.filter(canModifyNote).map((n) => n.id));
    setSelectedNoteIds((prev) => {
      const next = prev.filter((id) => validOwned.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, [notes, currentUser.id, currentUser.role]);

  // Modals state
  const [isNoteModalOpen, setIsNoteModalOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<Note | null>(null);
  const [selectedDetailNote, setSelectedDetailNote] = useState<Note | null>(null);

  // Category Manager Modal state
  const [isCategoryManagerOpen, setIsCategoryManagerOpen] = useState(false);
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [catNameInput, setCatNameInput] = useState('');
  const [catColorInput, setCatColorInput] = useState('amber');
  const [catDescInput, setCatDescInput] = useState('');

  const [copiedNoteId, setCopiedNoteId] = useState<string | null>(null);

  const handleCopy = (note: Note, e?: React.MouseEvent) => {
    e?.stopPropagation();
    navigator.clipboard.writeText(`${note.title}\n\nMata Pelajaran: ${note.subject}\nKategori: ${note.categoryName}\n\n${note.content}`);
    setCopiedNoteId(note.id);
    showToast('Isi catatan berhasil disalin ke clipboard!', 'success');
    setTimeout(() => setCopiedNoteId(null), 2000);
  };

  const handleEditNote = (note: Note, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setEditingNote(note);
    setIsNoteModalOpen(true);
  };

  const handleDeleteNote = (note: Note, e?: React.MouseEvent) => {
    e?.stopPropagation();
    requestConfirm({
      title: 'Hapus Catatan Belajar?',
      message: `Apakah Anda yakin ingin menghapus catatan "${note.title}"?`,
      confirmLabel: 'Hapus Catatan',
      isDestructive: true,
      onConfirm: async () => {
        const ok = await deleteNote(note.id);
        if (ok && selectedDetailNote?.id === note.id) {
          setSelectedDetailNote(null);
        }
      },
    });
  };

  // Category Management Handlers
  const handleSaveCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!catNameInput.trim()) return;

    if (editingCatId) {
      updateCategory(editingCatId, catNameInput.trim(), catColorInput, catDescInput.trim());
    } else {
      addCategory({
        name: catNameInput.trim(),
        colorTag: catColorInput,
        description: catDescInput.trim(),
      });
    }

    setEditingCatId(null);
    setCatNameInput('');
    setCatDescInput('');
  };

  const handleStartEditCategory = (cat: NoteCategory) => {
    setEditingCatId(cat.id);
    setCatNameInput(cat.name);
    setCatColorInput(cat.colorTag);
    setCatDescInput(cat.description || '');
  };

  const handleDeleteCategory = (cat: NoteCategory) => {
    requestConfirm({
      title: 'Hapus Kategori Catatan?',
      message: `Hapus kategori "${cat.name}"? Catatan di dalamnya akan dialihkan ke kategori umum.`,
      confirmLabel: 'Hapus Kategori',
      isDestructive: true,
      onConfirm: () => deleteCategory(cat.id),
    });
  };

  // Filter & sort logic (Pinned first, then newest updatedAt)
  const filteredNotes = notes
    .filter((note) => {
      if (selectedCategoryId !== 'all' && note.categoryId !== selectedCategoryId) return false;
      if (selectedSubject !== 'all' && note.subject !== selectedSubject) return false;
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        return (
          note.title.toLowerCase().includes(q) ||
          note.content.toLowerCase().includes(q) ||
          note.subject.toLowerCase().includes(q) ||
          note.categoryName.toLowerCase().includes(q)
        );
      }
      return true;
    })
    .sort((a, b) => {
      if (a.isPinned && !b.isPinned) return -1;
      if (!a.isPinned && b.isPinned) return 1;
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });

  const totalPages = Math.ceil(filteredNotes.length / pageSize) || 1;
  React.useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const paginatedNotes = filteredNotes.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  const getCategoryColorClass = (colorTag: string) => {
    switch (colorTag) {
      case 'amber':
      case 'yellow':
        return 'bg-[#F7E5ED] text-[#970747] dark:bg-[#321C28] dark:text-[#970747] border-[#E9D8E0] dark:border-[#442E3B]';
      case 'emerald':
        return 'bg-[#EAF5EF] text-[#39845A] dark:bg-[#1E3326] dark:text-[#39845A] border-[#39845A]/30';
      case 'rose':
        return 'bg-[#FDECEF] text-[#C43D52] dark:bg-[#381B23] dark:text-[#D45468] border-[#C43D52]/30';
      default:
        return 'bg-[#F7E5ED] text-[#970747] dark:bg-[#181115] dark:text-[#970747] border-[#E9D8E0] dark:border-[#442E3B]';
    }
  };

  return (
    <div className="space-y-6 sm:space-y-8 animate-in fade-in duration-200">
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-[#970747] dark:text-[#970747] uppercase tracking-wider mb-1">
            <BookOpen className="w-4 h-4" />
            <span>Digital Notebook</span>
          </div>
          <h2 className="text-2xl font-black text-[#29212A] dark:text-[#FCF6F9] tracking-tight">
            Catatan Belajar Pelajaran
          </h2>
          <p className="text-xs text-[#756A73] dark:text-[#C5B4BF]">
            Daftar rangkuman, rumus, dan materi interaktif dalam format tabel rapi. Klik baris untuk membuka detail.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          {/* Button Multidelete */}
          <button
            type="button"
            onClick={isSelectionMode ? handleExitSelectionMode : handleEnterSelectionMode}
            aria-pressed={isSelectionMode}
            className={`px-4 py-2.5 rounded-2xl font-bold text-xs flex items-center gap-2 transition-all cursor-pointer shadow-2xs active:scale-95 ${
              isSelectionMode
                ? 'bg-[#29212A] hover:bg-[#181115] text-white border border-[#29212A]'
                : 'bg-white dark:bg-[#251A20] text-[#970747] dark:text-[#E2568D] border border-[#970747]/40 hover:bg-[#F7E5ED] dark:hover:bg-[#321C28]'
            }`}
          >
            {isSelectionMode ? (
              <>
                <X className="w-4 h-4" />
                <span>Batal Multidelete</span>
              </>
            ) : (
              <>
                <CheckSquare className="w-4 h-4" />
                <span>Multidelete</span>
              </>
            )}
          </button>

          {/* Button Kelola Kategori */}
          <button
            type="button"
            onClick={() => setIsCategoryManagerOpen(true)}
            className="px-4 py-2.5 rounded-2xl bg-[#F7E5ED] dark:bg-[#181115] text-[#29212A] dark:text-[#FCF6F9] border border-[#E9D8E0] dark:border-[#442E3B] hover:bg-[#F7E5ED] dark:hover:bg-[#321C28] font-bold text-xs flex items-center gap-2 transition-all cursor-pointer shadow-2xs"
          >
            <FolderTree className="w-4 h-4 text-[#970747] dark:text-[#970747]" />
            <span>Kelola Kategori</span>
          </button>

          {/* Button Tambah Catatan */}
          <button
            type="button"
            onClick={() => {
              setEditingNote(null);
              setIsNoteModalOpen(true);
            }}
            className="px-4 py-2.5 rounded-2xl bg-[#970747] hover:bg-[#7D063B] text-white font-bold text-xs shadow-xs flex items-center gap-2 active:scale-95 transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Buat Catatan</span>
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="p-4 rounded-3xl bg-white dark:bg-[#251A20] border border-[#E9D8E0] dark:border-[#442E3B] shadow-2xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        {/* Search */}
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-[#756A73] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => handleSearchChange(e.target.value)}
            placeholder="Cari judul catatan, isi rangkuman, kata kunci..."
            className="w-full pl-9 pr-9 py-2 rounded-xl bg-[#FFFFFF] dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-xs text-[#29212A] dark:text-[#FCF6F9] placeholder:text-[#756A73] focus:outline-hidden focus:border-[#970747]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => handleSearchChange('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#756A73] hover:text-[#29212A] dark:hover:text-[#FCF6F9] cursor-pointer"
              title="Hapus pencarian"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Dynamic Category Filter */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="flex items-center gap-1.5">
            <FolderTree className="w-3.5 h-3.5 text-[#756A73]" />
            <span className="font-semibold text-[#756A73] dark:text-[#C5B4BF]">Kategori:</span>
            <select
              value={selectedCategoryId}
              onChange={(e) => handleCategoryFilterChange(e.target.value)}
              className="px-3 py-1.5 rounded-xl bg-[#FFFFFF] dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9] font-bold focus:outline-hidden focus:border-[#970747]"
            >
              <option value="all">Semua Kategori ({categories.length})</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {/* Subject Filter */}
          <div className="flex items-center gap-1.5">
            <Tag className="w-3.5 h-3.5 text-[#756A73]" />
            <span className="font-semibold text-[#756A73] dark:text-[#C5B4BF]">Mapel:</span>
            <select
              value={selectedSubject}
              onChange={(e) => handleSubjectFilterChange(e.target.value)}
              className="px-3 py-1.5 rounded-xl bg-[#FFFFFF] dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9] font-medium focus:outline-hidden focus:border-[#970747]"
            >
              <option value="all">Semua Mapel</option>
              {subjects.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Multidelete Action Bar for Notes (Visible when Selection Mode active) */}
      {isSelectionMode && (
        <MultideleteBar
          selectedCount={selectedNoteIds.length}
          totalSelectableCount={paginatedNotes.filter(canModifyNote).length}
          allSelectableSelected={
            paginatedNotes.filter(canModifyNote).length > 0 &&
            paginatedNotes.filter(canModifyNote).every((n) => selectedNoteIds.includes(n.id))
          }
          onToggleSelectAll={() => handleSelectAllNotes(paginatedNotes)}
          onClearSelection={() => setSelectedNoteIds([])}
          onCancelMode={handleExitSelectionMode}
          cancelLabel="Batal"
          onDeleteSelected={handleMultideleteNotes}
          itemLabel="Catatan"
          showSelectAllCheckbox
        />
      )}

      {/* TABLE ROW VIEW FOR NOTES */}
      <div className="overflow-x-auto rounded-3xl border border-[#E9D8E0] dark:border-[#442E3B] bg-white dark:bg-[#251A20] shadow-2xs">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#F7E5ED] dark:bg-[#181115] text-[#756A73] dark:text-[#C5B4BF] border-b border-[#E9D8E0] dark:border-[#442E3B] uppercase font-mono text-[10px]">
            <tr>
              {isSelectionMode && (
                <th className="py-3.5 px-4 w-10 text-center">
                  <input
                    type="checkbox"
                    aria-label="Pilih Semua Catatan di Halaman Ini"
                    disabled={paginatedNotes.filter(canModifyNote).length === 0}
                    checked={
                      paginatedNotes.filter(canModifyNote).length > 0 &&
                      paginatedNotes.filter(canModifyNote).every((n) => selectedNoteIds.includes(n.id))
                    }
                    onChange={() => handleSelectAllNotes(paginatedNotes)}
                    className="w-4 h-4 rounded text-[#970747] focus:ring-[#970747] border-[#E9D8E0] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  />
                </th>
              )}
              <th className="py-3.5 px-5">Judul Catatan</th>
              <th className="py-3.5 px-5">Mata Pelajaran</th>
              <th className="py-3.5 px-5">Kategori</th>
              <th className="py-3.5 px-5">Tanggal Diperbarui</th>
              <th className="py-3.5 px-5 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E9D8E0]/60 dark:divide-[#442E3B]">
            {paginatedNotes.length === 0 ? (
              <tr>
                <td colSpan={isSelectionMode ? 6 : 5} className="py-12 text-center text-[#756A73] dark:text-[#C5B4BF]">
                  <BookOpen className="w-8 h-8 text-[#E9D8E0] dark:text-[#442E3B] mx-auto mb-2" />
                  <p className="font-bold text-[#29212A] dark:text-[#FCF6F9]">Belum ada catatan ditemukan</p>
                  <p className="text-xs text-[#756A73] dark:text-[#C5B4BF] mt-1">Coba sesuaikan kata kunci atau buat catatan baru.</p>
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => handleSearchChange('')}
                      className="mt-2 text-xs font-bold text-[#970747] hover:underline cursor-pointer"
                    >
                      Reset Pencarian
                    </button>
                  )}
                </td>
              </tr>
            ) : (
              paginatedNotes.map((note) => {
                const catColorStyle = getCategoryColorClass(note.colorTag);
                const isSelected = selectedNoteIds.includes(note.id);
                const isOwned = canModifyNote(note);
                return (
                  <tr
                    key={note.id}
                    onClick={() => {
                      if (isSelectionMode) {
                        handleToggleSelectNote(note.id);
                      } else {
                        setSelectedDetailNote(note);
                      }
                    }}
                    className={`cursor-pointer transition-colors group ${
                      isSelected
                        ? 'bg-[#F7E5ED]/80 dark:bg-[#321C28]/80'
                        : 'hover:bg-[#F7E5ED]/60 dark:hover:bg-[#321C28]'
                    }`}
                  >
                    {isSelectionMode && (
                      <td className="py-3.5 px-4 text-center" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          aria-label={`Pilih catatan ${note.title}`}
                          disabled={!isOwned}
                          checked={isSelected}
                          onChange={() => handleToggleSelectNote(note.id)}
                          className="w-4 h-4 rounded text-[#970747] focus:ring-[#970747] border-[#E9D8E0] cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                          title={
                            isOwned
                              ? 'Pilih catatan'
                              : 'Catatan milik pengguna lain tidak dapat dihapus'
                          }
                        />
                      </td>
                    )}
                    {/* Judul */}
                    <td className="py-3.5 px-5 font-bold text-[#29212A] dark:text-[#FCF6F9]">
                      <div className="flex items-center gap-2.5">
                        {note.isPinned && (
                          <span title="Disematkan di atas">
                            <Pin className="w-3.5 h-3.5 text-[#970747] dark:text-[#970747] fill-current shrink-0" />
                          </span>
                        )}
                        <span className="group-hover:text-[#970747] dark:group-hover:text-[#970747] transition-colors">
                          {note.title}
                        </span>
                      </div>
                    </td>

                    {/* Mata Pelajaran */}
                    <td className="py-3.5 px-5 font-semibold text-[#970747] dark:text-[#970747]">
                      {note.subject}
                    </td>

                    {/* Kategori */}
                    <td className="py-3.5 px-5">
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${catColorStyle}`}>
                        {note.categoryName}
                      </span>
                    </td>

                    {/* Tanggal */}
                    <td className="py-3.5 px-5 font-mono text-[#756A73] dark:text-[#C5B4BF]">
                      {new Date(note.updatedAt).toLocaleDateString('id-ID', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </td>

                    {/* Aksi */}
                    <td className="py-3.5 px-5 text-right space-x-1" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={(e) => handleCopy(note, e)}
                        className="p-1.5 rounded-lg text-[#756A73] hover:text-[#970747] hover:bg-[#F7E5ED] dark:hover:bg-[#321C28] transition-colors cursor-pointer"
                        title="Salin Isi Catatan"
                      >
                        {copiedNoteId === note.id ? (
                          <Check className="w-3.5 h-3.5 text-[#39845A]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        onClick={() => togglePinNote(note.id)}
                        className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                          note.isPinned ? 'text-[#970747] dark:text-[#970747]' : 'text-[#756A73] hover:text-[#970747]'
                        }`}
                        title={note.isPinned ? 'Lepas Pin' : 'Sematkan Pin'}
                      >
                        <Pin className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={(e) => handleEditNote(note, e)}
                        className="p-1.5 rounded-lg text-[#756A73] hover:text-[#970747] hover:bg-[#F7E5ED] dark:hover:bg-[#321C28] transition-colors cursor-pointer"
                        title="Edit Catatan"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={(e) => handleDeleteNote(note, e)}
                        className="p-1.5 rounded-lg text-[#756A73] hover:text-[#C43D52] hover:bg-[#FDECEF] dark:hover:bg-[#381B23] transition-colors cursor-pointer"
                        title="Hapus Catatan"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>

        {/* Pagination Controls */}
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          totalItems={filteredNotes.length}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setCurrentPage(1);
          }}
          itemName="catatan"
        />
      </div>

      {/* DETAIL MODAL (OPENED UPON ROW CLICK) */}
      {selectedDetailNote && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#29212A]/50 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white dark:bg-[#251A20] rounded-3xl max-w-2xl w-full shadow-2xl border border-[#E9D8E0] dark:border-[#442E3B] p-6 sm:p-8 space-y-5 transform animate-in zoom-in-95 duration-200 max-h-[90vh] overflow-y-auto relative">
            {/* Close Button */}
            <button
              onClick={() => setSelectedDetailNote(null)}
              className="absolute top-5 right-5 p-2 rounded-xl text-[#756A73] hover:text-[#29212A] dark:hover:text-[#FCF6F9] hover:bg-[#F7E5ED] dark:hover:bg-[#321C28] transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Meta Tags Header */}
            <div className="flex flex-wrap items-center gap-2 pr-8">
              <span className="px-3 py-1 rounded-xl text-xs font-bold bg-[#F7E5ED] dark:bg-[#181115] text-[#970747] dark:text-[#970747] border border-[#E9D8E0] dark:border-[#442E3B]">
                {selectedDetailNote.subject}
              </span>
              <span className={`px-3 py-1 rounded-xl text-xs font-bold border ${getCategoryColorClass(selectedDetailNote.colorTag)}`}>
                {selectedDetailNote.categoryName}
              </span>
              {selectedDetailNote.isPinned && (
                <span className="px-2.5 py-1 rounded-xl text-xs font-bold bg-[#F7E5ED] text-[#970747] dark:bg-[#321C28] dark:text-[#970747] border border-[#E9D8E0] flex items-center gap-1">
                  <Pin className="w-3 h-3 fill-current" />
                  <span>Disematkan</span>
                </span>
              )}
            </div>

            {/* Judul Catatan */}
            <h3 className="text-xl sm:text-2xl font-black text-[#29212A] dark:text-[#FCF6F9] leading-snug">
              {selectedDetailNote.title}
            </h3>

            {/* Isi Catatan Card */}
            <div className="p-4 sm:p-5 rounded-2xl bg-[#FFFFFF] dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-xs sm:text-sm text-[#29212A] dark:text-[#FCF6F9] leading-relaxed font-sans whitespace-pre-line shadow-2xs">
              {selectedDetailNote.content}
            </div>

            {/* Dates & Author Info */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-[#756A73] dark:text-[#C5B4BF] pt-2 border-t border-[#E9D8E0] dark:border-[#442E3B]">
              <div className="space-y-0.5">
                <span className="font-bold text-[#29212A] dark:text-[#FCF6F9]">Tanggal Dibuat:</span>
                <p className="font-mono text-[#29212A] dark:text-[#FCF6F9]">
                  {new Date(selectedDetailNote.createdAt).toLocaleString('id-ID', {
                    dateStyle: 'full',
                    timeStyle: 'short',
                  })} WIB
                </p>
              </div>

              <div className="space-y-0.5">
                <span className="font-bold text-[#29212A] dark:text-[#FCF6F9]">Tanggal Diperbarui:</span>
                <p className="font-mono text-[#29212A] dark:text-[#FCF6F9]">
                  {new Date(selectedDetailNote.updatedAt).toLocaleString('id-ID', {
                    dateStyle: 'full',
                    timeStyle: 'short',
                  })} WIB
                </p>
              </div>
            </div>

            {/* Actions Bar */}
            <div className="flex items-center justify-between pt-3 border-t border-[#E9D8E0] dark:border-[#442E3B]">
              <button
                onClick={() => handleCopy(selectedDetailNote)}
                className="px-4 py-2 rounded-xl bg-[#F7E5ED] dark:bg-[#181115] hover:bg-[#F7E5ED] dark:hover:bg-[#321C28] text-[#29212A] dark:text-[#FCF6F9] border border-[#E9D8E0] dark:border-[#442E3B] font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Salin Teks Catatan</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    setEditingNote(selectedDetailNote);
                    setSelectedDetailNote(null);
                    setIsNoteModalOpen(true);
                  }}
                  className="px-4 py-2 rounded-xl bg-[#970747] hover:bg-[#7D063B] text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                  <span>Edit Catatan</span>
                </button>
                <button
                  onClick={() => setSelectedDetailNote(null)}
                  className="px-4 py-2 rounded-xl text-[#756A73] hover:bg-[#F7E5ED] dark:hover:bg-[#321C28] font-semibold text-xs cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* KATEGORI CATATAN MANAGER MODAL (ADD, EDIT, DELETE CATEGORIES) */}
      {isCategoryManagerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#29212A]/50 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white dark:bg-[#251A20] rounded-3xl max-w-xl w-full shadow-2xl border border-[#E9D8E0] dark:border-[#442E3B] p-6 space-y-5 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-[#E9D8E0] dark:border-[#442E3B]">
              <div className="flex items-center gap-2">
                <FolderTree className="w-5 h-5 text-[#970747] dark:text-[#970747]" />
                <h3 className="text-base font-bold text-[#29212A] dark:text-[#FCF6F9]">
                  Kelola Kategori Catatan Belajar
                </h3>
              </div>
              <button
                onClick={() => {
                  setIsCategoryManagerOpen(false);
                  setEditingCatId(null);
                }}
                className="text-[#756A73] hover:text-[#29212A] dark:hover:text-[#FCF6F9]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form Add / Edit Category */}
            <form onSubmit={handleSaveCategory} className="p-4 rounded-2xl bg-[#F7E5ED] dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] space-y-3 text-xs">
              <h4 className="font-bold text-[#29212A] dark:text-[#FCF6F9]">
                {editingCatId ? 'Edit Kategori Catatan' : 'Tambah Kategori Baru'}
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-[#29212A] dark:text-[#FCF6F9]">Nama Kategori</label>
                  <input
                    type="text"
                    required
                    value={catNameInput}
                    onChange={(e) => setCatNameInput(e.target.value)}
                    placeholder="Contoh: Rangkuman Ujian Praktik"
                    className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#251A20] border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9] font-bold focus:outline-hidden focus:border-[#970747]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-[#29212A] dark:text-[#FCF6F9]">Warna Tag</label>
                  <select
                    value={catColorInput}
                    onChange={(e) => setCatColorInput(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#251A20] border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9] font-bold focus:outline-hidden focus:border-[#970747]"
                  >
                    <option value="amber">Kuning Soft</option>
                    <option value="yellow">Pastel</option>
                    <option value="emerald">Hijau Sage</option>
                    <option value="rose">Merah Soft</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-[#29212A] dark:text-[#FCF6F9]">Deskripsi Singkat</label>
                <input
                  type="text"
                  value={catDescInput}
                  onChange={(e) => setCatDescInput(e.target.value)}
                  placeholder="Keterangan materi di kategori ini..."
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#251A20] border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9] focus:outline-hidden focus:border-[#970747]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                {editingCatId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCatId(null);
                      setCatNameInput('');
                      setCatDescInput('');
                    }}
                    className="px-3 py-1.5 rounded-lg text-[#756A73] hover:bg-[#F7E5ED]"
                  >
                    Batal Edit
                  </button>
                )}
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-xl bg-[#970747] hover:bg-[#7D063B] text-white font-bold shadow-xs cursor-pointer"
                >
                  {editingCatId ? 'Simpan Perubahan' : 'Tambahkan Kategori'}
                </button>
              </div>
            </form>

            {/* List Existing Categories */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-[#756A73] dark:text-[#C5B4BF] uppercase tracking-wider">
                Daftar Kategori Aktif ({categories.length})
              </h4>

              <div className="space-y-2">
                {categories.map((cat) => {
                  const noteCount = notes.filter((n) => n.categoryId === cat.id).length;
                  return (
                    <div
                      key={cat.id}
                      className="p-3 rounded-2xl bg-[#FFFFFF] dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] flex items-center justify-between text-xs"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${getCategoryColorClass(cat.colorTag)}`}>
                            {cat.name}
                          </span>
                          <span className="text-[10px] text-[#756A73] dark:text-[#C5B4BF]">({noteCount} catatan menggunakan)</span>
                        </div>
                        {cat.description && <p className="text-[11px] text-[#756A73] dark:text-[#C5B4BF]">{cat.description}</p>}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() => handleStartEditCategory(cat)}
                          className="p-1.5 rounded-lg text-[#756A73] hover:text-[#970747] hover:bg-white dark:hover:bg-[#251A20]"
                          title="Edit Kategori"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteCategory(cat)}
                          className="p-1.5 rounded-lg text-[#756A73] hover:text-[#C43D52] hover:bg-[#FDECEF] dark:hover:bg-[#381B23]"
                          title="Hapus Kategori"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Note Add / Edit Modal */}
      <NoteModal
        isOpen={isNoteModalOpen}
        onClose={() => {
          setIsNoteModalOpen(false);
          setEditingNote(null);
        }}
        initialData={editingNote}
        onSave={(data) => {
          if (editingNote) {
            updateNote(editingNote.id, data);
          } else {
            addNote(data);
          }
        }}
      />
    </div>
  );
};
