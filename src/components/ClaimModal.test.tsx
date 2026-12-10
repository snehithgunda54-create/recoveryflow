import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ClaimRecord } from '../types/claim';
import type { AvailableItem } from '../types/item';

const { mockSubmitClaim } = vi.hoisted(() => ({
  mockSubmitClaim: vi.fn(),
}));

vi.mock('../lib/claims', () => ({
  submitClaim: mockSubmitClaim,
}));

import { ClaimModal } from './ClaimModal';

function makeFoundItem(overrides: Partial<AvailableItem> = {}): AvailableItem {
  return {
    id: 'found-item-1',
    item_name: 'Blue Backpack',
    category: 'Bags & Backpacks',
    description: 'Found near library entrance',
    image_url: null,
    location: 'Main Library',
    report_date: '2026-12-10',
    item_type: 'found',
    status: 'open',
    created_at: '2026-12-10T10:00:00Z',
    is_owner: false,
    ...overrides,
  };
}

function makeClaim(overrides: Partial<ClaimRecord> = {}): ClaimRecord {
  return {
    id: 'claim-1',
    item_id: 'found-item-1',
    claimant_id: 'user-2',
    verification_answers: {
      identifying_features: 'Tear on bottom left corner',
      contents_or_proof: 'Physics textbook inside',
    },
    status: 'pending',
    created_at: '2026-12-10T11:00:00Z',
    ...overrides,
  };
}

