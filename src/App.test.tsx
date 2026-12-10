import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { User } from '@supabase/supabase-js';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  mockUseAuth,
  mockFetchAvailableItems,
  mockFetchMyItems,
  mockFetchVisibleClaims,
} = vi.hoisted(() => ({
  mockUseAuth: vi.fn(),
  mockFetchAvailableItems: vi.fn(),
  mockFetchMyItems: vi.fn(),
  mockFetchVisibleClaims: vi.fn(),
}));

vi.mock('./hooks/useAuth', () => ({
  useAuth: mockUseAuth,
}));

vi.mock('./lib/supabase', () => ({
  supabase: {
    auth: {
      signInWithPassword: vi.fn(),
      signUp: vi.fn(),
    },
  },
}));

vi.mock('./lib/items', () => ({
  fetchAvailableItems: mockFetchAvailableItems,
  fetchMyItems: mockFetchMyItems,
  createItemReport: vi.fn(),
}));

vi.mock('./lib/claims', () => ({
  fetchVisibleClaims: mockFetchVisibleClaims,
  submitClaim: vi.fn(),
  withdrawPendingClaim: vi.fn(),
  reviewClaim: vi.fn(),
  markItemRecovered: vi.fn(),
}));

import { App } from './App';

function makeUser(overrides: Partial<User> = {}): User {
  return {
    id: 'user-1',
    aud: 'authenticated',
    role: 'authenticated',
    email: 'alice@campus.edu',
    app_metadata: { provider: 'email', providers: ['email'] },
    user_metadata: {},
    created_at: '2026-12-10T10:00:00Z',
    ...overrides,
  } as User;
}

describe('App', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFetchAvailableItems.mockResolvedValue({ data: [], error: null });
    mockFetchMyItems.mockResolvedValue({ data: [], error: null });
    mockFetchVisibleClaims.mockResolvedValue({ data: [], error: null });
  });

  it('shows session-restoration spinner while auth loading is true', () => {
    mockUseAuth.mockReturnValue({
      session: null,
      user: null,
      loading: true,
      authError: null,
      signOut: vi.fn().mockResolvedValue({ error: null }),
    });

    render(<App />);

    expect(
      screen.getByText('Restoring your campus session...'),
    ).toBeInTheDocument();
    expect(screen.getByText('Checking session...')).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: /Recover lost belongings/i }),
    ).not.toBeInTheDocument();
  });

  it('displays an authentication error alert when useAuth exposes authError', () => {
    mockUseAuth.mockReturnValue({
      session: null,
      user: null,
      loading: false,
      authError: 'Session restore failed',
      signOut: vi.fn().mockResolvedValue({ error: null }),
    });

    render(<App />);

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Authentication error: Session restore failed',
    );
  });

  it('renders the public landing page for guests and opens AuthModal with appropriate prompts and modes', async () => {
    const user = userEvent.setup();
    mockUseAuth.mockReturnValue({
      session: null,
      user: null,
      loading: false,
      authError: null,
      signOut: vi.fn().mockResolvedValue({ error: null }),
    });

    render(<App />);

    expect(
      screen.getByRole('heading', { name: /Recover lost belongings/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', {
        name: /A simple path back to your belongings/i,
      }),
    ).toBeInTheDocument();

    // Hero "Report Lost Item" opens Sign-In modal with context prompt.
    await user.click(screen.getByRole('button', { name: 'Report Lost Item' }));
    let dialog = screen.getByRole('dialog');
    expect(
      within(dialog).getByRole('heading', { name: 'Sign in to RecoveryFlow' }),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(
        'Sign in or create an account to report a lost item.',
      ),
    ).toBeInTheDocument();
    await user.click(
      within(dialog).getByRole('button', { name: 'Close authentication dialog' }),
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // Hero "Report Found Item" opens Sign-In modal with found context prompt.
    await user.click(screen.getByRole('button', { name: 'Report Found Item' }));
    dialog = screen.getByRole('dialog');
    expect(
      within(dialog).getByText(
        'Sign in or create an account to report a found item.',
      ),
    ).toBeInTheDocument();
    await user.click(
      within(dialog).getByRole('button', { name: 'Close authentication dialog' }),
    );

    // Bottom CTA "Create Account" opens Sign-Up modal.
    await user.click(screen.getByRole('button', { name: 'Create Account' }));
    dialog = screen.getByRole('dialog');
    expect(
      within(dialog).getByRole('heading', { name: 'Join RecoveryFlow' }),
    ).toBeInTheDocument();
  });

  it('renders Dashboard when user is authenticated and keeps AuthModal closed', async () => {
    mockUseAuth.mockReturnValue({
      session: null,
      user: makeUser({
        email: 'student@campus.edu',
        user_metadata: { username: 'Harsha' },
      }),
      profile: null,
      loading: false,
      authError: null,
      signOut: vi.fn().mockResolvedValue({ error: null }),
    });

    render(<App />);

    expect(
      await screen.findByRole('heading', {
        name: 'Hello, Harsha!',
      }),
    ).toBeInTheDocument();
    expect(
      within(
        screen.getByRole('navigation', { name: 'Primary navigation' }),
      ).getByText('Harsha'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/student@campus\.edu/i)).not.toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: /Recover lost belongings/i }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('resets Dashboard state and refetches when switching to a different authenticated user ID', async () => {
    mockUseAuth.mockReturnValue({
      session: null,
      user: makeUser({
        id: 'user-a',
        email: 'alice@campus.edu',
        user_metadata: { username: 'Alice' },
      }),
      profile: null,
      loading: false,
      authError: null,
      signOut: vi.fn().mockResolvedValue({ error: null }),
    });

    const { rerender } = render(<App />);

    expect(
      await screen.findByRole('heading', { name: 'Hello, Alice!' }),
    ).toBeInTheDocument();
    expect(mockFetchAvailableItems).toHaveBeenCalledTimes(1);

    mockUseAuth.mockReturnValue({
      session: null,
      user: makeUser({
        id: 'user-b',
        email: 'bob@campus.edu',
        user_metadata: { username: 'Bob' },
      }),
      profile: null,
      loading: false,
      authError: null,
      signOut: vi.fn().mockResolvedValue({ error: null }),
    });

    rerender(<App />);

    expect(
      await screen.findByRole('heading', { name: 'Hello, Bob!' }),
    ).toBeInTheDocument();
    expect(mockFetchAvailableItems).toHaveBeenCalledTimes(2);
  });
});
