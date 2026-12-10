import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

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

import { AuthModal } from './AuthModal';

describe('AuthModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders nothing when isOpen is false and ignores Escape', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    const { container } = render(
      <AuthModal
        isOpen={false}
        mode="signin"
        onModeChange={vi.fn()}
        onClose={onClose}
      />,
    );

    expect(container).toBeEmptyDOMElement();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('displays the sign-in heading when mode is signin', () => {
    render(
      <AuthModal
        isOpen={true}
        mode="signin"
        onModeChange={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    expect(
      screen.getByRole('dialog', { name: 'Sign in to RecoveryFlow' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Sign in to RecoveryFlow' }),
    ).toBeInTheDocument();
  });

  it('displays the sign-up heading when mode is signup', () => {
    render(
      <AuthModal
        isOpen={true}
        mode="signup"
        onModeChange={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    expect(
      screen.getByRole('dialog', { name: 'Join RecoveryFlow' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Join RecoveryFlow' }),
    ).toBeInTheDocument();
  });

  it('calls onClose when Escape is pressed or the backdrop/close button is clicked, but not when clicking modal content', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    render(
      <AuthModal
        isOpen={true}
        mode="signin"
        onModeChange={vi.fn()}
        onClose={onClose}
      />,
    );

    // Clicking inside the dialog card should not dismiss the modal.
    await user.click(
      screen.getByRole('heading', { name: 'Sign in to RecoveryFlow' }),
    );
    expect(onClose).not.toHaveBeenCalled();

    // Clicking the backdrop element itself triggers onClose.
    await user.click(screen.getByRole('dialog'));
    expect(onClose).toHaveBeenCalledTimes(1);

    // Pressing Escape triggers onClose.
    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(2);

    // Clicking the close icon button triggers onClose.
    await user.click(
      screen.getByRole('button', { name: 'Close authentication dialog' }),
    );
    expect(onClose).toHaveBeenCalledTimes(3);
  });
});
