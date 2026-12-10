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
import { TiltCard } from './ui/TiltCard';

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
    <TiltCard className="h-full" maxTilt={3.5}>
      <article
        className={`rf-glass-subcard flex h-full flex-col justify-between rounded-2xl border-l-4 p-5 transition-all duration-300 hover:border-cyan-400/35 hover:shadow-[0_18px_40px_-15px_rgba(34,211,238,0.22)] sm:p-6 ${
          isLost ? 'border-l-amber-400' : 'border-l-emerald-400'
        }`}
      >
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-bold tracking-wide uppercase ${
                  isLost
                    ? 'border-amber-400/35 bg-amber-500/15 text-amber-200'
                    : 'border-emerald-400/35 bg-emerald-500/15 text-emerald-200'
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
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${
                  item.status === 'matched'
                    ? 'border-cyan-400/35 bg-cyan-500/15 text-cyan-200'
                    : 'border-white/10 bg-white/5 text-slate-300'
                }`}
              >
                {item.status}
              </span>
            </div>

            {item.is_owner && (
              <span className="rounded-full border border-blue-400/30 bg-blue-500/15 px-2.5 py-0.5 text-xs font-medium text-blue-200">
                Your report
              </span>
            )}
          </div>

          <h3 className="mt-3 text-lg font-semibold text-white">
            {item.item_name}
          </h3>

          <p
            className={`mt-2 text-sm leading-relaxed text-slate-300 ${
              compact ? 'line-clamp-3' : ''
            }`}
          >
            {item.description}
          </p>
        </div>

        <dl className="mt-4 grid grid-cols-1 gap-2 border-t border-white/10 pt-4 text-xs text-slate-300 sm:grid-cols-2">
          <div className="flex items-center gap-1.5">
            <Tag className="h-3.5 w-3.5 shrink-0 text-cyan-300/80" aria-hidden="true" />
            <dt className="sr-only">Category</dt>
            <dd className="truncate font-medium text-slate-200">{item.category}</dd>
          </div>

          <div className="flex items-center gap-1.5">
            <Calendar
              className="h-3.5 w-3.5 shrink-0 text-cyan-300/80"
              aria-hidden="true"
            />
            <dt className="sr-only">Report date</dt>
            <dd>{formatReportDate(item.report_date)}</dd>
          </div>

          <div className="flex items-center gap-1.5 sm:col-span-2">
            <MapPin
              className="h-3.5 w-3.5 shrink-0 text-cyan-300/80"
              aria-hidden="true"
            />
            <dt className="sr-only">Location</dt>
            <dd className="truncate">{item.location}</dd>
          </div>
        </dl>

        {canClaim && (
          <div className="mt-4 border-t border-white/10 pt-4">
            {existingClaimStatus ? (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs">
                <span className="font-medium text-slate-300">
                  Your claim status:
                </span>
                <ClaimStatusBadge status={existingClaimStatus} />
              </div>
            ) : (
              <button
                type="button"
                onClick={() => onClaim?.(item)}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 px-4 py-2.5 text-sm font-semibold text-white shadow-[0_8px_24px_-8px_rgba(34,211,238,0.45)] transition-all hover:brightness-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span>Claim This Item</span>
              </button>
            )}
          </div>
        )}
      </article>
    </TiltCard>
  );
}
