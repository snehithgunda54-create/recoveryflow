import { useState } from 'react';
import {
  AlertCircle,
  Inbox,
  Loader2,
  RefreshCw,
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

  const lostCount = items.filter((item) => item.item_type === 'lost').length;
  const foundCount = items.filter((item) => item.item_type === 'found').length;

  const filteredItems = items.filter((item) => {
    if (filter === 'all') return true;
    return item.item_type === filter;
  });

  const filterTabs: { id: ReportFilter; label: string; count: number }[] = [
    { id: 'all', label: 'All', count: items.length },
    { id: 'lost', label: 'Lost', count: lostCount },
    { id: 'found', label: 'Found', count: foundCount },
  ];

  return (
    <section
      aria-labelledby="campus-reports-heading"
      className="mt-10 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2
            id="campus-reports-heading"
            className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl"
          >
            Available Campus Reports
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Browse active Lost and Found listings across campus. Reporter
            identities and private verification answers remain protected.
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 self-start rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-xs transition-colors hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 sm:self-auto"
        >
          <RefreshCw
            className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>{loading ? 'Refreshing...' : 'Refresh'}</span>
        </button>
      </div>

      <div
        role="tablist"
        aria-label="Filter campus reports"
        className="mt-6 inline-flex flex-wrap gap-1.5 rounded-xl bg-slate-100 p-1"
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
              className={`inline-flex cursor-pointer items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                isActive
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-xs ${
                  isActive
                    ? 'bg-blue-50 text-blue-700'
                    : 'bg-slate-200/80 text-slate-600'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="mt-6 flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-12 text-center">
          <Loader2
            className="h-7 w-7 animate-spin text-blue-700"
            aria-hidden="true"
          />
          <p className="text-sm font-medium text-slate-600">
            Loading available Lost and Found reports...
          </p>
        </div>
      ) : error ? (
        <div
          role="alert"
          className="mt-6 flex flex-col items-start justify-between gap-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-red-600"
              aria-hidden="true"
            />
            <span>Could not load reports: {error}</span>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            className="shrink-0 cursor-pointer rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 transition-colors hover:bg-red-100"
          >
            Try Again
          </button>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="mt-6 flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-12 text-center">
          <Inbox className="h-8 w-8 text-slate-400" aria-hidden="true" />
          <p className="text-sm font-semibold text-slate-700">
            {items.length === 0
              ? 'No active reports on campus yet'
              : `No ${filter} reports found`}
          </p>
          <p className="max-w-md text-xs text-slate-500 sm:text-sm">
            {items.length === 0
              ? 'Submit a Lost Item or Found Item report above to get started.'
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
