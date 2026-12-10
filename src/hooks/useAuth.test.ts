import { act, renderHook, waitFor } from '@testing-library/react';
import type { AuthChangeEvent, Session, User } from '@supabase/supabase-js';
import { beforeEach, describe, expect, it, vi } from 'vitest';

type AuthStateCallback = (
  event: AuthChangeEvent,
  session: Session | null,
) => void;

const {
  mockGetSession,
  mockOnAuthStateChange,
  mockSignOut,
  mockUnsubscribe,
  mockFetchOwnProfile,
} = vi.hoisted(() => ({
  mockGetSession: vi.fn(),
  mockOnAuthStateChange: vi.fn(),
  mockSignOut: vi.fn(),
  mockUnsubscribe: vi.fn(),
  mockFetchOwnProfile: vi.fn(),
}));

vi.mock('../lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: mockGetSession,
      onAuthStateChange: mockOnAuthStateChange,
      signOut: mockSignOut,
    },
  },
}));

vi.mock('../lib/profile', () => ({
  fetchOwnProfile: mockFetchOwnProfile,
}));

import { useAuth } from './useAuth';

function buildSession(
  overrides: {
    userId?: string;
    email?: string;
    accessToken?: string;
    username?: string;
  } = {},
): Session {
  const userId = overrides.userId ?? 'user-1';
  const email = overrides.email ?? 'alice@campus.edu';

  const user = {
    id: userId,
    aud: 'authenticated',
    role: 'authenticated',
    email,
    app_metadata: { provider: 'email', providers: ['email'] },
    user_metadata: overrides.username ? { username: overrides.username } : {},
    created_at: '2026-12-10T10:00:00Z',
  } as User;

  return {
    access_token: overrides.accessToken ?? 'access-token-1',
    refresh_token: 'refresh-token-1',
    token_type: 'bearer',
    expires_in: 3600,
    user,
  } as Session;
}

describe('useAuth', () => {
  let capturedAuthCallback: AuthStateCallback | null = null;

  beforeEach(() => {
    vi.clearAllMocks();
    capturedAuthCallback = null;

    mockOnAuthStateChange.mockImplementation((callback: AuthStateCallback) => {
      capturedAuthCallback = callback;
      return {
        data: {
          subscription: {
            unsubscribe: mockUnsubscribe,
          },
        },
      };
    });

    mockGetSession.mockResolvedValue({
      data: { session: null },
      error: null,
    });

    mockSignOut.mockResolvedValue({ error: null });
    mockFetchOwnProfile.mockResolvedValue(null);
  });

  it('restores an existing session on mount and sets loading to false', async () => {
    const existingSession = buildSession({
      userId: 'user-alice',
      email: 'alice@campus.edu',
    });
    mockGetSession.mockResolvedValueOnce({
      data: { session: existingSession },
      error: null,
    });

    const { result } = renderHook(() => useAuth());

    expect(result.current.loading).toBe(true);

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.session).toEqual(existingSession);
    expect(result.current.user).toEqual(existingSession.user);
    expect(result.current.authError).toBeNull();
  });

  it('sets authError and clears loading when session restoration fails', async () => {
    mockGetSession.mockResolvedValueOnce({
      data: { session: null },
      error: { message: 'Unable to reach Supabase auth service' },
    });

    const { result } = renderHook(() => useAuth());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.session).toBeNull();
    expect(result.current.user).toBeNull();
    expect(result.current.authError).toBe(
      'Unable to reach Supabase auth service',
    );
  });

  it('updates session on auth state changes, clears authError, and unsubscribes on unmount', async () => {
    mockGetSession.mockResolvedValueOnce({
      data: { session: null },
      error: { message: 'Initial session error' },
    });

    const { result, unmount } = renderHook(() => useAuth());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });
    expect(result.current.authError).toBe('Initial session error');
    expect(capturedAuthCallback).not.toBeNull();

    const nextSession = buildSession({
      userId: 'user-bob',
      email: 'bob@campus.edu',
    });

    act(() => {
      capturedAuthCallback?.('SIGNED_IN', nextSession);
    });

    expect(result.current.session).toEqual(nextSession);
    expect(result.current.user).toEqual(nextSession.user);
    expect(result.current.authError).toBeNull();
    expect(result.current.loading).toBe(false);

    unmount();
    expect(mockUnsubscribe).toHaveBeenCalledTimes(1);

    // Triggering a late callback after unmount should be ignored by the isMounted guard.
    act(() => {
      capturedAuthCallback?.('SIGNED_OUT', null);
    });
    expect(result.current.session).toEqual(nextSession);
  });

  it('returns the error and preserves current session when signOut fails', async () => {
    const activeSession = buildSession({
      userId: 'user-alice',
      email: 'alice@campus.edu',
    });
    mockGetSession.mockResolvedValueOnce({
      data: { session: activeSession },
      error: null,
    });
    mockSignOut.mockResolvedValueOnce({
      error: { message: 'Sign out request failed' },
    });

    const { result } = renderHook(() => useAuth());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    let signOutResult: { error: string | null } | undefined;
    await act(async () => {
      signOutResult = await result.current.signOut();
    });

    expect(mockSignOut).toHaveBeenCalledTimes(1);
    expect(signOutResult).toEqual({ error: 'Sign out request failed' });
    expect(result.current.session).toEqual(activeSession);
    expect(result.current.user).toEqual(activeSession.user);
  });

  it('returns null error on signOut and clears session when auth state transitions to signed out', async () => {
    const activeSession = buildSession({
      userId: 'user-alice',
      email: 'alice@campus.edu',
    });
    mockGetSession.mockResolvedValueOnce({
      data: { session: activeSession },
      error: null,
    });
    mockSignOut.mockResolvedValueOnce({ error: null });

    const { result } = renderHook(() => useAuth());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    let signOutResult: { error: string | null } | undefined;
    await act(async () => {
      signOutResult = await result.current.signOut();
    });

    expect(mockSignOut).toHaveBeenCalledTimes(1);
    expect(signOutResult).toEqual({ error: null });

    act(() => {
      capturedAuthCallback?.('SIGNED_OUT', null);
    });

    expect(result.current.session).toBeNull();
    expect(result.current.user).toBeNull();
    expect(result.current.profile).toBeNull();
  });

  it('loads profile fallback when user_metadata.username is missing and skips fetch when present', async () => {
    mockFetchOwnProfile.mockResolvedValueOnce({
      username: 'Harsha',
      full_name: null,
    });
    const legacySession = buildSession({
      userId: 'user-legacy',
      email: 'harsha@campus.edu',
    });
    mockGetSession.mockResolvedValueOnce({
      data: { session: legacySession },
      error: null,
    });

    const { result } = renderHook(() => useAuth());

    await waitFor(() => {
      expect(result.current.profile).toEqual({
        username: 'Harsha',
        full_name: null,
      });
    });
    expect(mockFetchOwnProfile).toHaveBeenCalledWith('user-legacy');

    mockFetchOwnProfile.mockClear();
    const metadataSession = buildSession({
      userId: 'user-meta',
      email: 'meta@campus.edu',
      username: 'meta_user',
    });

    act(() => {
      capturedAuthCallback?.('SIGNED_IN', metadataSession);
    });

    await waitFor(() => {
      expect(result.current.user?.id).toBe('user-meta');
    });
    expect(result.current.profile).toBeNull();
    expect(mockFetchOwnProfile).not.toHaveBeenCalled();
  });
});
