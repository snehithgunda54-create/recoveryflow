import { supabase } from './supabase';
import type { UserProfile } from './userDisplayName';

/**
 * Fetches the signed-in user's own profile row from public.profiles under RLS.
 * Returns null gracefully if the profile row or schema is unavailable.
 */
export async function fetchOwnProfile(
  userId: string,
): Promise<UserProfile | null> {
  const trimmedId = userId.trim();
  if (!trimmedId) return null;

  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('username, full_name')
      .eq('id', trimmedId)
      .maybeSingle();

    if (error || !data) {
      return null;
    }

    return {
      username: typeof data.username === 'string' ? data.username : null,
      full_name: typeof data.full_name === 'string' ? data.full_name : null,
    };
  } catch {
    return null;
  }
}
