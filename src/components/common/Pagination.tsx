import React from 'react';
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';

interface PaginationProps {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (pageSize: number) => void;
  pageSizeOptions?: number[];
  itemName?: string;
  className?: string;
}

export const Pagination: React.FC<PaginationProps> = ({
  currentPage,
  totalPages,
  totalItems,
  pageSize,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [10, 25, 50],
  itemName = 'data',
  className = '',
}) => {
  if (totalItems === 0) return null;

  const startItem = Math.min((currentPage - 1) * pageSize + 1, totalItems);
  const endItem = Math.min(currentPage * pageSize, totalItems);

  // Helper to generate page numbers with ellipsis
  const getPageNumbers = () => {
    const pages: (number | string)[] = [];
    const maxVisible = 5;

    if (totalPages <= maxVisible) {
      for (let i = 1; i <= totalPages; i++) {
        pages.push(i);
      }
    } else {
      if (currentPage <= 3) {
        pages.push(1, 2, 3, 4, '...', totalPages);
      } else if (currentPage >= totalPages - 2) {
        pages.push(1, '...', totalPages - 3, totalPages - 2, totalPages - 1, totalPages);
      } else {
        pages.push(1, '...', currentPage - 1, currentPage, currentPage + 1, '...', totalPages);
      }
    }

    return pages;
  };

  return (
    <div
      className={`flex flex-col sm:flex-row items-center justify-between gap-4 py-3 px-4 bg-white dark:bg-[#181115] border-t border-[#E9D8E0] dark:border-[#442E3B] text-xs font-medium text-[#756A73] dark:text-[#C5B4BF] select-none ${className}`}
    >
      {/* Items Range & Page Size Info */}
      <div className="flex flex-wrap items-center gap-3">
        <span>
          Menampilkan{' '}
          <strong className="text-[#29212A] dark:text-[#FCF6F9] font-semibold">
            {startItem}–{endItem}
          </strong>{' '}
          dari{' '}
          <strong className="text-[#29212A] dark:text-[#FCF6F9] font-semibold">
            {totalItems}
          </strong>{' '}
          {itemName}
        </span>

        {onPageSizeChange && (
          <div className="flex items-center gap-1.5 ml-2 pl-3 border-l border-[#E9D8E0] dark:border-[#442E3B]">
            <span>Baris per halaman:</span>
            <select
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              className="bg-white dark:bg-[#251A20] text-[#29212A] dark:text-[#FCF6F9] border border-[#E9D8E0] dark:border-[#442E3B] rounded-lg px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-[#970747] cursor-pointer"
            >
              {pageSizeOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Navigation Buttons */}
      <div className="flex items-center gap-1">
        {/* First Page */}
        <button
          type="button"
          onClick={() => onPageChange(1)}
          disabled={currentPage === 1}
          aria-label="Halaman Pertama"
          title="Halaman Pertama"
          className="p-1.5 rounded-lg border border-[#E9D8E0] dark:border-[#442E3B] bg-white dark:bg-[#251A20] text-[#756A73] dark:text-[#C5B4BF] hover:text-[#970747] hover:border-[#970747] disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer"
        >
          <ChevronsLeft className="w-4 h-4" />
        </button>

        {/* Previous Page */}
        <button
          type="button"
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage === 1}
          aria-label="Halaman Sebelumnya"
          title="Halaman Sebelumnya"
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E9D8E0] dark:border-[#442E3B] bg-white dark:bg-[#251A20] text-[#756A73] dark:text-[#C5B4BF] hover:text-[#970747] hover:border-[#970747] disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
          <span className="hidden sm:inline">Prev</span>
        </button>

        {/* Page Numbers */}
        <div className="flex items-center gap-1 mx-1">
          {getPageNumbers().map((p, idx) => {
            if (p === '...') {
              return (
                <span key={`dots-${idx}`} className="px-2 py-1 text-[#756A73] dark:text-[#C5B4BF]">
                  ...
                </span>
              );
            }

            const pageNum = Number(p);
            const isActive = pageNum === currentPage;

            return (
              <button
                key={`page-${pageNum}`}
                type="button"
                onClick={() => onPageChange(pageNum)}
                className={`min-w-8 h-8 px-2 flex items-center justify-center rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[#970747] text-white shadow-xs'
                    : 'bg-white dark:bg-[#251A20] border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9] hover:bg-[#F7E5ED] dark:hover:bg-[#321C28] hover:text-[#970747]'
                }`}
              >
                {pageNum}
              </button>
            );
          })}
        </div>

        {/* Next Page */}
        <button
          type="button"
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage >= totalPages || totalPages === 0}
          aria-label="Halaman Selanjutnya"
          title="Halaman Selanjutnya"
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E9D8E0] dark:border-[#442E3B] bg-white dark:bg-[#251A20] text-[#756A73] dark:text-[#C5B4BF] hover:text-[#970747] hover:border-[#970747] disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer"
        >
          <span className="hidden sm:inline">Next</span>
          <ChevronRight className="w-4 h-4" />
        </button>

        {/* Last Page */}
        <button
          type="button"
          onClick={() => onPageChange(totalPages)}
          disabled={currentPage >= totalPages || totalPages === 0}
          aria-label="Halaman Terakhir"
          title="Halaman Terakhir"
          className="p-1.5 rounded-lg border border-[#E9D8E0] dark:border-[#442E3B] bg-white dark:bg-[#251A20] text-[#756A73] dark:text-[#C5B4BF] hover:text-[#970747] hover:border-[#970747] disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer"
        >
          <ChevronsRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
