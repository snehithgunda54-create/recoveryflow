import { useEffect, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { fetchOwnProfile } from '../lib/profile';
import { supabase } from '../lib/supabase';
import { getNonEmptyString, type UserProfile } from '../lib/userDisplayName';

interface UseAuthResult {
  session: Session | null;
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  authError: string | null;
  signOut: () => Promise<{ error: string | null }>;
}

export function useAuth(): UseAuthResult {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    async function restoreSession() {
      const { data, error } = await supabase.auth.getSession();

      if (!isMounted) return;

      if (error) {
        setAuthError(error.message);
      } else {
        setSession(data.session);
      }

      setLoading(false);
    }

    restoreSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!isMounted) return;
      setSession(nextSession);
      setAuthError(null);
      setLoading(false);
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const currentUser = session?.user ?? null;
  const userId = currentUser?.id ?? null;
  const metadataUsername = getNonEmptyString(
    currentUser?.user_metadata?.username,
  );

  useEffect(() => {
    let cancelled = false;

    setProfile(null);

    if (!userId || metadataUsername) {
      return;
    }

    async function loadProfile() {
      if (!userId) return;
      const loadedProfile = await fetchOwnProfile(userId);
      if (!cancelled) {
        setProfile(loadedProfile);
      }
    }

    loadProfile();

    return () => {
      cancelled = true;
    };
  }, [userId, metadataUsername]);

  async function signOut(): Promise<{ error: string | null }> {
    const { error } = await supabase.auth.signOut();
    if (error) {
      return { error: error.message };
    }
    return { error: null };
  }

  return {
    session,
    user: currentUser,
    profile,
    loading,
    authError,
    signOut,
  };
}
