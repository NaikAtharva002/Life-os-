import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = usePlatform();

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed bottom-20 md:bottom-5 right-4 sm:right-6 z-[120] flex flex-col gap-2.5 w-[calc(100vw-2rem)] sm:w-[360px]"
    >
      <AnimatePresence initial={false}>
        {toasts.map((toast) => {
          const icon =
            toast.tone === 'success' ? (
              <CheckCircle2 className="h-4 w-4 text-[var(--success)] shrink-0 mt-0.5" />
            ) : toast.tone === 'warning' ? (
              <AlertTriangle className="h-4 w-4 text-[var(--warning)] shrink-0 mt-0.5" />
            ) : toast.tone === 'danger' ? (
              <XCircle className="h-4 w-4 text-[var(--danger)] shrink-0 mt-0.5" />
            ) : (
              <Info className="h-4 w-4 text-[var(--accent)] shrink-0 mt-0.5" />
            );

          return (
            <motion.div
              key={toast.id}
              layout
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              className="pointer-events-auto flex items-start gap-3 rounded-[14px] border border-[var(--border)] bg-[var(--bg-surface)] px-4 py-3 shadow-[var(--shadow-lg)]"
            >
              {icon}
              <div className="min-w-0 flex-1">
                <p className="text-[13.5px] font-medium text-[var(--text-primary)] leading-snug">
                  {toast.title}
                </p>
                {toast.description && (
                  <p className="mt-0.5 text-[12.5px] text-[var(--text-secondary)] truncate">
                    {toast.description}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label="Dismiss notification"
                className="text-[var(--text-tertiary)] hover:text-[var(--text-primary)] transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
};
