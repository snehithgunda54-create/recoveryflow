import { useState } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuthMode } from './AuthForm';

const { mockSignInWithPassword, mockSignUp } = vi.hoisted(() => ({
  mockSignInWithPassword: vi.fn(),
  mockSignUp: vi.fn(),
}));

vi.mock('../lib/supabase', () => ({
  supabase: {
    auth: {
      signInWithPassword: mockSignInWithPassword,
      signUp: mockSignUp,
    },
  },
}));

import { AuthForm } from './AuthForm';

function ControlledAuthForm({
  initialMode = 'signin',
  contextPrompt,
  onSuccess,
  onModeChangeSpy,
}: {
  initialMode?: AuthMode;
  contextPrompt?: string | null;
  onSuccess?: () => void;
  onModeChangeSpy?: (mode: AuthMode) => void;
}) {
  const [mode, setMode] = useState<AuthMode>(initialMode);

  return (
    <AuthForm
      mode={mode}
      contextPrompt={contextPrompt}
      onSuccess={onSuccess}
      onModeChange={(nextMode) => {
        onModeChangeSpy?.(nextMode);
        setMode(nextMode);
      }}
    />
  );
}

describe('AuthForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('validates required email and password fields before submitting', async () => {
    const user = userEvent.setup();
    render(<ControlledAuthForm />);

    await user.click(screen.getByRole('button', { name: 'Sign In' }));

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Please enter both your email address and password.',
    );
    expect(mockSignInWithPassword).not.toHaveBeenCalled();
  });

  it('enforces minimum password length of 6 characters in sign-up mode', async () => {
    const user = userEvent.setup();
    render(<ControlledAuthForm initialMode="signup" />);

    await user.type(screen.getByLabelText('Username'), 'campus_user');
    await user.type(
      screen.getByLabelText('Campus or personal email'),
      'student@university.edu',
    );
    await user.type(screen.getByLabelText('Password'), '12345');
    await user.click(screen.getByRole('button', { name: 'Create Account' }));

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Password must be at least 6 characters long.',
    );
    expect(mockSignUp).not.toHaveBeenCalled();
  });

  it('submits trimmed credentials for sign-in and calls onSuccess when session is returned', async () => {
    const user = userEvent.setup();
    const onSuccess = vi.fn();

    mockSignInWithPassword.mockResolvedValue({
      data: { session: { access_token: 'tok-1' }, user: { id: 'u-1' } },
      error: null,
    });

    render(
      <ControlledAuthForm
        contextPrompt="Sign in to report a lost item."
        onSuccess={onSuccess}
      />,
    );

    expect(
      screen.getByText('Sign in to report a lost item.'),
    ).toBeInTheDocument();

    await user.type(
      screen.getByLabelText('Campus or personal email'),
      '  student@university.edu  ',
    );
    await user.type(screen.getByLabelText('Password'), 'secret123');
    await user.click(screen.getByRole('button', { name: 'Sign In' }));

    expect(mockSignInWithPassword).toHaveBeenCalledWith({
      email: 'student@university.edu',
      password: 'secret123',
    });
    expect(onSuccess).toHaveBeenCalledTimes(1);
  });

  it('handles sign-up with immediate session, trims username, and calls onSuccess', async () => {
    const user = userEvent.setup();
    const onSuccess = vi.fn();

    mockSignUp.mockResolvedValue({
      data: { session: { access_token: 'tok-2' }, user: { id: 'u-2' } },
      error: null,
    });

    render(<ControlledAuthForm initialMode="signup" onSuccess={onSuccess} />);

    await user.type(screen.getByLabelText('Username'), '  alex_rivera.9  ');
    await user.type(
      screen.getByLabelText('Campus or personal email'),
      'new@university.edu',
    );
    await user.type(screen.getByLabelText('Password'), 'password123');
    await user.click(screen.getByRole('button', { name: 'Create Account' }));

    expect(mockSignUp).toHaveBeenCalledWith({
      email: 'new@university.edu',
      password: 'password123',
      options: {
        data: {
          username: 'alex_rivera.9',
        },
      },
    });
    expect(onSuccess).toHaveBeenCalledTimes(1);
  });

  it('displays email-confirmation notice and clears password when sign-up requires confirmation', async () => {
    const user = userEvent.setup();
    const onSuccess = vi.fn();

    mockSignUp.mockResolvedValue({
      data: {
        session: null,
        user: { id: 'u-3', identities: [{ id: 'ident-1' }] },
      },
      error: null,
    });

    render(<ControlledAuthForm initialMode="signup" onSuccess={onSuccess} />);

    const passwordInput = screen.getByLabelText('Password');
    await user.type(screen.getByLabelText('Username'), 'verify-user');
    await user.type(
      screen.getByLabelText('Campus or personal email'),
      'verify@university.edu',
    );
    await user.type(passwordInput, 'password123');
    await user.click(screen.getByRole('button', { name: 'Create Account' }));

    expect(screen.getByRole('status')).toHaveTextContent(
      'Confirmation email sent to verify@university.edu. Please check your inbox and verify your email before signing in.',
    );
    expect(passwordInput).toHaveValue('');
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it('detects existing account when sign-up returns an empty identities array', async () => {
    const user = userEvent.setup();

    mockSignUp.mockResolvedValue({
      data: {
        session: null,
        user: { id: 'u-existing', identities: [] },
      },
      error: null,
    });

    render(<ControlledAuthForm initialMode="signup" />);

    await user.type(screen.getByLabelText('Username'), 'existing_user');
    await user.type(
      screen.getByLabelText('Campus or personal email'),
      'existing@university.edu',
    );
    await user.type(screen.getByLabelText('Password'), 'password123');
    await user.click(screen.getByRole('button', { name: 'Create Account' }));

    expect(screen.getByRole('alert')).toHaveTextContent(
      'An account with this email already exists. Please sign in instead.',
    );
  });

  it('formats common Supabase auth error messages and fallback errors cleanly', async () => {
    const user = userEvent.setup();
    render(<ControlledAuthForm />);

    await user.type(
      screen.getByLabelText('Campus or personal email'),
      'user@university.edu',
    );
    await user.type(screen.getByLabelText('Password'), 'password123');

    const errorMappings: Array<[string, string]> = [
      [
        'Invalid login credentials',
        'Incorrect email or password. Please check your credentials and try again.',
      ],
      [
        'Email not confirmed',
        'Your email address has not been confirmed yet. Please check your inbox for the confirmation link.',
      ],
      [
        'User already registered',
        'An account with this email already exists. Try signing in instead.',
      ],
      [
        'Password should be at least 6 characters',
        'Password must be at least 6 characters long.',
      ],
      [
        'Unable to validate email address: invalid format',
        'Please enter a valid email address.',
      ],
      ['Rate limit exceeded', 'Rate limit exceeded'],
    ];

    for (const [rawError, expectedMessage] of errorMappings) {
      mockSignInWithPassword.mockResolvedValueOnce({
        data: { session: null, user: null },
        error: { message: rawError },
      });

      await user.click(screen.getByRole('button', { name: 'Sign In' }));
      expect(screen.getByRole('alert')).toHaveTextContent(expectedMessage);
    }
  });

  it('displays an unexpected error alert when authentication throws', async () => {
    const user = userEvent.setup();
    mockSignInWithPassword.mockRejectedValue(new Error('Network down'));

    render(<ControlledAuthForm />);

    await user.type(
      screen.getByLabelText('Campus or personal email'),
      'user@university.edu',
    );
    await user.type(screen.getByLabelText('Password'), 'password123');
    await user.click(screen.getByRole('button', { name: 'Sign In' }));

    expect(screen.getByRole('alert')).toHaveTextContent(
      'An unexpected error occurred while connecting to authentication. Please try again.',
    );
  });

  it('toggles password visibility between password and text input types', async () => {
    const user = userEvent.setup();
    render(<ControlledAuthForm />);

    const passwordInput = screen.getByLabelText('Password');
    expect(passwordInput).toHaveAttribute('type', 'password');

    await user.click(screen.getByRole('button', { name: 'Show password' }));
    expect(passwordInput).toHaveAttribute('type', 'text');

    await user.click(screen.getByRole('button', { name: 'Hide password' }));
    expect(passwordInput).toHaveAttribute('type', 'password');
  });

  it('shows loading state and disables inputs while sign-in is in progress', async () => {
    const user = userEvent.setup();
    let resolveSignIn!: (value: unknown) => void;
    mockSignInWithPassword.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveSignIn = resolve;
        }),
    );

    render(<ControlledAuthForm />);

    const emailInput = screen.getByLabelText('Campus or personal email');
    const passwordInput = screen.getByLabelText('Password');

    await user.type(emailInput, 'user@university.edu');
    await user.type(passwordInput, 'password123');
    await user.click(screen.getByRole('button', { name: 'Sign In' }));

    const submittingButton = screen.getByRole('button', {
      name: 'Signing in...',
    });
    expect(submittingButton).toBeDisabled();
    expect(emailInput).toBeDisabled();
    expect(passwordInput).toBeDisabled();

    resolveSignIn({
      data: { session: { access_token: 'tok' }, user: { id: 'u1' } },
      error: null,
    });

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: 'Sign In' }),
      ).not.toBeDisabled();
    });
  });

  it('switches modes via tabs and clears existing error messages', async () => {
    const user = userEvent.setup();
    const modeSpy = vi.fn();

    render(<ControlledAuthForm onModeChangeSpy={modeSpy} />);

    await user.click(screen.getByRole('button', { name: 'Sign In' }));
    expect(screen.getByRole('alert')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Create Account' }));
    expect(modeSpy).toHaveBeenCalledWith('signup');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Create Account' }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Sign In' }));
    expect(modeSpy).toHaveBeenCalledWith('signin');
    expect(screen.getByRole('button', { name: 'Sign In' })).toBeInTheDocument();
  });

  it('formats and displays sign-up errors returned by Supabase', async () => {
    const user = userEvent.setup();
    mockSignUp.mockResolvedValueOnce({
      data: { session: null, user: null },
      error: { message: 'User already registered' },
    });

    render(<ControlledAuthForm initialMode="signup" />);

    await user.type(screen.getByLabelText('Username'), 'campus_member');
    await user.type(
      screen.getByLabelText('Campus or personal email'),
      'existing@university.edu',
    );
    await user.type(screen.getByLabelText('Password'), 'password123');
    await user.click(screen.getByRole('button', { name: 'Create Account' }));

    expect(screen.getByRole('alert')).toHaveTextContent(
      'An account with this email already exists. Try signing in instead.',
    );
  });

  it('renders Username, Email, and Password in exact order for Sign Up, and only Email and Password for Sign In', async () => {
    const user = userEvent.setup();
    const { container } = render(<ControlledAuthForm initialMode="signin" />);

    const signInInputs = Array.from(container.querySelectorAll('input')).map(
      (input) => input.getAttribute('name'),
    );
    expect(signInInputs).toEqual(['email', 'password']);
    expect(screen.queryByLabelText('Username')).not.toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Create Account' }));

    const signUpInputs = Array.from(container.querySelectorAll('input')).map(
      (input) => input.getAttribute('name'),
    );
    expect(signUpInputs).toEqual(['username', 'email', 'password']);

    await user.click(screen.getByRole('tab', { name: 'Sign In' }));
    const switchedBackInputs = Array.from(
      container.querySelectorAll('input'),
    ).map((input) => input.getAttribute('name'));
    expect(switchedBackInputs).toEqual(['email', 'password']);
  });

  it('validates missing, out-of-range, and invalid-character usernames during Sign Up', async () => {
    const user = userEvent.setup();
    render(<ControlledAuthForm initialMode="signup" />);

    const usernameInput = screen.getByLabelText('Username');
    await user.type(
      screen.getByLabelText('Campus or personal email'),
      'student@university.edu',
    );
    await user.type(screen.getByLabelText('Password'), 'password123');

    // Empty / whitespace username
    await user.type(usernameInput, '   ');
    await user.click(screen.getByRole('button', { name: 'Create Account' }));
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Please enter your username, email address, and password.',
    );

    // Too short (< 3)
    await user.clear(usernameInput);
    await user.type(usernameInput, 'ab');
    await user.click(screen.getByRole('button', { name: 'Create Account' }));
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Username must be between 3 and 30 characters.',
    );

    // Invalid characters
    await user.clear(usernameInput);
    await user.type(usernameInput, 'bad user!');
    await user.click(screen.getByRole('button', { name: 'Create Account' }));
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Username may only contain letters, numbers, underscores, periods, and hyphens.',
    );

    expect(mockSignUp).not.toHaveBeenCalled();
  });

  it('formats duplicate-username and format constraint database errors cleanly', async () => {
    const user = userEvent.setup();
    render(<ControlledAuthForm initialMode="signup" />);

    await user.type(screen.getByLabelText('Username'), 'taken_name');
    await user.type(
      screen.getByLabelText('Campus or personal email'),
      'student@university.edu',
    );
    await user.type(screen.getByLabelText('Password'), 'password123');

    mockSignUp.mockResolvedValueOnce({
      data: { session: null, user: null },
      error: {
        message:
          'duplicate key value violates unique constraint "idx_profiles_username_unique"',
      },
    });
    await user.click(screen.getByRole('button', { name: 'Create Account' }));
    expect(screen.getByRole('alert')).toHaveTextContent(
      'This username is already taken. Please choose a different username.',
    );

    mockSignUp.mockResolvedValueOnce({
      data: { session: null, user: null },
      error: {
        message:
          'new row for relation "profiles" violates check constraint "profiles_username_format"',
      },
    });
    await user.click(screen.getByRole('button', { name: 'Create Account' }));
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Username must be 3–30 characters using only letters, numbers, underscores, periods, and hyphens.',
    );
  });
});
