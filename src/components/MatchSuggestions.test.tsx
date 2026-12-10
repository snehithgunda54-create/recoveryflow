import type { ComponentProps } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { MatchSuggestion } from '../lib/matching';
import type { ClaimStatus } from '../types/claim';
import type { AvailableItem } from '../types/item';

const { mockReportCardProps } = vi.hoisted(() => ({
  mockReportCardProps: vi.fn(),
}));

vi.mock('./ReportCard', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./ReportCard')>();
  const ActualReportCard = actual.ReportCard;

  return {
    ...actual,
    ReportCard: (props: ComponentProps<typeof ActualReportCard>) => {
      mockReportCardProps(props);
      return <ActualReportCard {...props} />;
    },
  };
});

import { MatchSuggestions } from './MatchSuggestions';

function makeAvailableItem(
  overrides: Partial<AvailableItem> = {},
): AvailableItem {
  return {
    id: 'item-1',
    item_name: 'Blue Backpack',
    category: 'Bags & Backpacks',
    description: 'Navy backpack with side pocket and silver zipper',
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

function makeMatchSuggestion(
  overrides: Partial<MatchSuggestion> = {},
): MatchSuggestion {
  const lostItem =
    overrides.lostItem ??
    makeAvailableItem({
      id: 'lost-1',
      item_name: 'Lost Blue Backpack',
      item_type: 'lost',
      is_owner: true,
    });
  const foundItem =
    overrides.foundItem ??
    makeAvailableItem({
      id: 'found-1',
      item_name: 'Found Navy Backpack',
      item_type: 'found',
      is_owner: false,
    });

  return {
    id: `${lostItem.id}__${foundItem.id}`,
    lostItem,
    foundItem,
    score: 82,
    confidenceLabel: 'High Similarity',
    reasons: [
      'Similar item name (shared terms: backpack)',
      'Same category: Bags & Backpacks',
    ],
    ...overrides,
  };
}

describe('MatchSuggestions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders the loading state and omits match count summary', () => {
    render(
      <MatchSuggestions
        matches={[]}
        loading={true}
        error={null}
        myClaimStatusByItemId={new Map()}
        onClaimItem={vi.fn()}
      />,
    );

    expect(
      screen.getByText(
        'Analyzing Lost and Found reports for possible matches...',
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/^\d+ possible match(es)?$/),
    ).not.toBeInTheDocument();
  });

  it('renders the error state notice when an error is present', () => {
    render(
      <MatchSuggestions
        matches={[]}
        loading={false}
        error="Failed to fetch available items"
        myClaimStatusByItemId={new Map()}
        onClaimItem={vi.fn()}
      />,
    );

    expect(
      screen.getByText(
        'Unable to evaluate matches until reports finish loading.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/^\d+ possible match(es)?$/),
    ).not.toBeInTheDocument();
  });

  it('renders the empty state when there are no matches', () => {
    render(
      <MatchSuggestions
        matches={[]}
        loading={false}
        error={null}
        myClaimStatusByItemId={new Map()}
        onClaimItem={vi.fn()}
      />,
    );

    expect(screen.getByText('0 possible matches')).toBeInTheDocument();
    expect(
      screen.getByText('No strong Lost & Found matches detected yet.'),
    ).toBeInTheDocument();
  });

  it('renders score tiers (>=75, 50-74, <50), reasons, found-item details, and existing claim status', () => {
    const highMatch = makeMatchSuggestion({
      id: 'match-high',
      score: 82,
      confidenceLabel: 'High Similarity',
      lostItem: makeAvailableItem({
        id: 'lost-high',
        item_name: 'Lost MacBook Pro',
        item_type: 'lost',
      }),
      foundItem: makeAvailableItem({
        id: 'found-high',
        item_name: 'Found Silver Laptop',
        location: 'Engineering Building',
        item_type: 'found',
      }),
      reasons: [
        'Similar item name (shared terms: laptop)',
        'Same category: Electronics',
      ],
    });

    const moderateMatch = makeMatchSuggestion({
      id: 'match-mod',
      score: 62,
      confidenceLabel: 'Moderate Similarity',
      lostItem: makeAvailableItem({
        id: 'lost-mod',
        item_name: 'Lost Water Bottle',
        item_type: 'lost',
      }),
      foundItem: makeAvailableItem({
        id: 'found-mod',
        item_name: 'Found Steel Flask',
        item_type: 'found',
      }),
      reasons: ['Same category: Water Bottles & Personal Items'],
    });

    const lowMatch = makeMatchSuggestion({
      id: 'match-low',
      score: 42,
      confidenceLabel: 'Low Similarity',
      lostItem: makeAvailableItem({
        id: 'lost-low',
        item_name: 'Lost Umbrella',
        item_type: 'lost',
      }),
      foundItem: makeAvailableItem({
        id: 'found-low',
        item_name: 'Found Black Umbrella',
        item_type: 'found',
      }),
      reasons: ['Overlapping campus location (library)'],
    });

    const claimStatuses = new Map<string, ClaimStatus>([
      ['found-high', 'pending'],
    ]);

    render(
      <MatchSuggestions
        matches={[highMatch, moderateMatch, lowMatch]}
        loading={false}
        error={null}
        myClaimStatusByItemId={claimStatuses}
        onClaimItem={vi.fn()}
      />,
    );

    expect(screen.getByText('3 possible matches')).toBeInTheDocument();
    expect(screen.getByText(/Possible matches only:/i)).toBeInTheDocument();

    const highBadge = screen.getByText('82% Match · High Similarity');
    const modBadge = screen.getByText('62% Match · Moderate Similarity');
    const lowBadge = screen.getByText('42% Match · Low Similarity');

    expect(highBadge).toHaveClass('bg-emerald-50');
    expect(modBadge).toHaveClass('bg-blue-50');
    expect(lowBadge).toHaveClass('bg-slate-100');

    expect(
      screen.getByRole('heading', { name: 'Found Silver Laptop' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Engineering Building')).toBeInTheDocument();
    expect(
      screen.getByText('Similar item name (shared terms: laptop)'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Overlapping campus location (library)'),
    ).toBeInTheDocument();

    // High match's found item already has a pending claim, while the other two can be claimed.
    expect(screen.getByText('Your claim status:')).toBeInTheDocument();
    expect(screen.getByText('Pending')).toBeInTheDocument();
    expect(
      screen.getAllByRole('button', { name: 'Claim This Item' }),
    ).toHaveLength(2);
  });

  it('invokes onClaimItem with the matching foundItem and passes compact presentation to ReportCard', async () => {
    const user = userEvent.setup();
    const onClaimItem = vi.fn();

    const lostItem = makeAvailableItem({
      id: 'lost-1',
      item_name: 'Lost TI-84 Calculator',
      item_type: 'lost',
      is_owner: false,
    });
    const foundItem = makeAvailableItem({
      id: 'found-1',
      item_name: 'Found Graphing Calculator',
      item_type: 'found',
      is_owner: false,
    });
    const match = makeMatchSuggestion({
      lostItem,
      foundItem,
      score: 78,
    });

    render(
      <MatchSuggestions
        matches={[match]}
        loading={false}
        error={null}
        myClaimStatusByItemId={new Map()}
        onClaimItem={onClaimItem}
      />,
    );

    expect(screen.getByText('1 possible match')).toBeInTheDocument();

    // Only the Found item exposes Claim This Item; both cards receive compact={true}.
    const claimButtons = screen.getAllByRole('button', {
      name: 'Claim This Item',
    });
    expect(claimButtons).toHaveLength(1);

    await user.click(claimButtons[0]);

    expect(onClaimItem).toHaveBeenCalledTimes(1);
    expect(onClaimItem).toHaveBeenCalledWith(foundItem);

    expect(mockReportCardProps).toHaveBeenCalledWith(
      expect.objectContaining({
        item: lostItem,
        compact: true,
      }),
    );
    expect(mockReportCardProps).toHaveBeenCalledWith(
      expect.objectContaining({
        item: foundItem,
        compact: true,
      }),
    );
  });
});
