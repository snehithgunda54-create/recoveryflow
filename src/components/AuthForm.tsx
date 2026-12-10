import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  User,
} from 'lucide-react';
import { supabase } from '../lib/supabase';

export type AuthMode = 'signin' | 'signup';

const USERNAME_PATTERN = /^[A-Za-z0-9_.-]{3,30}$/;

interface AuthFormProps {
  mode: AuthMode;
  onModeChange: (mode: AuthMode) => void;
  contextPrompt?: string | null;
  onSuccess?: () => void;
}

function formatAuthError(message: string): string {
  const normalized = message.toLowerCase();

  if (normalized.includes('invalid login credentials')) {
    return 'Incorrect email or password. Please check your credentials and try again.';
  }
  if (normalized.includes('email not confirmed')) {
    return 'Your email address has not been confirmed yet. Please check your inbox for the confirmation link.';
  }
  if (normalized.includes('user already registered')) {
    return 'An account with this email already exists. Try signing in instead.';
  }
  if (normalized.includes('password should be at least')) {
    return 'Password must be at least 6 characters long.';
  }
  if (normalized.includes('unable to validate email address')) {
    return 'Please enter a valid email address.';
  }
  if (
    normalized.includes('idx_profiles_username_unique') ||
    (normalized.includes('username') &&
      (normalized.includes('duplicate') || normalized.includes('already')))
  ) {
    return 'This username is already taken. Please choose a different username.';
  }
  if (normalized.includes('profiles_username_format')) {
    return 'Username must be 3–30 characters using only letters, numbers, underscores, periods, and hyphens.';
  }

  return message;
}

export function AuthForm({
  mode,
  onModeChange,
  contextPrompt,
  onSuccess,
}: AuthFormProps) {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const isSignUp = mode === 'signup';

  function handleSwitchMode(nextMode: AuthMode) {
    setErrorMessage(null);
    setInfoMessage(null);
    onModeChange(nextMode);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setInfoMessage(null);

    const trimmedUsername = username.trim();
    const trimmedEmail = email.trim();

    if (isSignUp) {
      if (!trimmedUsername || !trimmedEmail || !password) {
        setErrorMessage(
          'Please enter your username, email address, and password.',
        );
        return;
      }

      if (trimmedUsername.length < 3 || trimmedUsername.length > 30) {
        setErrorMessage('Username must be between 3 and 30 characters.');
        return;
      }

      if (!USERNAME_PATTERN.test(trimmedUsername)) {
        setErrorMessage(
          'Username may only contain letters, numbers, underscores, periods, and hyphens.',
        );
        return;
      }

      if (password.length < 6) {
        setErrorMessage('Password must be at least 6 characters long.');
        return;
      }
    } else if (!trimmedEmail || !password) {
      setErrorMessage('Please enter both your email address and password.');
      return;
    }

    setSubmitting(true);

    try {
      if (isSignUp) {
        const { data, error } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: {
            data: {
              username: trimmedUsername,
            },
          },
        });

        if (error) {
          setErrorMessage(formatAuthError(error.message));
          return;
        }

        if (data.session) {
          onSuccess?.();
          return;
        }

        if (data.user && data.user.identities?.length === 0) {
          setErrorMessage(
            'An account with this email already exists. Please sign in instead.',
          );
          return;
        }

        setInfoMessage(
          `Confirmation email sent to ${trimmedEmail}. Please check your inbox and verify your email before signing in.`,
        );
        setPassword('');
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });

        if (error) {
          setErrorMessage(formatAuthError(error.message));
          return;
        }

        if (data.session) {
          onSuccess?.();
        }
      }
    } catch {
      setErrorMessage(
        'An unexpected error occurred while connecting to authentication. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <div
        role="tablist"
        aria-label="Authentication mode"
        className="grid grid-cols-2 rounded-xl border border-white/10 bg-slate-950/75 p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={!isSignUp}
          onClick={() => handleSwitchMode('signin')}
          className={`cursor-pointer rounded-lg px-4 py-2 text-sm font-semibold transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
            !isSignUp
              ? 'bg-gradient-to-r from-blue-600 to-cyan-500 text-white shadow-sm'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          Sign In
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={isSignUp}
          onClick={() => handleSwitchMode('signup')}
          className={`cursor-pointer rounded-lg px-4 py-2 text-sm font-semibold transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
            isSignUp
              ? 'bg-gradient-to-r from-blue-600 to-cyan-500 text-white shadow-sm'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          Create Account
        </button>
      </div>

      {contextPrompt && (
        <p className="mt-4 rounded-xl border border-cyan-400/25 bg-cyan-500/10 px-3.5 py-2.5 text-sm text-cyan-100">
          {contextPrompt}
        </p>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-400/35 bg-rose-950/70 px-3.5 py-3 text-sm text-rose-100"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      )}

      {infoMessage && (
        <div
          role="status"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-emerald-400/35 bg-emerald-950/70 px-3.5 py-3 text-sm text-emerald-100"
        >
          <CheckCircle2
            className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400"
            aria-hidden="true"
          />
          <span>{infoMessage}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
        {isSignUp && (
          <div>
            <label
              htmlFor="auth-username"
              className="block text-sm font-medium text-slate-200"
            >
              Username
            </label>
            <div className="relative mt-1.5">
              <User
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="auth-username"
                type="text"
                name="username"
                autoComplete="username"
                required
                minLength={3}
                maxLength={30}
                disabled={submitting}
                aria-describedby="auth-username-hint"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                placeholder="e.g., alex_rivera"
                className="rf-input w-full rounded-xl py-2.5 pr-3.5 pl-10 text-sm"
              />
            </div>
            <p id="auth-username-hint" className="mt-1 text-xs text-slate-400">
              3–30 characters: letters, numbers, underscores, periods, and hyphens.
            </p>
          </div>
        )}

        <div>
          <label
            htmlFor="auth-email"
            className="block text-sm font-medium text-slate-200"
          >
            Campus or personal email
          </label>
          <div className="relative mt-1.5">
            <Mail
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="auth-email"
              type="email"
              name="email"
              autoComplete="email"
              required
              disabled={submitting}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@university.edu"
              className="rf-input w-full rounded-xl py-2.5 pr-3.5 pl-10 text-sm"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="auth-password"
            className="block text-sm font-medium text-slate-200"
          >
            Password
          </label>
          <div className="relative mt-1.5">
            <Lock
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="auth-password"
              type={showPassword ? 'text' : 'password'}
              name="password"
              autoComplete={isSignUp ? 'new-password' : 'current-password'}
              required
              minLength={6}
              disabled={submitting}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder={isSignUp ? 'At least 6 characters' : 'Enter your password'}
              className="rf-input w-full rounded-xl py-2.5 pr-10 pl-10 text-sm"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer rounded-lg p-1 text-slate-400 hover:text-cyan-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 px-5 py-3 text-sm font-semibold text-white shadow-[0_8px_24px_-6px_rgba(34,211,238,0.45)] transition-all hover:brightness-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 disabled:cursor-not-allowed disabled:opacity-70"
        >
          {submitting && (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          )}
          <span>
            {submitting
              ? isSignUp
                ? 'Creating account...'
                : 'Signing in...'
              : isSignUp
                ? 'Create Account'
                : 'Sign In'}
          </span>
        </button>
      </form>
    </div>
  );
}
