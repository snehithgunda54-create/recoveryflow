import { useEffect, useRef } from 'react';
import { Compass, X } from 'lucide-react';
import { AuthForm, type AuthMode } from './AuthForm';

interface AuthModalProps {
  isOpen: boolean;
  mode: AuthMode;
  contextPrompt?: string | null;
  onModeChange: (mode: AuthMode) => void;
  onClose: () => void;
}

export function AuthModal({
  isOpen,
  mode,
  contextPrompt,
  onModeChange,
  onClose,
}: AuthModalProps) {
  const dialogPanelRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    dialogPanelRef.current?.focus();

    return () => {
      previousFocusRef.current?.focus();
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={dialogPanelRef}
        tabIndex={-1}
        className="rf-glass-elevated relative w-full max-w-md rounded-3xl p-6 focus:outline-none sm:p-7"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close authentication dialog"
          className="absolute top-4 right-4 cursor-pointer rounded-xl p-1.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>

        <div className="mb-6 flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-cyan-400 text-slate-950 shadow-[0_0_24px_rgba(34,211,238,0.4)]">
            <Compass className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2
              id="auth-modal-title"
              className="text-lg font-bold tracking-tight text-white"
            >
              {mode === 'signup'
                ? 'Join RecoveryFlow'
                : 'Sign in to RecoveryFlow'}
            </h2>
            <p className="text-xs text-cyan-200/80">
              AI-Powered Campus Lost &amp; Found
            </p>
          </div>
        </div>

        <AuthForm
          mode={mode}
          onModeChange={onModeChange}
          contextPrompt={contextPrompt}
          onSuccess={onClose}
        />
      </div>
    </div>
  );
}
