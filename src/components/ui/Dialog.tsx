import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';
import { X } from 'lucide-react';

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  /** Prevent the Escape key / backdrop from closing (e.g. destructive confirm). */
  dismissable?: boolean;
}

/** Accessible modal dialog with focus management. */
export function Dialog({ open, onClose, title, description, children, dismissable = true }: DialogProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const dismissableRef = useRef(dismissable);
  dismissableRef.current = dismissable;

  // Capture the element that had focus before the dialog opened. This must
  // happen in the render phase: by the time effects run, React has already
  // applied `autoFocus` inside the dialog, so `document.activeElement` would
  // point at the dialog's own input and focus would never return to the
  // element that opened it.
  const restoreFocusRef = useRef<HTMLElement | null>(null);
  const wasOpenRef = useRef(false);
  if (open && !wasOpenRef.current) {
    wasOpenRef.current = true;
    restoreFocusRef.current = document.activeElement as HTMLElement | null;
  } else if (!open) {
    wasOpenRef.current = false;
  }

  // The effect runs only when `open` flips, never on every parent render.
  // Re-running it on re-render would steal focus from whichever input the
  // user is typing in (inline onClose/onDismiss callbacks change identity
  // on each keystroke), which is exactly the reported bug.
  useEffect(() => {
    if (!open) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && dismissableRef.current) onCloseRef.current();
    };
    document.addEventListener('keydown', onKeyDown);
    document.body.style.overflow = 'hidden';

    const timer = window.setTimeout(() => {
      const node = dialogRef.current;
      if (node) {
        // Prefer an explicit autofocus target (e.g. password fields, typed
        // confirmations). Without this, the header close button wins the
        // generic query and steals focus from the intended input.
        const autofocus = node.querySelector<HTMLElement>('[data-autofocus]');
        if (autofocus) {
          autofocus.focus();
          return;
        }
        const focusable = node.querySelector<HTMLElement>(
          'button, input, select, textarea, a[href]',
        );
        focusable?.focus();
      }
    }, 0);

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = '';
      window.clearTimeout(timer);
      restoreFocusRef.current?.focus();
    };
  }, [open]);

  if (!open) return null;

  return createPortal(
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.15 }}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-6"
      onMouseDown={(e) => {
        if (dismissable && e.target === e.currentTarget) onClose();
      }}
    >
      <motion.div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="dialog-title"
        aria-describedby={description ? 'dialog-description' : undefined}
        initial={{ opacity: 0, y: 24, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.18, ease: 'easeOut' }}
        className="max-h-[90vh] w-full overflow-y-auto rounded-t-2xl border border-vault-border bg-vault-surface p-5 shadow-2xl sm:max-w-lg sm:rounded-2xl"
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h2 id="dialog-title" className="text-lg font-semibold text-white">
              {title}
            </h2>
            {description && (
              <p id="dialog-description" className="mt-1 text-sm text-zinc-400">
                {description}
              </p>
            )}
          </div>
          {dismissable && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close dialog"
              className="rounded-lg p-1.5 text-zinc-500 transition hover:bg-white/5 hover:text-zinc-300"
            >
              <X className="h-5 w-5" aria-hidden />
            </button>
          )}
        </div>
        {children}
      </motion.div>
    </motion.div>,
    document.body,
  );
}
