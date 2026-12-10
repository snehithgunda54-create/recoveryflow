import { useState } from 'react';
import { MotionConfig } from 'framer-motion';
import { AlertCircle, Loader2 } from 'lucide-react';
import { type AuthMode } from './components/AuthForm';
import { AuthModal } from './components/AuthModal';
import { Dashboard } from './components/Dashboard';
import { Hero } from './components/Hero';
import { HowItWorks } from './components/HowItWorks';
import { Navbar } from './components/Navbar';
import { useAuth } from './hooks/useAuth';

export function App() {
  const { user, profile, loading, authError, signOut } = useAuth();
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<AuthMode>('signin');
  const [authPrompt, setAuthPrompt] = useState<string | null>(null);

  function openAuth(mode: AuthMode, prompt: string | null = null) {
    setAuthMode(mode);
    setAuthPrompt(prompt);
    setAuthModalOpen(true);
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="rf-spatial-bg relative flex min-h-screen flex-col text-slate-100">
        <div
          aria-hidden="true"
          className="rf-grid-overlay pointer-events-none fixed inset-0 -z-0"
        />

        <div className="relative z-10 flex min-h-screen flex-col">
          <Navbar
            user={user}
            profile={profile}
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
                  className="flex items-start gap-2.5 rounded-xl border border-rose-400/35 bg-rose-950/70 px-4 py-3 text-sm text-rose-100 backdrop-blur-md"
                >
                  <AlertCircle
                    className="mt-0.5 h-4 w-4 shrink-0 text-rose-400"
                    aria-hidden="true"
                  />
                  <span>Authentication error: {authError}</span>
                </div>
              </div>
            )}

            {loading ? (
              <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 px-4 text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-cyan-400/30 bg-cyan-500/10 shadow-[0_0_30px_rgba(34,211,238,0.2)]">
                  <Loader2
                    className="h-6 w-6 animate-spin text-cyan-300"
                    aria-hidden="true"
                  />
                </span>
                <p className="text-sm font-medium text-slate-300">
                  Restoring your campus session...
                </p>
              </div>
            ) : user ? (
              <Dashboard
                key={user.id}
                user={user}
                profile={profile}
                onSignOut={signOut}
              />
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
                <section className="border-t border-white/10">
                  <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
                    <div className="rf-glass-elevated flex flex-col items-center justify-between gap-6 rounded-3xl p-7 text-center sm:flex-row sm:p-9 sm:text-left">
                      <div>
                        <h2 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
                          Ready to recover or return an item?
                        </h2>
                        <p className="mt-1.5 text-sm text-slate-300 sm:text-base">
                          Sign in or create a free campus account to get
                          started.
                        </p>
                      </div>
                      <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
                        <button
                          type="button"
                          onClick={() => openAuth('signin')}
                          className="cursor-pointer rounded-xl border border-white/15 bg-white/5 px-5 py-2.5 text-sm font-semibold text-slate-100 transition-colors hover:border-cyan-400/40 hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#04091a]"
                        >
                          Sign In
                        </button>
                        <button
                          type="button"
                          onClick={() => openAuth('signup')}
                          className="cursor-pointer rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 px-5 py-2.5 text-sm font-semibold text-white shadow-[0_8px_24px_-6px_rgba(34,211,238,0.45)] transition-all hover:brightness-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#04091a]"
                        >
                          Create Account
                        </button>
                      </div>
                    </div>
                  </div>
                </section>
              </>
            )}
          </main>

          <footer className="border-t border-white/10 bg-[#030714]/80 backdrop-blur-md">
            <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-6 text-center text-sm text-slate-400 sm:flex-row sm:px-6 sm:text-left lg:px-8">
              <span className="font-semibold text-slate-200">RecoveryFlow</span>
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
      </div>
    </MotionConfig>
  );
}

export default App;
