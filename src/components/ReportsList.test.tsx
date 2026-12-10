import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { ClaimStatus } from '../types/claim';
import type { AvailableItem } from '../types/item';
import { ReportsList } from './ReportsList';

function makeAvailableItem(
  overrides: Partial<AvailableItem> = {},
): AvailableItem {
  return {
    id: 'item-1',
    item_name: 'Blue Backpack',
    category: 'Bags & Backpacks',
    description: 'Navy backpack near study tables',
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

describe('ReportsList', () => {
  it('renders loading state and disables Refresh button', () => {
    render(
      <ReportsList
        items={[]}
        loading={true}
        error={null}
        myClaimStatusByItemId={new Map()}
        onClaimItem={vi.fn()}
        onRefresh={vi.fn()}
      />,
    );

    expect(
      screen.getByText('Loading available Lost and Found reports...'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Refreshing...' })).toBeDisabled();
  });

  it('renders error state and triggers onRefresh from Try Again', async () => {
    const user = userEvent.setup();
    const onRefresh = vi.fn();

    render(
      <ReportsList
        items={[]}
        loading={false}
        error="Network timeout"
        myClaimStatusByItemId={new Map()}
        onClaimItem={vi.fn()}
        onRefresh={onRefresh}
      />,
    );

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Could not load reports: Network timeout',
    );

    await user.click(screen.getByRole('button', { name: 'Try Again' }));
    expect(onRefresh).toHaveBeenCalledTimes(1);
  });

  it('renders empty states for zero items and for filtered subsets', async () => {
    const user = userEvent.setup();

    const { rerender } = render(
      <ReportsList
        items={[]}
        loading={false}
        error={null}
        myClaimStatusByItemId={new Map()}
        onClaimItem={vi.fn()}
        onRefresh={vi.fn()}
      />,
    );

    expect(
      screen.getByText('No active reports on campus yet'),
    ).toBeInTheDocument();

    const lostOnly = [
      makeAvailableItem({
        id: 'lost-1',
        item_type: 'lost',
        item_name: 'Lost Keys',
      }),
    ];

    rerender(
      <ReportsList
        items={lostOnly}
        loading={false}
        error={null}
        myClaimStatusByItemId={new Map()}
        onClaimItem={vi.fn()}
        onRefresh={vi.fn()}
      />,
    );

    await user.click(screen.getByRole('tab', { name: /Found/ }));
    expect(screen.getByText('No found reports found')).toBeInTheDocument();
  });

  it('filters All, Lost, and Found reports with accurate counts and triggers Refresh', async () => {
    const user = userEvent.setup();
    const onRefresh = vi.fn();
    const items = [
      makeAvailableItem({
        id: 'lost-1',
        item_type: 'lost',
        item_name: 'Lost Calculator',
      }),
      makeAvailableItem({
        id: 'found-1',
        item_type: 'found',
        item_name: 'Found Backpack',
      }),
      makeAvailableItem({
        id: 'found-2',
        item_type: 'found',
        item_name: 'Found Water Bottle',
      }),
    ];

    render(
      <ReportsList
        items={items}
        loading={false}
        error={null}
        myClaimStatusByItemId={new Map()}
        onClaimItem={vi.fn()}
        onRefresh={onRefresh}
      />,
    );

    expect(screen.getByRole('tab', { name: /All/ })).toHaveTextContent('All3');
    expect(screen.getByRole('tab', { name: /Lost/ })).toHaveTextContent('Lost1');
    expect(screen.getByRole('tab', { name: /Found/ })).toHaveTextContent(
      'Found2',
    );

    expect(screen.getByText('Lost Calculator')).toBeInTheDocument();
    expect(screen.getByText('Found Backpack')).toBeInTheDocument();
    expect(screen.getByText('Found Water Bottle')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /Lost/ }));
    expect(screen.getByText('Lost Calculator')).toBeInTheDocument();
    expect(screen.queryByText('Found Backpack')).not.toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /Found/ }));
    expect(screen.queryByText('Lost Calculator')).not.toBeInTheDocument();
    expect(screen.getByText('Found Backpack')).toBeInTheDocument();
    expect(screen.getByText('Found Water Bottle')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Refresh' }));
    expect(onRefresh).toHaveBeenCalledTimes(1);
  });

  it('shows Claim This Item only for eligible non-owner found items and hides it for own, lost, ineligible, or already-claimed items', async () => {
    const user = userEvent.setup();
    const onClaimItem = vi.fn();

    const eligibleFound = makeAvailableItem({
      id: 'found-eligible',
      item_type: 'found',
      item_name: 'Eligible Found Backpack',
      status: 'open',
      is_owner: false,
    });
    const ownFound = makeAvailableItem({
      id: 'found-own',
      item_type: 'found',
      item_name: 'Own Found Keys',
      status: 'open',
      is_owner: true,
    });
    const lostOther = makeAvailableItem({
      id: 'lost-other',
      item_type: 'lost',
      item_name: 'Other Lost Watch',
      status: 'open',
      is_owner: false,
    });
    const claimedFound = makeAvailableItem({
      id: 'found-claimed',
      item_type: 'found',
      item_name: 'Already Claimed Wallet',
      status: 'claimed',
      is_owner: false,
    });
    const alreadyClaimedByMe = makeAvailableItem({
      id: 'found-pending',
      item_type: 'found',
      item_name: 'Pending My Claim Umbrella',
      status: 'matched',
      is_owner: false,
    });

    const myClaims = new Map<string, ClaimStatus>([
      ['found-pending', 'pending'],
    ]);

    render(
      <ReportsList
        items={[
          eligibleFound,
          ownFound,
          lostOther,
          claimedFound,
          alreadyClaimedByMe,
        ]}
        loading={false}
        error={null}
        myClaimStatusByItemId={myClaims}
        onClaimItem={onClaimItem}
        onRefresh={vi.fn()}
      />,
    );

    const claimButtons = screen.getAllByRole('button', {
      name: 'Claim This Item',
    });
    expect(claimButtons).toHaveLength(1);

    expect(screen.getByText('Your report')).toBeInTheDocument();
    expect(screen.getByText('Your claim status:')).toBeInTheDocument();
    expect(screen.getByText('Pending')).toBeInTheDocument();

    await user.click(claimButtons[0]);
    expect(onClaimItem).toHaveBeenCalledTimes(1);
    expect(onClaimItem).toHaveBeenCalledWith(eligibleFound);
  });

  it('filters reports by search keyword across name, category, and location and supports clearing search', async () => {
    const user = userEvent.setup();
    const items = [
      makeAvailableItem({
        id: 'item-1',
        item_name: 'Blue Backpack',
        category: 'Bags & Backpacks',
        location: 'Main Library 2F',
      }),
      makeAvailableItem({
        id: 'item-2',
        item_name: 'Silver Keys',
        category: 'Keys & Access Cards',
        location: 'Science Hall',
      }),
    ];

    render(
      <ReportsList
        items={items}
        loading={false}
        error={null}
        myClaimStatusByItemId={new Map()}
        onClaimItem={vi.fn()}
        onRefresh={vi.fn()}
      />,
    );

    const searchInput = screen.getByRole('searchbox', { name: 'Search reports' });
    await user.type(searchInput, 'Science');

    expect(screen.queryByText('Blue Backpack')).not.toBeInTheDocument();
    expect(screen.getByText('Silver Keys')).toBeInTheDocument();

    await user.clear(searchInput);
    await user.type(searchInput, 'nonexistent-query');
    expect(screen.getByText('No matching reports found')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(screen.getByText('Blue Backpack')).toBeInTheDocument();
    expect(screen.getByText('Silver Keys')).toBeInTheDocument();
  });
});
