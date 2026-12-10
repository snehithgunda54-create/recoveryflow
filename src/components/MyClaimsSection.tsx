import { useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Loader2,
  Trash2,
} from 'lucide-react';
import { withdrawPendingClaim } from '../lib/claims';
import type { ClaimRecord } from '../types/claim';
import {
  ClaimStatusBadge,
  VerificationAnswersView,
  formatSubmittedDate,
} from './ClaimDetailsShared';

interface MyClaimsSectionProps {
  claims: ClaimRecord[];
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
}

export function MyClaimsSection({
  claims,
  loading,
  error,
  onRefresh,
}: MyClaimsSectionProps) {
  const [withdrawingId, setWithdrawingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  async function handleWithdraw(claimId: string) {
    if (withdrawingId) return;

    setActionError(null);
    setActionSuccess(null);
    setWithdrawingId(claimId);

    const { error: withdrawError } = await withdrawPendingClaim(claimId);

    setWithdrawingId(null);

    if (withdrawError) {
      setActionError(withdrawError);
      return;
    }

    setActionSuccess('Pending claim withdrawn.');
    onRefresh();
  }

  return (
    <section
      aria-labelledby="my-claims-heading"
      className="mt-10 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2
            id="my-claims-heading"
            className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl"
          >
            My Claims
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Track ownership claims you have submitted and withdraw pending
            requests if needed.
          </p>
        </div>

        {!loading && !error && (
          <span className="inline-flex shrink-0 items-center self-start rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700 sm:self-auto">
            {claims.length} {claims.length === 1 ? 'claim' : 'claims'}
          </span>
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
          <span>Could not withdraw claim: {actionError}</span>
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
          <span>Loading your submitted claims...</span>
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
          <span>Could not load your claims: {error}</span>
        </div>
      ) : claims.length === 0 ? (
        <div className="mt-6 flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-10 text-center">
          <ClipboardList className="h-7 w-7 text-slate-400" aria-hidden="true" />
          <p className="text-sm font-semibold text-slate-700">
            No claims submitted yet
          </p>
          <p className="max-w-md text-xs text-slate-500 sm:text-sm">
            When you find your missing item in the reports or matches list,
            click <strong>Claim This Item</strong> to submit private ownership
            verification.
          </p>
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          {claims.map((claim) => {
            const isWithdrawing = withdrawingId === claim.id;

            return (
              <article
                key={claim.id}
                className="rounded-2xl border border-slate-200 bg-slate-50/60 p-5"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <ClaimStatusBadge status={claim.status} />
                    <span className="font-mono text-xs text-slate-600">
                      Item ID: {claim.item_id}
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                      <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        Submitted {formatSubmittedDate(claim.created_at)}
                      </span>
                    </span>

                    {claim.status === 'pending' && (
                      <button
                        type="button"
                        onClick={() => {
                          void handleWithdraw(claim.id);
                        }}
                        disabled={Boolean(withdrawingId)}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {isWithdrawing ? (
                          <Loader2
                            className="h-3.5 w-3.5 animate-spin"
                            aria-hidden="true"
                          />
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>
                          {isWithdrawing ? 'Withdrawing...' : 'Withdraw'}
                        </span>
                      </button>
                    )}
                  </div>
                </div>

                {claim.status === 'approved' && (
                  <p className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-900 sm:text-sm">
                    Your ownership claim was approved. Please coordinate a safe
                    campus pickup with the item holder.
                  </p>
                )}

                <div className="mt-3 rounded-xl border border-slate-200 bg-white p-3.5">
                  <p className="mb-2 text-xs font-semibold tracking-wide text-slate-500 uppercase">
                    Your Submitted Verification Answers
                  </p>
                  <VerificationAnswersView answers={claim.verification_answers} />
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
