import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ItemRecord } from '../types/item';

const { mockMarkItemRecovered } = vi.hoisted(() => ({
  mockMarkItemRecovered: vi.fn(),
}));

vi.mock('../lib/claims', () => ({
  markItemRecovered: mockMarkItemRecovered,
}));

import { RecoverySection } from './RecoverySection';

function makeItemRecord(overrides: Partial<ItemRecord> = {}): ItemRecord {
  return {
    id: 'item-1',
    user_id: 'owner-1',
    item_name: 'Blue Backpack',
    category: 'Bags & Backpacks',
    description: 'Navy backpack with water bottle pocket',
    image_url: null,
    location: 'Main Library',
    report_date: '2026-12-10',
    item_type: 'found',
    status: 'claimed',
    created_at: '2026-12-10T10:00:00Z',
    ...overrides,
  };
}

describe('RecoverySection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders loading, empty, and error states', () => {
    const { rerender } = render(
      <RecoverySection
        myItems={[]}
        loading={true}
        error={null}
        onRecovered={vi.fn()}
      />,
    );
    expect(screen.getByText('Loading recovery items...')).toBeInTheDocument();

    rerender(
      <RecoverySection
        myItems={[]}
        loading={false}
        error="Database error"
        onRecovered={vi.fn()}
      />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Could not load your items: Database error',
    );

    rerender(
      <RecoverySection
        myItems={[]}
        loading={false}
        error={null}
        onRecovered={vi.fn()}
      />,
    );
    expect(
      screen.getByText('No claimed or recovered items yet'),
    ).toBeInTheDocument();
  });

  it('displays only claimed and recovered items and shows Mark as Recovered only for claimed items', () => {
    const items = [
      makeItemRecord({
        id: 'item-open',
        item_name: 'Open Umbrella',
        status: 'open',
      }),
      makeItemRecord({
        id: 'item-matched',
        item_name: 'Matched Keys',
        status: 'matched',
      }),
      makeItemRecord({
        id: 'item-claimed',
        item_name: 'Claimed Backpack',
        status: 'claimed',
      }),
      makeItemRecord({
        id: 'item-recovered',
        item_name: 'Recovered Calculator',
        status: 'recovered',
      }),
    ];

    render(
      <RecoverySection
        myItems={items}
        loading={false}
        error={null}
        onRecovered={vi.fn()}
      />,
    );

    expect(screen.queryByText('Open Umbrella')).not.toBeInTheDocument();
    expect(screen.queryByText('Matched Keys')).not.toBeInTheDocument();
    expect(screen.getByText('Claimed Backpack')).toBeInTheDocument();
    expect(screen.getByText('Recovered Calculator')).toBeInTheDocument();

    expect(screen.getByText('1 claimed')).toBeInTheDocument();
    expect(screen.getByText('1 recovered')).toBeInTheDocument();

    expect(
      screen.getAllByRole('button', { name: 'Mark as Recovered' }),
    ).toHaveLength(1);
  });

  it('calls mark_item_recovered wrapper, shows success banner, and invokes onRecovered', async () => {
    const user = userEvent.setup();
    const onRecovered = vi.fn();
    const claimedItem = makeItemRecord({
      id: 'item-claimed',
      item_name: 'Blue Backpack',
      status: 'claimed',
    });

    mockMarkItemRecovered.mockResolvedValue({
      data: { ...claimedItem, status: 'recovered' },
      error: null,
    });

    render(
      <RecoverySection
        myItems={[claimedItem]}
        loading={false}
        error={null}
        onRecovered={onRecovered}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Mark as Recovered' }));

    expect(mockMarkItemRecovered).toHaveBeenCalledWith('item-claimed');
    expect(screen.getByRole('status')).toHaveTextContent(
      '"Blue Backpack" has been marked as Recovered.',
    );
    expect(onRecovered).toHaveBeenCalledTimes(1);
  });

  it('displays RPC error and does not call onRecovered when recovery fails', async () => {
    const user = userEvent.setup();
    const onRecovered = vi.fn();
    const claimedItem = makeItemRecord({
      id: 'item-claimed',
      status: 'claimed',
    });

    mockMarkItemRecovered.mockResolvedValue({
      data: null,
      error: 'An approved claim is required before marking an item recovered',
    });

    render(
      <RecoverySection
        myItems={[claimedItem]}
        loading={false}
        error={null}
        onRecovered={onRecovered}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Mark as Recovered' }));

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Could not update recovery status: An approved claim is required before marking an item recovered',
    );
    expect(onRecovered).not.toHaveBeenCalled();
  });

  it('prevents repeated concurrent recovery actions while RPC is pending', async () => {
    const user = userEvent.setup();
    const onRecovered = vi.fn();
    const item1 = makeItemRecord({
      id: 'item-1',
      item_name: 'Backpack',
      status: 'claimed',
    });
    const item2 = makeItemRecord({
      id: 'item-2',
      item_name: 'Keys',
      status: 'claimed',
    });

    let resolveRpc!: (value: unknown) => void;
    mockMarkItemRecovered.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveRpc = resolve;
        }),
    );

    render(
      <RecoverySection
        myItems={[item1, item2]}
        loading={false}
        error={null}
        onRecovered={onRecovered}
      />,
    );

    const buttons = screen.getAllByRole('button', {
      name: 'Mark as Recovered',
    });
    await user.click(buttons[0]);

    const loadingBtn = screen.getByRole('button', {
      name: 'Marking recovered...',
    });
    expect(loadingBtn).toBeDisabled();
    expect(buttons[1]).toBeDisabled();

    await user.click(loadingBtn);
    await user.click(buttons[1]);
    expect(mockMarkItemRecovered).toHaveBeenCalledTimes(1);

    resolveRpc({ data: { ...item1, status: 'recovered' }, error: null });

    await waitFor(() => {
      expect(onRecovered).toHaveBeenCalledTimes(1);
    });
  });
});
