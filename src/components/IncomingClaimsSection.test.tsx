import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ClaimRecord } from '../types/claim';
import type { ItemRecord } from '../types/item';

const { mockReviewClaim } = vi.hoisted(() => ({
  mockReviewClaim: vi.fn(),
}));

vi.mock('../lib/claims', () => ({
  reviewClaim: mockReviewClaim,
}));

import { IncomingClaimsSection } from './IncomingClaimsSection';

function makeOwnerItem(overrides: Partial<ItemRecord> = {}): ItemRecord {
  return {
    id: 'item-1',
    user_id: 'owner-1',
    item_name: 'Blue Backpack',
    category: 'Bags & Backpacks',
    description: 'Found in library',
    image_url: null,
    location: 'Main Library',
    report_date: '2026-12-10',
    item_type: 'found',
    status: 'open',
    created_at: '2026-12-10T10:00:00Z',
    ...overrides,
  };
}

function makeClaim(overrides: Partial<ClaimRecord> = {}): ClaimRecord {
  return {
    id: 'claim-1',
    item_id: 'item-1',
    claimant_id: 'claimant-1',
    verification_answers: {
      identifying_features: 'Initials AB on tag',
      contents_or_proof: 'Graphing calculator inside',
    },
    status: 'pending',
    created_at: '2026-12-10T11:00:00Z',
    ...overrides,
  };
}

