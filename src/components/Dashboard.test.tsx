import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { User } from '@supabase/supabase-js';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ClaimRecord } from '../types/claim';
import type { AvailableItem, ItemRecord } from '../types/item';

const {
  mockFetchAvailableItems,
  mockFetchMyItems,
  mockCreateItemReport,
  mockFetchVisibleClaims,
  mockSubmitClaim,
  mockWithdrawPendingClaim,
  mockReviewClaim,
  mockMarkItemRecovered,
} = vi.hoisted(() => ({
  mockFetchAvailableItems: vi.fn(),
  mockFetchMyItems: vi.fn(),
  mockCreateItemReport: vi.fn(),
  mockFetchVisibleClaims: vi.fn(),
  mockSubmitClaim: vi.fn(),
  mockWithdrawPendingClaim: vi.fn(),
  mockReviewClaim: vi.fn(),
  mockMarkItemRecovered: vi.fn(),
}));

vi.mock('../lib/items', () => ({
  fetchAvailableItems: mockFetchAvailableItems,
  fetchMyItems: mockFetchMyItems,
  createItemReport: mockCreateItemReport,
}));

vi.mock('../lib/claims', () => ({
  fetchVisibleClaims: mockFetchVisibleClaims,
  submitClaim: mockSubmitClaim,
  withdrawPendingClaim: mockWithdrawPendingClaim,
  reviewClaim: mockReviewClaim,
  markItemRecovered: mockMarkItemRecovered,
}));

import { Dashboard } from './Dashboard';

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

function makeAvailableItem(
  overrides: Partial<AvailableItem> = {},
): AvailableItem {
  return {
    id: 'avail-1',
    item_name: 'Blue Backpack',
    category: 'Bags & Backpacks',
    description: 'Navy backpack with water bottle pocket and silver zipper',
    image_url: null,
    location: 'Main Library 2F',
    report_date: '2026-12-10',
    item_type: 'found',
    status: 'open',
    created_at: '2026-12-10T10:00:00Z',
    is_owner: false,
    ...overrides,
  };
}

function makeItemRecord(overrides: Partial<ItemRecord> = {}): ItemRecord {
  return {
    id: 'my-item-1',
    user_id: 'user-1',
    item_name: 'Silver Keys',
    category: 'Keys & Access Cards',
    description: 'Dorm keys on blue lanyard',
    image_url: null,
    location: 'Student Union',
    report_date: '2026-12-10',
    item_type: 'found',
    status: 'open',
    created_at: '2026-12-10T10:00:00Z',
    ...overrides,
  };
}

function makeClaimRecord(overrides: Partial<ClaimRecord> = {}): ClaimRecord {
  return {
    id: 'claim-1',
    item_id: 'avail-1',
    claimant_id: 'user-1',
    verification_answers: {
      identifying_features: 'Initials on zipper tag',
      contents_or_proof: 'Physics notebook inside',
    },
    status: 'pending',
    created_at: '2026-12-10T11:00:00Z',
    ...overrides,
  };
}

