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
      className="mt-10 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2
            id="incoming-claims-heading"
            className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl"
          >
            Incoming Claims on Your Items
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Review private ownership verification answers submitted for items
            you reported. Only you can approve or reject claims on your items.
          </p>
        </div>

        {!loading && !error && (
          <div className="flex items-center gap-2 self-start sm:self-auto">
            {pendingCount > 0 && (
              <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
                {pendingCount} pending review
              </span>
            )}
            <span className="inline-flex items-center rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
              {claims.length} total
            </span>
          </div>
        )}
      </div>

      {reviewError && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          <AlertCircle
            className="mt-0.5 h-4 w-4 shrink-0 text-red-600"
            aria-hidden="true"
          />
          <span>Could not update claim: {reviewError}</span>
        </div>
      )}

      {reviewSuccess && (
        <div
          role="status"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
        >
          <CheckCircle2
            className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
            aria-hidden="true"
          />
          <span>{reviewSuccess}</span>
        </div>
      )}

      {loading ? (
        <div className="mt-6 flex items-center justify-center gap-2.5 rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-10 text-sm text-slate-600">
          <Loader2
            className="h-5 w-5 animate-spin text-blue-700"
            aria-hidden="true"
          />
          <span>Loading incoming claims...</span>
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
          <span>Could not load incoming claims: {error}</span>
        </div>
      ) : claims.length === 0 ? (
        <div className="mt-6 flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-10 text-center">
          <Inbox className="h-7 w-7 text-slate-400" aria-hidden="true" />
          <p className="text-sm font-semibold text-slate-700">
            No incoming claims yet
          </p>
          <p className="max-w-md text-xs text-slate-500 sm:text-sm">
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
                className="rounded-2xl border border-slate-200 bg-slate-50/60 p-5"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <ClaimStatusBadge status={claim.status} />
                      {item && (
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold uppercase ${
                            item.item_type === 'lost'
                              ? 'border-amber-200 bg-amber-50 text-amber-800'
                              : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                          }`}
                        >
                          {item.item_type}
                        </span>
                      )}
                      {item && (
                        <span className="rounded-full bg-slate-200/80 px-2.5 py-0.5 text-xs font-medium text-slate-700 capitalize">
                          Item: {item.status}
                        </span>
                      )}
                    </div>

                    <h3 className="mt-2.5 text-base font-semibold text-slate-900 sm:text-lg">
                      {item ? item.item_name : `Item ${claim.item_id}`}
                    </h3>
                  </div>

                  <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                    <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      Submitted {formatSubmittedDate(claim.created_at)}
                    </span>
                  </span>
                </div>

                <div className="mt-3 rounded-xl border border-slate-200 bg-white p-4">
                  <p className="mb-2 text-xs font-semibold tracking-wide text-slate-500 uppercase">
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
                      className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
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
                      className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-emerald-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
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
