import { useState } from 'react';
import {
  AlertCircle,
  Calendar,
  Check,
  CheckCircle2,
  Inbox,
  Loader2,
  X,
} from 'lucide-react';
import { reviewClaim } from '../lib/claims';
import type { ClaimRecord } from '../types/claim';
import type { ItemRecord } from '../types/item';
import {
  ClaimStatusBadge,
  VerificationAnswersView,
  formatSubmittedDate,
} from './ClaimDetailsShared';

interface IncomingClaimsSectionProps {
  claims: ClaimRecord[];
  myItemsById: Map<string, ItemRecord>;
  loading: boolean;
  error: string | null;
  onReviewed: () => void;
}

export function IncomingClaimsSection({
  claims,
  myItemsById,
  loading,
  error,
  onReviewed,
}: IncomingClaimsSectionProps) {
  const [processingState, setProcessingState] = useState<{
    claimId: string;
    decision: 'approved' | 'rejected';
  } | null>(null);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [reviewSuccess, setReviewSuccess] = useState<string | null>(null);

  const pendingCount = claims.filter((c) => c.status === 'pending').length;

  async function handleReview(
    claimId: string,
    decision: 'approved' | 'rejected',
  ) {
    if (processingState) return;

    setReviewError(null);
    setReviewSuccess(null);
    setProcessingState({ claimId, decision });

    const { error: rpcError } = await reviewClaim(claimId, decision);

    setProcessingState(null);

    if (rpcError) {
      setReviewError(rpcError);
      return;
    }

    setReviewSuccess(
      decision === 'approved'
        ? 'Claim approved! Competing pending claims were rejected and the item is now marked Claimed.'
        : 'Claim rejected. Your item remains open for other verification requests.',
    );
    onReviewed();
  }

  return (
    <section
      aria-labelledby="incoming-claims-heading"
      className="rf-glass mt-10 rounded-3xl p-6 sm:p-8"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2
            id="incoming-claims-heading"
            className="text-xl font-bold tracking-tight text-white sm:text-2xl"
          >
            Incoming Claims on Your Items
          </h2>
          <p className="mt-1 text-sm text-slate-300">
            Review private ownership verification answers submitted for items
            you reported. Only you can approve or reject claims on your items.
          </p>
        </div>

        {!loading && !error && (
          <div className="flex items-center gap-2 self-start sm:self-auto">
            {pendingCount > 0 && (
              <span className="inline-flex items-center rounded-full border border-amber-400/35 bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-200">
                {pendingCount} pending review
              </span>
            )}
            <span className="inline-flex items-center rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-semibold text-slate-200">
              {claims.length} total
            </span>
          </div>
        )}
      </div>

      {reviewError && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-400/35 bg-rose-950/70 px-4 py-3 text-sm text-rose-100"
        >
          <AlertCircle
            className="mt-0.5 h-4 w-4 shrink-0 text-rose-400"
            aria-hidden="true"
          />
          <span>Could not update claim: {reviewError}</span>
        </div>
      )}

      {reviewSuccess && (
        <div
          role="status"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-emerald-400/35 bg-emerald-950/70 px-4 py-3 text-sm text-emerald-100"
        >
          <CheckCircle2
            className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400"
            aria-hidden="true"
          />
          <span>{reviewSuccess}</span>
        </div>
      )}

      {loading ? (
        <div className="mt-6 flex items-center justify-center gap-2.5 rounded-2xl border border-dashed border-white/15 bg-slate-950/50 px-4 py-10 text-sm text-slate-300">
          <Loader2
            className="h-5 w-5 animate-spin text-cyan-300"
            aria-hidden="true"
          />
          <span>Loading incoming claims...</span>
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
          <span>Could not load incoming claims: {error}</span>
        </div>
      ) : claims.length === 0 ? (
        <div className="mt-6 flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-white/15 bg-slate-950/50 px-4 py-10 text-center">
          <Inbox className="h-7 w-7 text-slate-400" aria-hidden="true" />
          <p className="text-sm font-semibold text-slate-200">
            No incoming claims yet
          </p>
          <p className="max-w-md text-xs text-slate-400 sm:text-sm">
            When another campus member submits a claim for one of your reported
            items, their verification answers will appear here for review.
          </p>
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          {claims.map((claim) => {
            const item = myItemsById.get(claim.item_id);
            const canReview =
              claim.status === 'pending' &&
              item !== undefined &&
              (item.status === 'open' || item.status === 'matched');
            const isApproving =
              processingState?.claimId === claim.id &&
              processingState.decision === 'approved';
            const isRejecting =
              processingState?.claimId === claim.id &&
              processingState.decision === 'rejected';

            return (
              <article
                key={claim.id}
                className="rf-glass-subcard rounded-2xl p-5"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <ClaimStatusBadge status={claim.status} />
                      {item && (
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold uppercase ${
                            item.item_type === 'lost'
                              ? 'border-amber-400/35 bg-amber-500/15 text-amber-200'
                              : 'border-emerald-400/35 bg-emerald-500/15 text-emerald-200'
                          }`}
                        >
                          {item.item_type}
                        </span>
                      )}
                      {item && (
                        <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-xs font-medium text-slate-300 capitalize">
                          Item: {item.status}
                        </span>
                      )}
                    </div>

                    <h3 className="mt-2.5 text-base font-semibold text-white sm:text-lg">
                      {item ? item.item_name : `Item ${claim.item_id}`}
                    </h3>
                  </div>

                  <span className="inline-flex items-center gap-1.5 text-xs text-slate-400">
                    <Calendar className="h-3.5 w-3.5 text-cyan-300/70" aria-hidden="true" />
                    <span>
                      Submitted {formatSubmittedDate(claim.created_at)}
                    </span>
                  </span>
                </div>

                <div className="mt-3 rounded-xl border border-white/10 bg-slate-950/65 p-4">
                  <p className="mb-2 text-xs font-semibold tracking-wide text-cyan-300 uppercase">
                    Claimant Verification Answers
                  </p>
                  <VerificationAnswersView answers={claim.verification_answers} />
                </div>

                {canReview && (
                  <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        void handleReview(claim.id, 'rejected');
                      }}
                      disabled={Boolean(processingState)}
                      className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-sm font-semibold text-slate-200 transition-colors hover:border-rose-400/45 hover:bg-rose-500/15 hover:text-rose-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {isRejecting ? (
                        <Loader2
                          className="h-4 w-4 animate-spin"
                          aria-hidden="true"
                        />
                      ) : (
                        <X className="h-4 w-4" aria-hidden="true" />
                      )}
                      <span>{isRejecting ? 'Rejecting...' : 'Reject'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        void handleReview(claim.id, 'approved');
                      }}
                      disabled={Boolean(processingState)}
                      className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 px-4 py-2 text-sm font-semibold text-white shadow-[0_8px_20px_-6px_rgba(16,185,129,0.45)] transition-all hover:brightness-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {isApproving ? (
                        <Loader2
                          className="h-4 w-4 animate-spin"
                          aria-hidden="true"
                        />
                      ) : (
                        <Check className="h-4 w-4" aria-hidden="true" />
                      )}
                      <span>{isApproving ? 'Approving...' : 'Approve'}</span>
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
