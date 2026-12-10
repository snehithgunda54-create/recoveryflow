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
      className="mt-10 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2
            id="recovery-tracking-heading"
            className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl"
          >
            Recovery Tracking
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Manage your items with approved claims and confirm when an item has
            been safely handed over.
          </p>
        </div>

        {!loading && !error && (
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <span className="inline-flex items-center rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-800">
              {claimedCount} claimed
            </span>
            <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
              {recoveredCount} recovered
            </span>
          </div>
        )}
      </div>

      {actionError && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          <AlertCircle
            className="mt-0.5 h-4 w-4 shrink-0 text-red-600"
            aria-hidden="true"
          />
          <span>Could not update recovery status: {actionError}</span>
        </div>
      )}

      {actionSuccess && (
        <div
          role="status"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
        >
          <CheckCircle2
            className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
            aria-hidden="true"
          />
          <span>{actionSuccess}</span>
        </div>
      )}

      {loading ? (
        <div className="mt-6 flex items-center justify-center gap-2.5 rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-10 text-sm text-slate-600">
          <Loader2
            className="h-5 w-5 animate-spin text-blue-700"
            aria-hidden="true"
          />
          <span>Loading recovery items...</span>
        </div>
      ) : error ? (
        <div
          role="alert"
          className="mt-6 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          <AlertCircle
            className="mt-0.5 h-4 w-4 shrink-0 text-red-600"
            aria-hidden="true"
          />
          <span>Could not load your items: {error}</span>
        </div>
      ) : recoveryItems.length === 0 ? (
        <div className="mt-6 flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-10 text-center">
          <PackageCheck className="h-7 w-7 text-slate-400" aria-hidden="true" />
          <p className="text-sm font-semibold text-slate-700">
            No claimed or recovered items yet
          </p>
          <p className="max-w-md text-xs text-slate-500 sm:text-sm">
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
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50/60 p-5"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold uppercase ${
                          item.item_type === 'lost'
                            ? 'border-amber-200 bg-amber-50 text-amber-800'
                            : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                        }`}
                      >
                        {item.item_type}
                      </span>

                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                          isRecovered
                            ? 'border-emerald-200 bg-emerald-100 text-emerald-900'
                            : 'border-indigo-200 bg-indigo-50 text-indigo-800'
                        }`}
                      >
                        {isRecovered && (
                          <ShieldCheck
                            className="h-3.5 w-3.5 text-emerald-700"
                            aria-hidden="true"
                          />
                        )}
                        <span>{isRecovered ? 'Recovered' : 'Claimed'}</span>
                      </span>
                    </div>
                  </div>

                  <h3 className="mt-3 text-lg font-semibold text-slate-900">
                    {item.item_name}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                    {item.description}
                  </p>

                  <dl className="mt-3 grid grid-cols-1 gap-1.5 text-xs text-slate-600 sm:grid-cols-2">
                    <div className="flex items-center gap-1.5">
                      <Tag
                        className="h-3.5 w-3.5 shrink-0 text-slate-400"
                        aria-hidden="true"
                      />
                      <span>{item.category}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Calendar
                        className="h-3.5 w-3.5 shrink-0 text-slate-400"
                        aria-hidden="true"
                      />
                      <span>{formatReportDate(item.report_date)}</span>
                    </div>
                    <div className="flex items-center gap-1.5 sm:col-span-2">
                      <MapPin
                        className="h-3.5 w-3.5 shrink-0 text-slate-400"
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
                    className="mt-5 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-blue-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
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
