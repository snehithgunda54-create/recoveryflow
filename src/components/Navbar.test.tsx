import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { User } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';
import { Navbar } from './Navbar';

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

describe('Navbar', () => {
  it('shows "Checking session..." while authLoading is true', () => {
    render(
      <Navbar
        user={null}
        authLoading={true}
        onOpenSignIn={vi.fn()}
        onOpenSignUp={vi.fn()}
        onSignOut={vi.fn().mockResolvedValue({ error: null })}
      />,
    );

    expect(screen.getByText('Checking session...')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Sign In' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Sign Up' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Sign Out' }),
    ).not.toBeInTheDocument();
  });

  it('shows guest navigation and triggers sign-in and sign-up callbacks when no user is authenticated', async () => {
    const user = userEvent.setup();
    const onOpenSignIn = vi.fn();
    const onOpenSignUp = vi.fn();

    render(
      <Navbar
        user={null}
        authLoading={false}
        onOpenSignIn={onOpenSignIn}
        onOpenSignUp={onOpenSignUp}
        onSignOut={vi.fn().mockResolvedValue({ error: null })}
      />,
    );

    expect(screen.getByRole('link', { name: 'How It Works' })).toHaveAttribute(
      'href',
      '#how-it-works',
    );
    expect(
      screen.queryByRole('button', { name: 'Sign Out' }),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Sign In' }));
    await user.click(screen.getByRole('button', { name: 'Sign Up' }));

    expect(onOpenSignIn).toHaveBeenCalledTimes(1);
    expect(onOpenSignUp).toHaveBeenCalledTimes(1);
  });

  it('shows authenticated navigation with user email and omits guest auth controls', () => {
    render(
      <Navbar
        user={makeUser({ email: 'bob@campus.edu' })}
        authLoading={false}
        onOpenSignIn={vi.fn()}
        onOpenSignUp={vi.fn()}
        onSignOut={vi.fn().mockResolvedValue({ error: null })}
      />,
    );

    expect(screen.getByText('bob@campus.edu')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Sign Out' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'How It Works' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Sign In' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Sign Up' }),
    ).not.toBeInTheDocument();
  });

  it('calls onSignOut, displays "Signing out...", and disables the button while pending', async () => {
    const user = userEvent.setup();
    let resolveSignOut: ((value: { error: string | null }) => void) | undefined;
    const onSignOut = vi.fn(
      () =>
        new Promise<{ error: string | null }>((resolve) => {
          resolveSignOut = resolve;
        }),
    );

    render(
      <Navbar
        user={makeUser()}
        authLoading={false}
        onOpenSignIn={vi.fn()}
        onOpenSignUp={vi.fn()}
        onSignOut={onSignOut}
      />,
    );

    const signOutButton = screen.getByRole('button', { name: 'Sign Out' });
    await user.click(signOutButton);

    expect(onSignOut).toHaveBeenCalledTimes(1);

    const pendingButton = screen.getByRole('button', {
      name: 'Signing out...',
    });
    expect(pendingButton).toBeDisabled();

    resolveSignOut?.({ error: null });

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Sign Out' })).toBeEnabled();
    });
  });
});
