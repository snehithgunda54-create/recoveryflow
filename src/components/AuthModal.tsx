import { useEffect } from 'react';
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="relative w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl sm:p-7">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close authentication dialog"
          className="absolute top-4 right-4 cursor-pointer rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>

        <div className="mb-6 flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-700 text-white shadow-sm">
            <Compass className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2
              id="auth-modal-title"
              className="text-lg font-bold tracking-tight text-slate-900"
            >
              {mode === 'signup'
                ? 'Join RecoveryFlow'
                : 'Sign in to RecoveryFlow'}
            </h2>
            <p className="text-xs text-slate-500">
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