describe('IncomingClaimsSection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders loading, empty, and load-error states', () => {
    const { rerender } = render(
      <IncomingClaimsSection
        claims={[]}
        myItemsById={new Map()}
        loading={true}
        error={null}
        onReviewed={vi.fn()}
      />,
    );
    expect(screen.getByText('Loading incoming claims...')).toBeInTheDocument();

    rerender(
      <IncomingClaimsSection
        claims={[]}
        myItemsById={new Map()}
        loading={false}
        error="Permission denied"
        onReviewed={vi.fn()}
      />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Could not load incoming claims: Permission denied',
    );

    rerender(
      <IncomingClaimsSection
        claims={[]}
        myItemsById={new Map()}
        loading={false}
        error={null}
        onReviewed={vi.fn()}
      />,
    );
    expect(screen.getByText('No incoming claims yet')).toBeInTheDocument();
  });

  it('shows Approve and Reject only for pending claims on open or matched items', () => {
    const openItem = makeOwnerItem({
      id: 'item-open',
      item_name: 'Open Backpack',
      status: 'open',
    });
    const matchedItem = makeOwnerItem({
      id: 'item-matched',
      item_name: 'Matched Keys',
      status: 'matched',
    });
    const claimedItem = makeOwnerItem({
      id: 'item-claimed',
      item_name: 'Claimed Wallet',
      status: 'claimed',
    });

    const myItemsById = new Map<string, ItemRecord>([
      [openItem.id, openItem],
      [matchedItem.id, matchedItem],
      [claimedItem.id, claimedItem],
    ]);

    const claims = [
      makeClaim({ id: 'c-open-pending', item_id: 'item-open', status: 'pending' }),
      makeClaim({
        id: 'c-matched-pending',
        item_id: 'item-matched',
        status: 'pending',
      }),
      makeClaim({
        id: 'c-approved',
        item_id: 'item-open',
        status: 'approved',
      }),
      makeClaim({
        id: 'c-rejected',
        item_id: 'item-open',
        status: 'rejected',
      }),
      makeClaim({
        id: 'c-claimed-item',
        item_id: 'item-claimed',
        status: 'pending',
      }),
    ];

    render(
      <IncomingClaimsSection
        claims={claims}
        myItemsById={myItemsById}
        loading={false}
        error={null}
        onReviewed={vi.fn()}
      />,
    );

    expect(screen.getAllByText('Open Backpack')).toHaveLength(3);
    expect(screen.getByText('Matched Keys')).toBeInTheDocument();
    expect(screen.getByText('Claimed Wallet')).toBeInTheDocument();
    expect(screen.getAllByText('Initials AB on tag')).toHaveLength(5);
    expect(screen.getByText('3 pending review')).toBeInTheDocument();
    expect(screen.getByText('5 total')).toBeInTheDocument();

    // Only the 2 pending claims on open/matched items should show Approve & Reject
    expect(screen.getAllByRole('button', { name: 'Approve' })).toHaveLength(2);
    expect(screen.getAllByRole('button', { name: 'Reject' })).toHaveLength(2);
  });

  it('approves a pending claim, shows status banner, and calls onReviewed', async () => {
    const user = userEvent.setup();
    const onReviewed = vi.fn();
    const item = makeOwnerItem({ id: 'item-1', status: 'open' });
    const claim = makeClaim({ id: 'claim-1', item_id: 'item-1', status: 'pending' });

    mockReviewClaim.mockResolvedValue({
      data: { ...claim, status: 'approved' },
      error: null,
    });

    render(
      <IncomingClaimsSection
        claims={[claim]}
        myItemsById={new Map([[item.id, item]])}
        loading={false}
        error={null}
        onReviewed={onReviewed}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Approve' }));

    expect(mockReviewClaim).toHaveBeenCalledWith('claim-1', 'approved');
    expect(screen.getByRole('status')).toHaveTextContent(
      'Claim approved! Competing pending claims were rejected and the item is now marked Claimed.',
    );
    expect(onReviewed).toHaveBeenCalledTimes(1);
  });

  it('rejects a pending claim, shows status banner, and calls onReviewed', async () => {
    const user = userEvent.setup();
    const onReviewed = vi.fn();
    const item = makeOwnerItem({ id: 'item-1', status: 'matched' });
    const claim = makeClaim({ id: 'claim-2', item_id: 'item-1', status: 'pending' });

    mockReviewClaim.mockResolvedValue({
      data: { ...claim, status: 'rejected' },
      error: null,
    });

    render(
      <IncomingClaimsSection
        claims={[claim]}
        myItemsById={new Map([[item.id, item]])}
        loading={false}
        error={null}
        onReviewed={onReviewed}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Reject' }));

    expect(mockReviewClaim).toHaveBeenCalledWith('claim-2', 'rejected');
    expect(screen.getByRole('status')).toHaveTextContent(
      'Claim rejected. Your item remains open for other verification requests.',
    );
    expect(onReviewed).toHaveBeenCalledTimes(1);
  });

  it('displays RPC error and does not call onReviewed when review fails', async () => {
    const user = userEvent.setup();
    const onReviewed = vi.fn();
    const item = makeOwnerItem({ id: 'item-1', status: 'open' });
    const claim = makeClaim({ id: 'claim-1', item_id: 'item-1', status: 'pending' });

    mockReviewClaim.mockResolvedValue({
      data: null,
      error: 'Only the item owner can review claims',
    });

    render(
      <IncomingClaimsSection
        claims={[claim]}
        myItemsById={new Map([[item.id, item]])}
        loading={false}
        error={null}
        onReviewed={onReviewed}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Approve' }));

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Could not update claim: Only the item owner can review claims',
    );
    expect(onReviewed).not.toHaveBeenCalled();
  });

  it('prevents repeated concurrent review actions while RPC is pending', async () => {
    const user = userEvent.setup();
    const onReviewed = vi.fn();
    const item = makeOwnerItem({ id: 'item-1', status: 'open' });
    const claim = makeClaim({ id: 'claim-1', item_id: 'item-1', status: 'pending' });

    let resolveRpc!: (value: unknown) => void;
    mockReviewClaim.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveRpc = resolve;
        }),
    );

    render(
      <IncomingClaimsSection
        claims={[claim]}
        myItemsById={new Map([[item.id, item]])}
        loading={false}
        error={null}
        onReviewed={onReviewed}
      />,
    );

    const approveBtn = screen.getByRole('button', { name: 'Approve' });
    const rejectBtn = screen.getByRole('button', { name: 'Reject' });

    await user.click(approveBtn);

    expect(
      screen.getByRole('button', { name: 'Approving...' }),
    ).toBeDisabled();
    expect(rejectBtn).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Approving...' }));
    await user.click(rejectBtn);
    expect(mockReviewClaim).toHaveBeenCalledTimes(1);

    resolveRpc({ data: { ...claim, status: 'approved' }, error: null });

    await waitFor(() => {
      expect(onReviewed).toHaveBeenCalledTimes(1);
    });
  });

  it('displays lost item badge and raw item-ID fallback when parent item is absent', () => {
    const lostItem = makeOwnerItem({
      id: 'item-lost-own',
      item_name: 'Lost Chemistry Textbook',
      item_type: 'lost',
      status: 'open',
    });
    const claimOnLost = makeClaim({
      id: 'claim-lost',
      item_id: 'item-lost-own',
      status: 'pending',
    });
    const orphanedClaim = makeClaim({
      id: 'claim-orphan',
      item_id: 'item-missing-99',
      status: 'rejected',
    });

    render(
      <IncomingClaimsSection
        claims={[claimOnLost, orphanedClaim]}
        myItemsById={new Map([[lostItem.id, lostItem]])}
        loading={false}
        error={null}
        onReviewed={vi.fn()}
      />,
    );

    expect(screen.getByText('lost')).toBeInTheDocument();
    expect(screen.getByText('Lost Chemistry Textbook')).toBeInTheDocument();
    expect(screen.getByText('Item item-missing-99')).toBeInTheDocument();
  });
});
