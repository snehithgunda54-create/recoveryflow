import { useState } from 'react';
import {
  AlertCircle,
  Inbox,
  Loader2,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import type { ClaimStatus } from '../types/claim';
import type { AvailableItem } from '../types/item';
import { ReportCard } from './ReportCard';

export type ReportFilter = 'all' | 'lost' | 'found';

interface ReportsListProps {
  items: AvailableItem[];
  loading: boolean;
  error: string | null;
  myClaimStatusByItemId: Map<string, ClaimStatus>;
  onClaimItem: (item: AvailableItem) => void;
  onRefresh: () => void;
}

export function ReportsList({
  items,
  loading,
  error,
  myClaimStatusByItemId,
  onClaimItem,
  onRefresh,
}: ReportsListProps) {
  const [filter, setFilter] = useState<ReportFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const lostCount = items.filter((item) => item.item_type === 'lost').length;
  const foundCount = items.filter((item) => item.item_type === 'found').length;

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredItems = items.filter((item) => {
    if (filter !== 'all' && item.item_type !== filter) {
      return false;
    }

    if (!normalizedQuery) {
      return true;
    }

    return (
      item.item_name.toLowerCase().includes(normalizedQuery) ||
      item.category.toLowerCase().includes(normalizedQuery) ||
      item.description.toLowerCase().includes(normalizedQuery) ||
      item.location.toLowerCase().includes(normalizedQuery)
    );
  });

  const filterTabs: { id: ReportFilter; label: string; count: number }[] = [
    { id: 'all', label: 'All', count: items.length },
    { id: 'lost', label: 'Lost', count: lostCount },
    { id: 'found', label: 'Found', count: foundCount },
  ];

  return (
    <section
      aria-labelledby="campus-reports-heading"
      className="rf-glass mt-10 rounded-3xl p-6 sm:p-8"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2
            id="campus-reports-heading"
            className="text-xl font-bold tracking-tight text-white sm:text-2xl"
          >
            Available Campus Reports
          </h2>
          <p className="mt-1 text-sm text-slate-300">
            Browse active Lost and Found listings across campus. Reporter
            identities and private verification answers remain protected.
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 self-start rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-sm font-semibold text-slate-200 transition-colors hover:border-cyan-400/40 hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 disabled:cursor-not-allowed disabled:opacity-60 sm:self-auto"
        >
          <RefreshCw
            className={`h-4 w-4 text-cyan-300 ${loading ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>{loading ? 'Refreshing...' : 'Refresh'}</span>
        </button>
      </div>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="tablist"
          aria-label="Filter campus reports"
          className="inline-flex flex-wrap gap-1.5 rounded-xl border border-white/10 bg-slate-950/75 p-1"
        >
          {filterTabs.map((tab) => {
            const isActive = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setFilter(tab.id)}
                className={`inline-flex cursor-pointer items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                  isActive
                    ? 'bg-gradient-to-r from-blue-600 to-cyan-500 text-white shadow-sm'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs ${
                    isActive
                      ? 'bg-slate-950/35 text-white'
                      : 'bg-white/10 text-slate-300'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:max-w-xs">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Search reports"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Search by item, category, or location..."
            className="rf-input w-full rounded-xl py-2 pr-9 pl-10 text-sm"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer rounded-md p-1 text-slate-400 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="mt-6 flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-white/15 bg-slate-950/50 px-4 py-12 text-center">
          <Loader2
            className="h-7 w-7 animate-spin text-cyan-300"
            aria-hidden="true"
          />
          <p className="text-sm font-medium text-slate-300">
            Loading available Lost and Found reports...
          </p>
        </div>
      ) : error ? (
        <div
          role="alert"
          className="mt-6 flex flex-col items-start justify-between gap-4 rounded-2xl border border-rose-400/35 bg-rose-950/70 p-4 text-sm text-rose-100 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-rose-400"
              aria-hidden="true"
            />
            <span>Could not load reports: {error}</span>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            className="shrink-0 cursor-pointer rounded-xl border border-rose-300/35 bg-white/5 px-3 py-1.5 text-xs font-semibold text-rose-100 transition-colors hover:bg-white/10"
          >
            Try Again
          </button>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="mt-6 flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-white/15 bg-slate-950/50 px-4 py-12 text-center">
          <Inbox className="h-8 w-8 text-slate-400" aria-hidden="true" />
          <p className="text-sm font-semibold text-slate-200">
            {items.length === 0
              ? 'No active reports on campus yet'
              : normalizedQuery
                ? 'No matching reports found'
                : `No ${filter} reports found`}
          </p>
          <p className="max-w-md text-xs text-slate-400 sm:text-sm">
            {items.length === 0
              ? 'Submit a Lost Item or Found Item report above to get started.'
              : normalizedQuery
                ? 'Try a different keyword or clear the search filter.'
                : 'Try switching filters above or submit a new report.'}
          </p>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
          {filteredItems.map((item) => (
            <ReportCard
              key={item.id}
              item={item}
              existingClaimStatus={myClaimStatusByItemId.get(item.id)}
              onClaim={onClaimItem}
            />
          ))}
        </div>
      )}
    </section>
  );
}
