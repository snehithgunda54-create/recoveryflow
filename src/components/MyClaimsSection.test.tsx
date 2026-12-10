import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ClaimRecord } from '../types/claim';

const { mockWithdrawPendingClaim } = vi.hoisted(() => ({
  mockWithdrawPendingClaim: vi.fn(),
}));

vi.mock('../lib/claims', () => ({
  withdrawPendingClaim: mockWithdrawPendingClaim,
}));

import { MyClaimsSection } from './MyClaimsSection';

function makeClaim(overrides: Partial<ClaimRecord> = {}): ClaimRecord {
  return {
    id: 'claim-1',
    item_id: 'item-1',
    claimant_id: 'user-1',
    verification_answers: {
      identifying_features: 'Scratch on lid',
      contents_or_proof: 'Serial ending 9021',
    },
    status: 'pending',
    created_at: '2026-12-10T11:00:00Z',
    ...overrides,
  };
}

describe('MyClaimsSection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders loading, empty, and load-error states', () => {
    const { rerender } = render(
      <MyClaimsSection
        claims={[]}
        loading={true}
        error={null}
        onRefresh={vi.fn()}
      />,
    );
    expect(
      screen.getByText('Loading your submitted claims...'),
    ).toBeInTheDocument();

    rerender(
      <MyClaimsSection
        claims={[]}
        loading={false}
        error="Failed to fetch"
        onRefresh={vi.fn()}
      />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Could not load your claims: Failed to fetch',
    );

    rerender(
      <MyClaimsSection
        claims={[]}
        loading={false}
        error={null}
        onRefresh={vi.fn()}
      />,
    );
    expect(screen.getByText('No claims submitted yet')).toBeInTheDocument();
  });

  it('shows Withdraw only for pending claims and displays approved pickup guidance', () => {
    const claims = [
      makeClaim({ id: 'c-pending', item_id: 'item-p', status: 'pending' }),
      makeClaim({ id: 'c-approved', item_id: 'item-a', status: 'approved' }),
      makeClaim({ id: 'c-rejected', item_id: 'item-r', status: 'rejected' }),
    ];

    render(
      <MyClaimsSection
        claims={claims}
        loading={false}
        error={null}
        onRefresh={vi.fn()}
      />,
    );

    expect(screen.getByText('3 claims')).toBeInTheDocument();
    expect(screen.getByText('Pending')).toBeInTheDocument();
    expect(screen.getByText('Approved')).toBeInTheDocument();
    expect(screen.getByText('Rejected')).toBeInTheDocument();
    expect(screen.getByText('Item ID: item-p')).toBeInTheDocument();
    expect(
      screen.getByText(
        /Your ownership claim was approved\. Please coordinate a safe campus pickup/,
      ),
    ).toBeInTheDocument();

    expect(screen.getAllByRole('button', { name: 'Withdraw' })).toHaveLength(1);
  });

  it('withdraws a pending claim, shows confirmation banner, and calls onRefresh', async () => {
    const user = userEvent.setup();
    const onRefresh = vi.fn();
    mockWithdrawPendingClaim.mockResolvedValue({ error: null });

    render(
      <MyClaimsSection
        claims={[makeClaim({ id: 'claim-1', status: 'pending' })]}
        loading={false}
        error={null}
        onRefresh={onRefresh}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Withdraw' }));

    expect(mockWithdrawPendingClaim).toHaveBeenCalledWith('claim-1');
    expect(screen.getByRole('status')).toHaveTextContent(
      'Pending claim withdrawn.',
    );
    expect(onRefresh).toHaveBeenCalledTimes(1);
  });

  it('displays zero-row withdrawal errors and generic service errors without calling onRefresh', async () => {
    const user = userEvent.setup();
    const onRefresh = vi.fn();

    mockWithdrawPendingClaim
      .mockResolvedValueOnce({
        error:
          'This claim can no longer be withdrawn because it is no longer pending.',
      })
      .mockResolvedValueOnce({ error: 'Network error' });

    render(
      <MyClaimsSection
        claims={[makeClaim({ id: 'claim-1', status: 'pending' })]}
        loading={false}
        error={null}
        onRefresh={onRefresh}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Withdraw' }));
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Could not withdraw claim: This claim can no longer be withdrawn because it is no longer pending.',
    );
    expect(onRefresh).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Withdraw' }));
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Could not withdraw claim: Network error',
    );
    expect(onRefresh).not.toHaveBeenCalled();
  });

  it('prevents repeated concurrent withdrawals while a withdraw request is pending', async () => {
    const user = userEvent.setup();
    const onRefresh = vi.fn();

    let resolveWithdraw!: (value: { error: string | null }) => void;
    mockWithdrawPendingClaim.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveWithdraw = resolve;
        }),
    );

    const claims = [
      makeClaim({ id: 'claim-1', status: 'pending' }),
      makeClaim({ id: 'claim-2', item_id: 'item-2', status: 'pending' }),
    ];

    render(
      <MyClaimsSection
        claims={claims}
        loading={false}
        error={null}
        onRefresh={onRefresh}
      />,
    );

    const withdrawButtons = screen.getAllByRole('button', { name: 'Withdraw' });
    await user.click(withdrawButtons[0]);

    const withdrawingButton = screen.getByRole('button', {
      name: 'Withdrawing...',
    });
    expect(withdrawingButton).toBeDisabled();
    expect(withdrawButtons[1]).toBeDisabled();

    await user.click(withdrawingButton);
    await user.click(withdrawButtons[1]);
    expect(mockWithdrawPendingClaim).toHaveBeenCalledTimes(1);

    resolveWithdraw({ error: null });

    await waitFor(() => {
      expect(onRefresh).toHaveBeenCalledTimes(1);
    });
  });
});
