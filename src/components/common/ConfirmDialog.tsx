import React from 'react';
import { AlertCircle, X } from 'lucide-react';
import { useSchoolHub } from '../../context/SchoolHubContext';

export const ConfirmDialog: React.FC = () => {
  const { confirmDialog, closeConfirm } = useSchoolHub();

  if (!confirmDialog.isOpen) return null;

  const handleConfirm = () => {
    confirmDialog.onConfirm();
    closeConfirm();
  };

  const handleCancel = () => {
    if (confirmDialog.onCancel) {
      confirmDialog.onCancel();
    }
    closeConfirm();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#29212A]/50 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white dark:bg-[#251A20] rounded-3xl max-w-md w-full p-6 shadow-2xl border border-[#E9D8E0] dark:border-[#442E3B] transform animate-in zoom-in-95 duration-150 relative">
        <button
          onClick={handleCancel}
          className="absolute top-5 right-5 text-[#756A73] hover:text-[#29212A] dark:hover:text-[#FCF6F9] p-1.5 rounded-xl hover:bg-[#F7E5ED]/50 dark:hover:bg-[#321C28] transition-colors"
          aria-label="Tutup"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-start gap-4">
          <div
            className={`p-3 rounded-2xl shrink-0 border ${
              confirmDialog.isDestructive
                ? 'bg-[#FDECEF] text-[#C43D52] border-[#F8D2D9] dark:bg-[#381B23] dark:border-[#522530]'
                : 'bg-[#F7E5ED] text-[#970747] border-[#E9D8E0] dark:bg-[#321C28] dark:text-[#E2568D] dark:border-[#442E3B]'
            }`}
          >
            <AlertCircle className="w-6 h-6" />
          </div>
          <div className="flex-1 pr-6">
            <h3 className="text-base font-bold text-[#29212A] dark:text-[#FCF6F9] leading-snug">
              {confirmDialog.title}
            </h3>
            <p className="mt-1.5 text-xs text-[#756A73] dark:text-[#C5B4BF] leading-relaxed">
              {confirmDialog.message}
            </p>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={handleCancel}
            className="px-4 py-2 text-xs font-semibold text-[#756A73] dark:text-[#C5B4BF] hover:text-[#29212A] dark:hover:text-[#FCF6F9] bg-white dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] rounded-xl hover:bg-[#F7E5ED]/50 dark:hover:bg-[#321C28] transition-colors cursor-pointer"
          >
            {confirmDialog.cancelLabel || 'Batal'}
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className={`px-5 py-2 text-xs font-bold rounded-xl shadow-xs transition-all cursor-pointer active:scale-95 ${
              confirmDialog.isDestructive
                ? 'bg-[#C43D52] hover:bg-[#A93245] text-white shadow-[#C43D52]/20'
                : 'bg-[#970747] hover:bg-[#7D063B] text-white shadow-[#970747]/20'
            }`}
          >
            {confirmDialog.confirmLabel || 'Ya, Lanjutkan'}
          </button>
        </div>
      </div>
    </div>
  );
};
