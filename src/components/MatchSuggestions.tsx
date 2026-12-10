import { AlertTriangle, CheckCircle2, Info, Sparkles } from 'lucide-react';
import type { MatchSuggestion } from '../lib/matching';
import type { ClaimStatus } from '../types/claim';
import type { AvailableItem } from '../types/item';
import { ReportCard } from './ReportCard';

interface MatchSuggestionsProps {
  matches: MatchSuggestion[];
  loading: boolean;
  error: string | null;
  myClaimStatusByItemId: Map<string, ClaimStatus>;
  onClaimItem: (item: AvailableItem) => void;
}

function getScoreBadgeClasses(score: number): string {
  if (score >= 75) {
    return 'border-emerald-300 bg-emerald-50 text-emerald-900 shadow-[0_0_20px_rgba(16,185,129,0.28)]';
  }
  if (score >= 50) {
    return 'border-blue-300 bg-blue-50 text-blue-900 shadow-[0_0_20px_rgba(59,130,246,0.28)]';
  }
  return 'border-slate-300 bg-slate-100 text-slate-800';
}

export function MatchSuggestions({
  matches,
  loading,
  error,
  myClaimStatusByItemId,
  onClaimItem,
}: MatchSuggestionsProps) {
  return (
    <section
      aria-labelledby="possible-matches-heading"
      className="rf-glass mt-10 rounded-3xl p-6 sm:p-8"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/35 bg-cyan-500/15 px-3 py-1 text-xs font-semibold text-cyan-200">
            <Sparkles className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
            <span>Intelligent Matching Engine</span>
          </div>
          <h2
            id="possible-matches-heading"
            className="mt-3 text-xl font-bold tracking-tight text-white sm:text-2xl"
          >
            Possible Lost &amp; Found Matches
          </h2>
          <p className="mt-1 text-sm text-slate-300">
            Compares open Lost reports against Found reports using item name,
            category, description, and campus location similarity.
          </p>
        </div>

        {!loading && !error && (
          <span className="inline-flex shrink-0 items-center self-start rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-semibold text-cyan-200">
            {matches.length} possible {matches.length === 1 ? 'match' : 'matches'}
          </span>
        )}
      </div>

      <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-amber-400/30 bg-amber-500/10 px-4 py-3 text-xs leading-relaxed text-amber-100 sm:text-sm">
        <Info
          className="mt-0.5 h-4 w-4 shrink-0 text-amber-300"
          aria-hidden="true"
        />
        <span>
          <strong>Possible matches only:</strong> Suggestions are generated
          automatically from text similarity and do{' '}
          <strong>not</strong> confirm ownership. Always verify private
          identifying details before arranging recovery.
        </span>
      </div>

      {loading ? (
        <div className="mt-6 rounded-2xl border border-dashed border-white/15 bg-slate-950/50 px-4 py-8 text-center text-sm text-slate-300">
          Analyzing Lost and Found reports for possible matches...
        </div>
      ) : error ? (
        <div className="mt-6 flex items-center gap-2 rounded-2xl border border-rose-400/35 bg-rose-950/70 px-4 py-3 text-sm text-rose-100">
          <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
          <span>Unable to evaluate matches until reports finish loading.</span>
        </div>
      ) : matches.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-white/15 bg-slate-950/50 px-4 py-8 text-center">
          <p className="text-sm font-medium text-slate-200">
            No strong Lost &amp; Found matches detected yet.
          </p>
          <p className="mt-1 text-xs text-slate-400 sm:text-sm">
            When at least one Lost report and one Found report share similar
            details, possible matches will appear here automatically.
          </p>
        </div>
      ) : (
        <div className="mt-6 space-y-6">
          {matches.map((match) => (
            <div
              key={match.id}
              className="rf-glass-subcard rounded-2xl border border-cyan-400/20 p-4 sm:p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span
                    className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-bold ${getScoreBadgeClasses(
                      match.score,
                    )}`}
                  >
                    {match.score}% Match · {match.confidenceLabel}
                  </span>
                  <span className="text-xs font-medium text-slate-300">
                    Possible match — ownership unverified
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <ReportCard item={match.lostItem} compact />
                <ReportCard
                  item={match.foundItem}
                  compact
                  existingClaimStatus={myClaimStatusByItemId.get(
                    match.foundItem.id,
                  )}
                  onClaim={onClaimItem}
                />
              </div>

              <div className="mt-4 rounded-xl border border-white/10 bg-slate-950/65 px-4 py-3">
                <p className="text-xs font-semibold tracking-wide text-cyan-300 uppercase">
                  Match Reasons
                </p>
                <ul className="mt-2 space-y-1.5">
                  {match.reasons.map((reason) => (
                    <li
                      key={reason}
                      className="flex items-start gap-2 text-xs text-slate-200 sm:text-sm"
                    >
                      <CheckCircle2
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyan-400"
                        aria-hidden="true"
                      />
                      <span>{reason}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
