import { useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { Compass, Loader2, LogOut } from 'lucide-react';
import {
  resolveUserDisplayName,
  type UserProfile,
} from '../lib/userDisplayName';

interface NavbarProps {
  user: User | null;
  profile?: UserProfile | null;
  authLoading: boolean;
  onOpenSignIn: () => void;
  onOpenSignUp: () => void;
  onSignOut: () => Promise<{ error: string | null }>;
}

export function Navbar({
  user,
  profile,
  authLoading,
  onOpenSignIn,
  onOpenSignUp,
  onSignOut,
}: NavbarProps) {
  const [signingOut, setSigningOut] = useState(false);
  const displayName = user ? resolveUserDisplayName(user, profile) : null;

  async function handleSignOut() {
    setSigningOut(true);
    await onSignOut();
    setSigningOut(false);
  }

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#050b1e]/80 backdrop-blur-xl">
      <nav
        aria-label="Primary navigation"
        className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8"
      >
        <a
          href="#"
          className="group flex items-center gap-2.5 rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#050b1e]"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-cyan-400 text-slate-950 shadow-[0_0_24px_rgba(34,211,238,0.45)] transition-transform duration-300 group-hover:scale-105">
            <Compass className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="flex items-baseline gap-2.5">
            <span className="text-lg font-bold tracking-tight text-white">
              RecoveryFlow
            </span>
            <span className="hidden rounded-full border border-cyan-400/20 bg-cyan-500/10 px-2.5 py-0.5 text-xs font-medium text-cyan-200 md:inline-block">
              Campus Lost &amp; Found
            </span>
          </span>
        </a>

        <div className="flex items-center gap-2 sm:gap-3">
          {!user && (
            <a
              href="#how-it-works"
              className="hidden rounded-xl px-3 py-2 text-sm font-medium text-slate-300 transition-colors hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#050b1e] sm:inline-flex"
            >
              How It Works
            </a>
          )}

          {authLoading ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-300">
              <Loader2
                className="h-3.5 w-3.5 animate-spin text-cyan-400"
                aria-hidden="true"
              />
              <span>Checking session...</span>
            </span>
          ) : user ? (
            <>
              <span
                title={displayName ?? undefined}
                className="hidden max-w-52 truncate rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-slate-200 sm:inline-block"
              >
                {displayName}
              </span>
              <button
                type="button"
                onClick={handleSignOut}
                disabled={signingOut}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-1.5 text-sm font-medium text-slate-200 transition-all hover:border-cyan-400/40 hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#050b1e] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {signingOut ? (
                  <Loader2 className="h-4 w-4 animate-spin text-cyan-300" aria-hidden="true" />
                ) : (
                  <LogOut className="h-4 w-4 text-slate-300" aria-hidden="true" />
                )}
                <span>{signingOut ? 'Signing out...' : 'Sign Out'}</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={onOpenSignIn}
                className="cursor-pointer rounded-xl px-3.5 py-2 text-sm font-semibold text-slate-200 transition-colors hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#050b1e]"
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={onOpenSignUp}
                className="cursor-pointer rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 px-4 py-2 text-sm font-semibold text-white shadow-[0_0_24px_rgba(37,99,235,0.45)] transition-all hover:brightness-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#050b1e]"
              >
                Sign Up
              </button>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}
