import {
  Calendar,
  MapPin,
  PackageCheck,
  Search,
  ShieldCheck,
  Tag,
} from 'lucide-react';
import type { ClaimStatus } from '../types/claim';
import type { AvailableItem } from '../types/item';
import { ClaimStatusBadge } from './ClaimDetailsShared';

interface ReportCardProps {
  item: AvailableItem;
  compact?: boolean;
  existingClaimStatus?: ClaimStatus;
  onClaim?: (item: AvailableItem) => void;
}

export function formatReportDate(dateStr: string): string {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) {
    return dateStr;
  }

  const [year, month, day] = parts;
  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function ReportCard({
  item,
  compact = false,
  existingClaimStatus,
  onClaim,
}: ReportCardProps) {
  const isLost = item.item_type === 'lost';
  const canClaim =
    Boolean(onClaim) &&
    item.item_type === 'found' &&
    !item.is_owner &&
    (item.status === 'open' || item.status === 'matched');

  return (
    <article
      className={`flex flex-col justify-between rounded-2xl border bg-white p-5 shadow-xs transition-shadow hover:shadow-md sm:p-6 ${
        isLost ? 'border-l-4 border-slate-200 border-l-amber-500' : 'border-l-4 border-slate-200 border-l-emerald-600'
      }`}
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-bold tracking-wide uppercase ${
                isLost
                  ? 'border-amber-200 bg-amber-50 text-amber-800'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-800'
              }`}
            >
              {isLost ? (
                <Search className="h-3 w-3" aria-hidden="true" />
              ) : (
                <PackageCheck className="h-3 w-3" aria-hidden="true" />
              )}
              <span>{isLost ? 'LOST' : 'FOUND'}</span>
            </span>

            <span
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                item.status === 'matched'
                  ? 'bg-indigo-50 text-indigo-700'
                  : 'bg-slate-100 text-slate-700'
              }`}
            >
              {item.status}
            </span>
          </div>

          {item.is_owner && (
            <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-700">
              Your report
            </span>
          )}
        </div>

        <h3 className="mt-3 text-lg font-semibold text-slate-900">
          {item.item_name}
        </h3>

        <p
          className={`mt-2 text-sm leading-relaxed text-slate-600 ${
            compact ? 'line-clamp-3' : ''
          }`}
        >
          {item.description}
        </p>
      </div>

      <dl className="mt-4 grid grid-cols-1 gap-2 border-t border-slate-100 pt-4 text-xs text-slate-600 sm:grid-cols-2">
        <div className="flex items-center gap-1.5">
          <Tag className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
          <dt className="sr-only">Category</dt>
          <dd className="truncate font-medium text-slate-700">{item.category}</dd>
        </div>

        <div className="flex items-center gap-1.5">
          <Calendar
            className="h-3.5 w-3.5 shrink-0 text-slate-400"
            aria-hidden="true"
          />
          <dt className="sr-only">Report date</dt>
          <dd>{formatReportDate(item.report_date)}</dd>
        </div>

        <div className="flex items-center gap-1.5 sm:col-span-2">
          <MapPin
            className="h-3.5 w-3.5 shrink-0 text-slate-400"
            aria-hidden="true"
          />
          <dt className="sr-only">Location</dt>
          <dd className="truncate">{item.location}</dd>
        </div>
      </dl>

      {canClaim && (
        <div className="mt-4 border-t border-slate-100 pt-4">
          {existingClaimStatus ? (
            <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs">
              <span className="font-medium text-slate-600">
                Your claim status:
              </span>
              <ClaimStatusBadge status={existingClaimStatus} />
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onClaim?.(item)}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-blue-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>Claim This Item</span>
            </button>
          )}
        </div>
      )}
    </article>
  );
}
