import type { User } from '@supabase/supabase-js';

export interface UserProfile {
  username: string | null;
  full_name: string | null;
}

export function getNonEmptyString(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Resolves the user-facing display name for dashboard greetings and navbar badges.
 * Priority: user_metadata.username -> public.profiles.username -> full_name -> email -> 'Campus Member'.
 */
export function resolveUserDisplayName(
  user: Pick<User, 'email' | 'user_metadata'>,
  profile?: UserProfile | null,
): string {
  const metadata = (user.user_metadata ?? {}) as Record<string, unknown>;

  return (
    getNonEmptyString(metadata.username) ??
    getNonEmptyString(profile?.username) ??
    getNonEmptyString(profile?.full_name) ??
    getNonEmptyString(metadata.full_name) ??
    getNonEmptyString(user.email) ??
    'Campus Member'
  );
}
