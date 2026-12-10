import { useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Loader2,
  MapPin,
  PackageCheck,
  ShieldCheck,
  Tag,
} from 'lucide-react';
import { markItemRecovered } from '../lib/claims';
import type { ItemRecord } from '../types/item';
import { formatReportDate } from './ReportCard';

interface RecoverySectionProps {
  myItems: ItemRecord[];
  loading: boolean;
  error: string | null;
  onRecovered: () => void;
}

export function RecoverySection({
  myItems,
  loading,
  error,
  onRecovered,
}: RecoverySectionProps) {
  const [recoveringId, setRecoveringId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const recoveryItems = myItems.filter(
    (item) => item.status === 'claimed' || item.status === 'recovered',
  );
  const claimedCount = recoveryItems.filter(
    (item) => item.status === 'claimed',
  ).length;
  const recoveredCount = recoveryItems.filter(
    (item) => item.status === 'recovered',
  ).length;

  async function handleMarkRecovered(item: ItemRecord) {
    if (recoveringId) return;

    setActionError(null);
    setActionSuccess(null);
    setRecoveringId(item.id);

    const { error: rpcError } = await markItemRecovered(item.id);

    setRecoveringId(null);

    if (rpcError) {
      setActionError(rpcError);
      return;
    }

    setActionSuccess(`"${item.item_name}" has been marked as Recovered.`);
    onRecovered();
  }

  return (
    <section
      aria-labelledby="recovery-tracking-heading"
      className="rf-glass mt-10 rounded-3xl p-6 sm:p-8"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2
            id="recovery-tracking-heading"
            className="text-xl font-bold tracking-tight text-white sm:text-2xl"
          >
            Recovery Tracking
          </h2>
          <p className="mt-1 text-sm text-slate-300">
            Manage your items with approved claims and confirm when an item has
            been safely handed over.
          </p>
        </div>

        {!loading && !error && (
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <span className="inline-flex items-center rounded-full border border-cyan-400/35 bg-cyan-500/15 px-3 py-1 text-xs font-semibold text-cyan-200">
              {claimedCount} claimed
            </span>
            <span className="inline-flex items-center rounded-full border border-emerald-400/35 bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-200">
              {recoveredCount} recovered
            </span>
          </div>
        )}
      </div>

      {actionError && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-400/35 bg-rose-950/70 px-4 py-3 text-sm text-rose-100"
        >
          <AlertCircle
            className="mt-0.5 h-4 w-4 shrink-0 text-rose-400"
            aria-hidden="true"
          />
          <span>Could not update recovery status: {actionError}</span>
        </div>
      )}

      {actionSuccess && (
        <div
          role="status"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-emerald-400/35 bg-emerald-950/70 px-4 py-3 text-sm text-emerald-100"
        >
          <CheckCircle2
            className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400"
            aria-hidden="true"
          />
          <span>{actionSuccess}</span>
        </div>
      )}

      {loading ? (
        <div className="mt-6 flex items-center justify-center gap-2.5 rounded-2xl border border-dashed border-white/15 bg-slate-950/50 px-4 py-10 text-sm text-slate-300">
          <Loader2
            className="h-5 w-5 animate-spin text-cyan-300"
            aria-hidden="true"
          />
          <span>Loading recovery items...</span>
        </div>
      ) : error ? (
        <div
          role="alert"
          className="mt-6 flex items-start gap-2.5 rounded-2xl border border-rose-400/35 bg-rose-950/70 px-4 py-3 text-sm text-rose-100"
        >
          <AlertCircle
            className="mt-0.5 h-4 w-4 shrink-0 text-rose-400"
            aria-hidden="true"
          />
          <span>Could not load your items: {error}</span>
        </div>
      ) : recoveryItems.length === 0 ? (
        <div className="mt-6 flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-white/15 bg-slate-950/50 px-4 py-10 text-center">
          <PackageCheck className="h-7 w-7 text-slate-400" aria-hidden="true" />
          <p className="text-sm font-semibold text-slate-200">
            No claimed or recovered items yet
          </p>
          <p className="max-w-md text-xs text-slate-400 sm:text-sm">
            Once you approve an ownership claim on one of your reported items,
            it will move here so you can confirm final pickup.
          </p>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
          {recoveryItems.map((item) => {
            const isClaimed = item.status === 'claimed';
            const isRecovered = item.status === 'recovered';
            const isUpdating = recoveringId === item.id;

            return (
              <article
                key={item.id}
                className="rf-glass-subcard flex flex-col justify-between rounded-2xl p-5"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold uppercase ${
                          item.item_type === 'lost'
                            ? 'border-amber-400/35 bg-amber-500/15 text-amber-200'
                            : 'border-emerald-400/35 bg-emerald-500/15 text-emerald-200'
                        }`}
                      >
                        {item.item_type}
                      </span>

                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                          isRecovered
                            ? 'border-emerald-400/35 bg-emerald-500/20 text-emerald-100'
                            : 'border-cyan-400/35 bg-cyan-500/15 text-cyan-200'
                        }`}
                      >
                        {isRecovered && (
                          <ShieldCheck
                            className="h-3.5 w-3.5 text-emerald-300"
                            aria-hidden="true"
                          />
                        )}
                        <span>{isRecovered ? 'Recovered' : 'Claimed'}</span>
                      </span>
                    </div>
                  </div>

                  <h3 className="mt-3 text-lg font-semibold text-white">
                    {item.item_name}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
                    {item.description}
                  </p>

                  <dl className="mt-3 grid grid-cols-1 gap-1.5 text-xs text-slate-300 sm:grid-cols-2">
                    <div className="flex items-center gap-1.5">
                      <Tag
                        className="h-3.5 w-3.5 shrink-0 text-cyan-300/80"
                        aria-hidden="true"
                      />
                      <span>{item.category}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Calendar
                        className="h-3.5 w-3.5 shrink-0 text-cyan-300/80"
                        aria-hidden="true"
                      />
                      <span>{formatReportDate(item.report_date)}</span>
                    </div>
                    <div className="flex items-center gap-1.5 sm:col-span-2">
                      <MapPin
                        className="h-3.5 w-3.5 shrink-0 text-cyan-300/80"
                        aria-hidden="true"
                      />
                      <span>{item.location}</span>
                    </div>
                  </dl>
                </div>

                {isClaimed && (
                  <button
                    type="button"
                    onClick={() => {
                      void handleMarkRecovered(item);
                    }}
                    disabled={Boolean(recoveringId)}
                    className="mt-5 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 px-4 py-2.5 text-sm font-semibold text-white shadow-[0_8px_24px_-6px_rgba(34,211,238,0.45)] transition-all hover:brightness-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isUpdating ? (
                      <Loader2
                        className="h-4 w-4 animate-spin"
                        aria-hidden="true"
                      />
                    ) : (
                      <PackageCheck className="h-4 w-4" aria-hidden="true" />
                    )}
                    <span>
                      {isUpdating ? 'Marking recovered...' : 'Mark as Recovered'}
                    </span>
                  </button>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
