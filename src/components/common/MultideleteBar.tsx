import React from 'react';
import { Trash2, CheckSquare, X } from 'lucide-react';

interface MultideleteBarProps {
  selectedCount: number;
  totalSelectableCount?: number;
  allSelectableSelected?: boolean;
  onToggleSelectAll?: () => void;
  onClearSelection: () => void;
  onCancelMode?: () => void;
  cancelLabel?: string;
  onDeleteSelected: () => void;
  itemLabel: string; // e.g., "Tugas", "Siswa", "Guru", "Akun", "Catatan", "Nilai", "Jadwal"
  showSelectAllCheckbox?: boolean;
  className?: string;
}

export const MultideleteBar: React.FC<MultideleteBarProps> = ({
  selectedCount,
  totalSelectableCount,
  allSelectableSelected = false,
  onToggleSelectAll,
  onClearSelection,
  onCancelMode,
  cancelLabel = 'Batal',
  onDeleteSelected,
  itemLabel,
  showSelectAllCheckbox = false,
  className = '',
}) => {
  const hasSelection = selectedCount > 0;

  return (
    <div
      className={`px-4 py-3 rounded-2xl border flex flex-wrap items-center justify-between gap-3 transition-all ${
        hasSelection
          ? 'bg-[#970747] text-white border-[#970747] shadow-md'
          : 'bg-white dark:bg-[#251A20] text-[#29212A] dark:text-[#FCF6F9] border-[#E9D8E0] dark:border-[#442E3B] shadow-2xs'
      } ${className}`}
    >
      <div className="flex flex-wrap items-center gap-3">
        {showSelectAllCheckbox && onToggleSelectAll && (
          <label
            className={`inline-flex items-center gap-2 text-xs font-semibold select-none ${
              totalSelectableCount === 0 ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
            }`}
          >
            <input
              type="checkbox"
              disabled={totalSelectableCount === 0}
              checked={Boolean(allSelectableSelected && (totalSelectableCount ?? 1) > 0)}
              onChange={onToggleSelectAll}
              className="w-4 h-4 rounded text-[#970747] focus:ring-[#970747] border-[#E9D8E0] cursor-pointer disabled:cursor-not-allowed"
            />
            <span className={hasSelection ? 'text-white' : 'text-[#29212A] dark:text-[#FCF6F9]'}>
              Pilih Semua
            </span>
          </label>
        )}

        <div className="flex items-center gap-2 text-xs font-bold">
          <CheckSquare
            className={`w-4 h-4 ${
              hasSelection ? 'text-white' : 'text-[#970747] dark:text-[#E2568D]'
            }`}
          />
          <span>
            {hasSelection
              ? `${selectedCount} ${itemLabel} dipilih`
              : `0 ${itemLabel} dipilih`}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2">
        {onCancelMode ? (
          <button
            type="button"
            onClick={onCancelMode}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors ${
              hasSelection
                ? 'bg-white/20 hover:bg-white/30 text-white'
                : 'bg-[#F7E5ED] dark:bg-[#181115] hover:bg-[#E9D8E0] dark:hover:bg-[#321C28] text-[#29212A] dark:text-[#FCF6F9] border border-[#E9D8E0] dark:border-[#442E3B]'
            }`}
          >
            <X className="w-3.5 h-3.5" />
            <span>{cancelLabel}</span>
          </button>
        ) : (
          hasSelection && (
            <button
              type="button"
              onClick={onClearSelection}
              className="px-3 py-1.5 rounded-xl bg-white/20 hover:bg-white/30 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors"
            >
              <X className="w-3.5 h-3.5" />
              <span>Batal Pilihan</span>
            </button>
          )
        )}

        <button
          type="button"
          disabled={!hasSelection}
          onClick={onDeleteSelected}
          aria-disabled={!hasSelection}
          className={`px-4 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
            hasSelection
              ? 'bg-white text-[#970747] hover:bg-[#F7E5ED] shadow-xs cursor-pointer active:scale-95'
              : 'bg-[#F7E5ED]/60 dark:bg-[#181115] text-[#756A73]/60 dark:text-[#C5B4BF]/40 border border-[#E9D8E0] dark:border-[#442E3B] cursor-not-allowed opacity-70'
          }`}
          title={
            hasSelection
              ? `Hapus ${selectedCount} ${itemLabel} yang dipilih`
              : `Pilih minimal 1 ${itemLabel.toLowerCase()} terlebih dahulu`
          }
        >
          <Trash2
            className={`w-3.5 h-3.5 ${
              hasSelection ? 'text-[#970747]' : 'text-[#756A73]/60 dark:text-[#C5B4BF]/40'
            }`}
          />
          <span>{hasSelection ? `Hapus (${selectedCount})` : 'Hapus'}</span>
        </button>
      </div>
    </div>
  );
};