describe('Dashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mockFetchAvailableItems.mockResolvedValue({ data: [], error: null });
    mockFetchMyItems.mockResolvedValue({ data: [], error: null });
    mockFetchVisibleClaims.mockResolvedValue({ data: [], error: null });
  });

  it('loads available items, own items, and visible claims on mount and passes data to each section', async () => {
    const lostOwnItem = makeAvailableItem({
      id: 'item-lost-1',
      item_name: 'Navy Blue Backpack',
      item_type: 'lost',
      is_owner: true,
    });
    const foundOtherItem = makeAvailableItem({
      id: 'item-found-1',
      item_name: 'Blue Backpack',
      location: 'Main Library Second Floor',
      description: 'Found backpack with water bottle pocket and silver zipper',
      item_type: 'found',
      is_owner: false,
    });
    const myClaimedItem = makeItemRecord({
      id: 'item-claimed-1',
      item_name: 'TI-84 Calculator',
      status: 'claimed',
    });
    const myOpenItem = makeItemRecord({
      id: 'item-open-own',
      item_name: 'Campus ID Card',
      status: 'open',
    });
    const ownClaim = makeClaimRecord({
      id: 'claim-own',
      item_id: 'item-found-1',
      claimant_id: 'user-1',
      verification_answers: {
        identifying_features: 'Sticker on inner flap',
        contents_or_proof: 'Lab badge inside',
      },
    });
    const incomingClaim = makeClaimRecord({
      id: 'claim-incoming',
      item_id: 'item-open-own',
      claimant_id: 'user-2',
      verification_answers: {
        identifying_features: 'Gold foil initials',
        contents_or_proof: 'Student ID ending 421',
      },
    });

    mockFetchAvailableItems.mockResolvedValueOnce({
      data: [lostOwnItem, foundOtherItem],
      error: null,
    });
    mockFetchMyItems.mockResolvedValueOnce({
      data: [myOpenItem, myClaimedItem],
      error: null,
    });
    mockFetchVisibleClaims.mockResolvedValueOnce({
      data: [ownClaim, incomingClaim],
      error: null,
    });

    render(<Dashboard user={makeUser()} onSignOut={vi.fn()} />);

    expect(
      screen.getByRole('heading', { name: /Hello,\s*alice@campus\.edu!/i }),
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(mockFetchAvailableItems).toHaveBeenCalledTimes(1);
      expect(mockFetchMyItems).toHaveBeenCalledTimes(1);
      expect(mockFetchVisibleClaims).toHaveBeenCalledTimes(1);
    });

    const matchesSection = screen.getByRole('region', {
      name: 'Possible Lost & Found Matches',
    });
    await waitFor(() => {
      expect(
        within(matchesSection).getByText(/% Match/),
      ).toBeInTheDocument();
    });

    const reportsSection = screen.getByRole('region', {
      name: 'Available Campus Reports',
    });
    expect(
      within(reportsSection).getByRole('heading', { name: 'Blue Backpack' }),
    ).toBeInTheDocument();
    expect(
      within(reportsSection).getByRole('heading', {
        name: 'Navy Blue Backpack',
      }),
    ).toBeInTheDocument();

    const incomingSection = screen.getByRole('region', {
      name: 'Incoming Claims on Your Items',
    });
    expect(
      within(incomingSection).getByText('Campus ID Card'),
    ).toBeInTheDocument();
    expect(
      within(incomingSection).getByText('Gold foil initials'),
    ).toBeInTheDocument();

    const myClaimsSection = screen.getByRole('region', { name: 'My Claims' });
    expect(
      within(myClaimsSection).getByText('Sticker on inner flap'),
    ).toBeInTheDocument();

    const recoverySection = screen.getByRole('region', {
      name: 'Recovery Tracking',
    });
    expect(
      within(recoverySection).getByText('TI-84 Calculator'),
    ).toBeInTheDocument();
  });

  it('filters own claims into MyClaimsSection and only other-user claims on owned items into IncomingClaimsSection', async () => {
    const ownedItem = makeItemRecord({
      id: 'item-owned',
      user_id: 'user-1',
      item_name: 'Silver MacBook',
    });

    const ownClaimOnOtherItem = makeClaimRecord({
      id: 'claim-by-me-other',
      item_id: 'item-someone-else',
      claimant_id: 'user-1',
      verification_answers: {
        identifying_features: 'Own claim identifying mark',
        contents_or_proof: 'Own claim proof',
      },
    });
    // Defensive check: even if a claim record on an owned item had claimant_id === user-1,
    // Dashboard excludes it from incomingClaims.
    const selfClaimOnOwnedItem = makeClaimRecord({
      id: 'claim-by-me-owned',
      item_id: 'item-owned',
      claimant_id: 'user-1',
      verification_answers: {
        identifying_features: 'Self claim mark',
        contents_or_proof: 'Self claim proof',
      },
    });
    const otherClaimOnOwnedItem = makeClaimRecord({
      id: 'claim-other-on-mine',
      item_id: 'item-owned',
      claimant_id: 'user-2',
      verification_answers: {
        identifying_features: 'Valid claimant mark',
        contents_or_proof: 'Valid claimant proof',
      },
    });
    const claimOnUnownedItem = makeClaimRecord({
      id: 'claim-unrelated',
      item_id: 'item-not-owned-by-me',
      claimant_id: 'user-3',
      verification_answers: {
        identifying_features: 'Foreign item secret',
        contents_or_proof: 'Foreign item proof',
      },
    });

    mockFetchMyItems.mockResolvedValueOnce({
      data: [ownedItem],
      error: null,
    });
    mockFetchVisibleClaims.mockResolvedValueOnce({
      data: [
        ownClaimOnOtherItem,
        selfClaimOnOwnedItem,
        otherClaimOnOwnedItem,
        claimOnUnownedItem,
      ],
      error: null,
    });

    render(<Dashboard user={makeUser({ id: 'user-1' })} onSignOut={vi.fn()} />);

    const myClaimsSection = screen.getByRole('region', { name: 'My Claims' });
    const incomingSection = screen.getByRole('region', {
      name: 'Incoming Claims on Your Items',
    });

    await waitFor(() => {
      expect(
        within(myClaimsSection).getByText('Own claim identifying mark'),
      ).toBeInTheDocument();
    });

    expect(
      within(myClaimsSection).getByText('Self claim mark'),
    ).toBeInTheDocument();
    expect(
      within(myClaimsSection).queryByText('Valid claimant mark'),
    ).not.toBeInTheDocument();
    expect(
      within(myClaimsSection).queryByText('Foreign item secret'),
    ).not.toBeInTheDocument();

    expect(
      within(incomingSection).getByText('Valid claimant mark'),
    ).toBeInTheDocument();
    expect(
      within(incomingSection).queryByText('Own claim identifying mark'),
    ).not.toBeInTheDocument();
    expect(
      within(incomingSection).queryByText('Self claim mark'),
    ).not.toBeInTheDocument();
    expect(
      within(incomingSection).queryByText('Foreign item secret'),
    ).not.toBeInTheDocument();
  });

  it('handles fetchMyItems() failure independently while keeping available items and my claims working', async () => {
    const foundItem = makeAvailableItem({
      id: 'avail-1',
      item_name: 'Found AirPods Case',
      item_type: 'found',
    });
    const myClaim = makeClaimRecord({
      id: 'claim-1',
      item_id: 'avail-1',
      claimant_id: 'user-1',
      verification_answers: {
        identifying_features: 'Blue silicone cover',
        contents_or_proof: 'Scratch under lid',
      },
    });

    mockFetchAvailableItems.mockResolvedValueOnce({
      data: [foundItem],
      error: null,
    });
    mockFetchMyItems.mockResolvedValueOnce({
      data: [],
      error: 'Could not load your items.',
    });
    mockFetchVisibleClaims.mockResolvedValueOnce({
      data: [myClaim],
      error: null,
    });

    render(<Dashboard user={makeUser()} onSignOut={vi.fn()} />);

    const reportsSection = screen.getByRole('region', {
      name: 'Available Campus Reports',
    });
    const myClaimsSection = screen.getByRole('region', { name: 'My Claims' });
    const incomingSection = screen.getByRole('region', {
      name: 'Incoming Claims on Your Items',
    });
    const recoverySection = screen.getByRole('region', {
      name: 'Recovery Tracking',
    });

    await waitFor(() => {
      expect(
        within(reportsSection).getByRole('heading', {
          name: 'Found AirPods Case',
        }),
      ).toBeInTheDocument();
    });

    expect(
      within(myClaimsSection).getByText('Blue silicone cover'),
    ).toBeInTheDocument();
    expect(within(incomingSection).getByRole('alert')).toHaveTextContent(
      'Could not load your items.',
    );
    expect(within(recoverySection).getByRole('alert')).toHaveTextContent(
      'Could not load your items.',
    );
  });

  it('handles fetchVisibleClaims() failure independently while keeping available items and recovery tracking working', async () => {
    const foundItem = makeAvailableItem({
      id: 'avail-1',
      item_name: 'Graphing Calculator',
      item_type: 'found',
    });
    const claimedItem = makeItemRecord({
      id: 'my-claimed',
      item_name: 'Dorm Keychain',
      status: 'claimed',
    });

    mockFetchAvailableItems.mockResolvedValueOnce({
      data: [foundItem],
      error: null,
    });
    mockFetchMyItems.mockResolvedValueOnce({
      data: [claimedItem],
      error: null,
    });
    mockFetchVisibleClaims.mockResolvedValueOnce({
      data: [],
      error: 'Could not load claims.',
    });

    render(<Dashboard user={makeUser()} onSignOut={vi.fn()} />);

    const reportsSection = screen.getByRole('region', {
      name: 'Available Campus Reports',
    });
    const recoverySection = screen.getByRole('region', {
      name: 'Recovery Tracking',
    });
    const incomingSection = screen.getByRole('region', {
      name: 'Incoming Claims on Your Items',
    });
    const myClaimsSection = screen.getByRole('region', { name: 'My Claims' });

    await waitFor(() => {
      expect(
        within(reportsSection).getByRole('heading', {
          name: 'Graphing Calculator',
        }),
      ).toBeInTheDocument();
    });

    expect(
      within(recoverySection).getByText('Dorm Keychain'),
    ).toBeInTheDocument();
    expect(within(incomingSection).getByRole('alert')).toHaveTextContent(
      'Could not load claims.',
    );
    expect(within(myClaimsSection).getByRole('alert')).toHaveTextContent(
      'Could not load claims.',
    );
  });

  it('opens ClaimModal for a selected report and clears selection when closed', async () => {
    const user = userEvent.setup();
    const targetItem = makeAvailableItem({
      id: 'avail-target',
      item_name: 'Denim Jacket',
      item_type: 'found',
      is_owner: false,
      location: 'Science Hall',
    });

    mockFetchAvailableItems.mockResolvedValueOnce({
      data: [targetItem],
      error: null,
    });

    render(<Dashboard user={makeUser()} onSignOut={vi.fn()} />);

    const reportsSection = screen.getByRole('region', {
      name: 'Available Campus Reports',
    });

    const claimButton = await within(reportsSection).findByRole('button', {
      name: 'Claim This Item',
    });
    await user.click(claimButton);

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Denim Jacket')).toBeInTheDocument();
    expect(within(dialog).getByText(/Science Hall/)).toBeInTheDocument();

    await user.click(
      within(dialog).getByRole('button', { name: 'Close claim dialog' }),
    );

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('displays an error alert when sign-out fails', async () => {
    const user = userEvent.setup();
    const mockSignOut = vi.fn().mockResolvedValue({
      error: 'Session revocation failed',
    });

    render(<Dashboard user={makeUser()} onSignOut={mockSignOut} />);

    await waitFor(() => {
      expect(mockFetchAvailableItems).toHaveBeenCalledTimes(1);
    });

    const signOutButton = screen.getByRole('button', { name: 'Sign Out' });
    await user.click(signOutButton);

    expect(mockSignOut).toHaveBeenCalledTimes(1);
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Could not sign out: Session revocation failed',
      );
    });
    expect(signOutButton).not.toBeDisabled();
  });

  it('handles fetchAvailableItems() failure independently and supports toggling report forms', async () => {
    const user = userEvent.setup();
    const myClaim = makeClaimRecord({
      id: 'claim-1',
      item_id: 'avail-1',
      claimant_id: 'user-1',
      verification_answers: {
        identifying_features: 'Gold keychain tag',
        contents_or_proof: 'Spare car key',
      },
    });
    const recoveredItem = makeItemRecord({
      id: 'my-recovered',
      item_name: 'Leather Wallet',
      status: 'recovered',
    });

    mockFetchAvailableItems.mockResolvedValueOnce({
      data: [],
      error: 'RPC unavailable',
    });
    mockFetchMyItems.mockResolvedValueOnce({
      data: [recoveredItem],
      error: null,
    });
    mockFetchVisibleClaims.mockResolvedValueOnce({
      data: [myClaim],
      error: null,
    });

    render(<Dashboard user={makeUser()} onSignOut={vi.fn()} />);

    const matchesSection = screen.getByRole('region', {
      name: 'Possible Lost & Found Matches',
    });
    const reportsSection = screen.getByRole('region', {
      name: 'Available Campus Reports',
    });
    const myClaimsSection = screen.getByRole('region', { name: 'My Claims' });
    const recoverySection = screen.getByRole('region', {
      name: 'Recovery Tracking',
    });

    await waitFor(() => {
      expect(within(reportsSection).getByRole('alert')).toHaveTextContent(
        'Could not load reports: RPC unavailable',
      );
    });
    expect(
      within(matchesSection).getByText(
        'Unable to evaluate matches until reports finish loading.',
      ),
    ).toBeInTheDocument();
    expect(
      within(myClaimsSection).getByText('Gold keychain tag'),
    ).toBeInTheDocument();
    expect(
      within(recoverySection).getByText('Leather Wallet'),
    ).toBeInTheDocument();

    // Toggling Report Lost Item / Report Found Item forms opens and closes them cleanly.
    const reportLostBtn = screen.getByRole('button', {
      name: 'Report Lost Item',
    });
    await user.click(reportLostBtn);
    expect(reportLostBtn).toHaveAttribute('aria-expanded', 'true');
    expect(
      screen.getByRole('button', { name: 'Submit Lost Item Report' }),
    ).toBeInTheDocument();

    const reportFoundBtn = screen.getByRole('button', {
      name: 'Report Found Item',
    });
    await user.click(reportFoundBtn);
    expect(reportFoundBtn).toHaveAttribute('aria-expanded', 'true');
    expect(
      screen.getByRole('button', { name: 'Submit Found Item Report' }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(reportFoundBtn).toHaveAttribute('aria-expanded', 'false');
    expect(
      screen.queryByRole('button', { name: 'Submit Found Item Report' }),
    ).not.toBeInTheDocument();
  });

  it('greets the user as "Hello, <username>!" without exposing email when username or profile name exists', () => {
    const { rerender } = render(
      <Dashboard
        user={makeUser({
          email: 'harsha@campus.edu',
          user_metadata: { username: 'Harsha' },
        })}
        onSignOut={vi.fn()}
      />,
    );

    expect(
      screen.getByRole('heading', { name: 'Hello, Harsha!' }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/harsha@campus\.edu/i)).not.toBeInTheDocument();

    rerender(
      <Dashboard
        user={makeUser({ email: 'harsha@campus.edu' })}
        profile={{ username: 'HarshaProfile', full_name: 'Harsha Reddy' }}
        onSignOut={vi.fn()}
      />,
    );

    expect(
      screen.getByRole('heading', { name: 'Hello, HarshaProfile!' }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/harsha@campus\.edu/i)).not.toBeInTheDocument();

    rerender(
      <Dashboard
        user={makeUser({ email: 'harsha@campus.edu' })}
        profile={{ username: null, full_name: 'Harsha Reddy' }}
        onSignOut={vi.fn()}
      />,
    );

    expect(
      screen.getByRole('heading', { name: 'Hello, Harsha Reddy!' }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/harsha@campus\.edu/i)).not.toBeInTheDocument();
  });
});
