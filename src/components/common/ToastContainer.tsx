import React from 'react';
import { CheckCircle2, AlertTriangle, Info, XCircle, X } from 'lucide-react';
import { useSchoolHub } from '../../context/SchoolHubContext';

export const ToastContainer: React.FC = () => {
  const { toasts, removeToast } = useSchoolHub();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 max-w-sm w-full pointer-events-none px-4 sm:px-0">
      {toasts.map((toast) => {
        let icon = <Info className="w-5 h-5 text-[#970747] dark:text-[#E2568D] shrink-0" />;
        let barClass = 'bg-[#970747]';

        if (toast.type === 'success') {
          icon = <CheckCircle2 className="w-5 h-5 text-[#39845A] dark:text-[#4E9A6F] shrink-0" />;
          barClass = 'bg-[#39845A]';
        } else if (toast.type === 'warning') {
          icon = <AlertTriangle className="w-5 h-5 text-[#C58A24] dark:text-[#D99B35] shrink-0" />;
          barClass = 'bg-[#C58A24]';
        } else if (toast.type === 'error') {
          icon = <XCircle className="w-5 h-5 text-[#C43D52] dark:text-[#D45468] shrink-0" />;
          barClass = 'bg-[#C43D52]';
        }

        return (
          <div
            key={toast.id}
            className="pointer-events-auto shadow-xl rounded-2xl border border-[#E9D8E0] dark:border-[#442E3B] bg-white dark:bg-[#251A20] p-3.5 flex items-start gap-3 transition-all transform animate-in slide-in-from-bottom-2 duration-200 relative overflow-hidden"
          >
            <div className={`absolute left-0 top-0 bottom-0 w-1 ${barClass}`} />
            {icon}
            <div className="flex-1 min-w-0 pr-1">
              {toast.title && (
                <p className="text-xs font-bold text-[#29212A] dark:text-[#FCF6F9] leading-tight mb-0.5">
                  {toast.title}
                </p>
              )}
              <p className="text-xs text-[#756A73] dark:text-[#C5B4BF] leading-relaxed break-words">
                {toast.message}
              </p>
            </div>
            <button
              onClick={() => removeToast(toast.id)}
              className="text-[#756A73] hover:text-[#29212A] dark:hover:text-[#FCF6F9] p-1 -mr-1 rounded-lg transition-colors cursor-pointer"
              aria-label="Tutup notifikasi"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
