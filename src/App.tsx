import { useState } from 'react';
import { AlertCircle, Loader2 } from 'lucide-react';
import { type AuthMode } from './components/AuthForm';
import { AuthModal } from './components/AuthModal';
import { Dashboard } from './components/Dashboard';
import { Hero } from './components/Hero';
import { HowItWorks } from './components/HowItWorks';
import { Navbar } from './components/Navbar';
import { useAuth } from './hooks/useAuth';

export function App() {
  const { user, loading, authError, signOut } = useAuth();
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<AuthMode>('signin');
  const [authPrompt, setAuthPrompt] = useState<string | null>(null);

  function openAuth(mode: AuthMode, prompt: string | null = null) {
    setAuthMode(mode);
    setAuthPrompt(prompt);
    setAuthModalOpen(true);
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <Navbar
        user={user}
        authLoading={loading}
        onOpenSignIn={() => openAuth('signin')}
        onOpenSignUp={() => openAuth('signup')}
        onSignOut={signOut}
      />

      <main className="flex-1">
        {authError && (
          <div className="mx-auto max-w-5xl px-4 pt-6 sm:px-6 lg:px-8">
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-red-600"
                aria-hidden="true"
              />
              <span>Authentication error: {authError}</span>
            </div>
          </div>
        )}

        {loading ? (
          <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 px-4 text-center">
            <Loader2
              className="h-8 w-8 animate-spin text-blue-700"
              aria-hidden="true"
            />
            <p className="text-sm font-medium text-slate-600">
              Restoring your campus session...
            </p>
          </div>
        ) : user ? (
          <Dashboard user={user} onSignOut={signOut} />
        ) : (
          <>
            <Hero
              onReportLost={() =>
                openAuth(
                  'signin',
                  'Sign in or create an account to report a lost item.',
                )
              }
              onReportFound={() =>
                openAuth(
                  'signin',
                  'Sign in or create an account to report a found item.',
                )
              }
            />
            <HowItWorks />
            <section className="border-t border-slate-200/80 bg-white">
              <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-6 px-4 py-12 text-center sm:flex-row sm:px-6 sm:text-left lg:px-8">
                <div>
                  <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                    Ready to recover or return an item?
                  </h2>
                  <p className="mt-1.5 text-sm text-slate-600 sm:text-base">
                    Sign in or create a free campus account to get started.
                  </p>
                </div>
                <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
                  <button
                    type="button"
                    onClick={() => openAuth('signin')}
                    className="cursor-pointer rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 shadow-xs transition-colors hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => openAuth('signup')}
                    className="cursor-pointer rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-blue-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
                  >
                    Create Account
                  </button>
                </div>
              </div>
            </section>
          </>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-6 text-center text-sm text-slate-500 sm:flex-row sm:px-6 sm:text-left lg:px-8">
          <span className="font-semibold text-slate-700">RecoveryFlow</span>
          <span>AI-Powered Campus Lost &amp; Found</span>
        </div>
      </footer>

      <AuthModal
        isOpen={authModalOpen && !user}
        mode={authMode}
        contextPrompt={authPrompt}
        onModeChange={setAuthMode}
        onClose={() => setAuthModalOpen(false)}
      />
    </div>
  );
}

export default App;