describe('ClaimModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders nothing when item is null', () => {
    const { container } = render(
      <ClaimModal item={null} onClose={vi.fn()} onSubmitted={vi.fn()} />,
    );

    expect(container.firstChild).toBeNull();
  });

  it('validates required verification answers and minimum character length', async () => {
    const user = userEvent.setup();
    render(
      <ClaimModal
        item={makeFoundItem()}
        onClose={vi.fn()}
        onSubmitted={vi.fn()}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Submit Claim' }));

    expect(
      screen.getByText(
        'Please describe unique identifying details not listed publicly.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Please describe contents, markings, or other ownership proof.',
      ),
    ).toBeInTheDocument();
    expect(mockSubmitClaim).not.toHaveBeenCalled();

    await user.type(
      screen.getByLabelText(/Unique identifying features/),
      'abc',
    );
    await user.type(
      screen.getByLabelText(/Contents, serial number suffix, or ownership proof/),
      '123',
    );
    await user.click(screen.getByRole('button', { name: 'Submit Claim' }));

    expect(
      screen.getAllByText(
        'Please provide a bit more detail (at least 5 characters).',
      ),
    ).toHaveLength(2);
    expect(mockSubmitClaim).not.toHaveBeenCalled();
  });

  it('submits claim successfully, shows confirmation status, and invokes onSubmitted', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const onSubmitted = vi.fn();
    const savedClaim = makeClaim();

    mockSubmitClaim.mockResolvedValue({ data: savedClaim, error: null });

    render(
      <ClaimModal
        item={makeFoundItem()}
        onClose={onClose}
        onSubmitted={onSubmitted}
      />,
    );

    await user.type(
      screen.getByLabelText(/Unique identifying features/),
      'Tear on bottom left corner',
    );
    await user.type(
      screen.getByLabelText(/Contents, serial number suffix, or ownership proof/),
      'Physics textbook inside',
    );
    await user.type(
      screen.getByLabelText(/Approximate time lost/),
      'Around 2:30 PM',
    );

    await user.click(screen.getByRole('button', { name: 'Submit Claim' }));

    expect(mockSubmitClaim).toHaveBeenCalledWith({
      itemId: 'found-item-1',
      verificationAnswers: {
        identifying_features: 'Tear on bottom left corner',
        contents_or_proof: 'Physics textbook inside',
        additional_details: 'Around 2:30 PM',
      },
    });
    expect(onSubmitted).toHaveBeenCalledWith(savedClaim);
    expect(screen.getByRole('status')).toHaveTextContent(
      'Claim submitted for review',
    );
    expect(screen.getByRole('status')).toHaveTextContent('pending');

    await user.click(screen.getByRole('button', { name: 'Done' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('displays duplicate-claim errors and unexpected rejection errors', async () => {
    const user = userEvent.setup();
    const onSubmitted = vi.fn();

    mockSubmitClaim.mockResolvedValueOnce({
      data: null,
      error: 'You have already submitted a claim for this item.',
    });

    render(
      <ClaimModal
        item={makeFoundItem()}
        onClose={vi.fn()}
        onSubmitted={onSubmitted}
      />,
    );

    await user.type(
      screen.getByLabelText(/Unique identifying features/),
      'Initials SG inside',
    );
    await user.type(
      screen.getByLabelText(/Contents, serial number suffix, or ownership proof/),
      'Blue notebook and keys',
    );
    await user.click(screen.getByRole('button', { name: 'Submit Claim' }));

    expect(screen.getByRole('alert')).toHaveTextContent(
      'You have already submitted a claim for this item.',
    );
    expect(onSubmitted).not.toHaveBeenCalled();

    mockSubmitClaim.mockRejectedValueOnce(new Error('Network error'));
    await user.click(screen.getByRole('button', { name: 'Submit Claim' }));

    expect(screen.getByRole('alert')).toHaveTextContent(
      'An unexpected error occurred while submitting your claim. Please try again.',
    );
  });

  it('closes on Escape, backdrop click, Cancel, and close button when idle, and blocks closing while submitting', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    let resolveSubmit!: (value: unknown) => void;
    mockSubmitClaim.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveSubmit = resolve;
        }),
    );

    render(
      <ClaimModal
        item={makeFoundItem()}
        onClose={onClose}
        onSubmitted={vi.fn()}
      />,
    );

    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('dialog'));
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    await user.click(
      screen.getByRole('button', { name: 'Close claim dialog' }),
    );
    expect(onClose).toHaveBeenCalledTimes(4);

    // Clicking inside modal content should not close via backdrop handler
    await user.click(screen.getByText('Claim Found Item'));
    expect(onClose).toHaveBeenCalledTimes(4);

    // Start submission and verify closing is blocked
    await user.type(
      screen.getByLabelText(/Unique identifying features/),
      'Initials SG inside',
    );
    await user.type(
      screen.getByLabelText(/Contents, serial number suffix, or ownership proof/),
      'Blue notebook and keys',
    );
    await user.click(screen.getByRole('button', { name: 'Submit Claim' }));

    expect(
      screen.getByRole('button', { name: 'Submitting claim...' }),
    ).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    expect(
      screen.getByRole('button', { name: 'Close claim dialog' }),
    ).toBeDisabled();

    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('dialog'));
    expect(onClose).toHaveBeenCalledTimes(4);

    resolveSubmit({ data: makeClaim(), error: null });

    await waitFor(() => {
      expect(screen.getByRole('status')).toBeInTheDocument();
    });
  });

  it('resets form fields and errors when item changes', async () => {
    const user = userEvent.setup();
    const firstItem = makeFoundItem({ id: 'found-1', item_name: 'Backpack' });
    const secondItem = makeFoundItem({ id: 'found-2', item_name: 'Keys' });

    const { rerender } = render(
      <ClaimModal item={firstItem} onClose={vi.fn()} onSubmitted={vi.fn()} />,
    );

    await user.type(
      screen.getByLabelText(/Unique identifying features/),
      'Initials SG',
    );
    await user.click(screen.getByRole('button', { name: 'Submit Claim' }));
    expect(
      screen.getByText(
        'Please describe contents, markings, or other ownership proof.',
      ),
    ).toBeInTheDocument();

    rerender(
      <ClaimModal item={secondItem} onClose={vi.fn()} onSubmitted={vi.fn()} />,
    );

    expect(screen.getByText('Keys')).toBeInTheDocument();
    expect(screen.getByLabelText(/Unique identifying features/)).toHaveValue(
      '',
    );
    expect(
      screen.queryByText(
        'Please describe contents, markings, or other ownership proof.',
      ),
    ).not.toBeInTheDocument();
  });
});
