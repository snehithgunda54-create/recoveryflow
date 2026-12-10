import type { ClaimRecord, ClaimStatus } from '../types/claim';

const claimStatusStyles: Record<ClaimStatus, string> = {
  pending: 'border-amber-200 bg-amber-50 text-amber-800',
  approved: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  rejected: 'border-rose-200 bg-rose-50 text-rose-800',
};

const claimStatusLabels: Record<ClaimStatus, string> = {
  pending: 'Pending',
  approved: 'Approved',
  rejected: 'Rejected',
};

export function ClaimStatusBadge({ status }: { status: ClaimStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${claimStatusStyles[status]}`}
    >
      {claimStatusLabels[status]}
    </span>
  );
}

export function formatSubmittedDate(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;

  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

const ANSWER_LABELS: Record<string, string> = {
  identifying_features: 'Unique identifying features',
  contents_or_proof: 'Contents or proof of ownership',
  additional_details: 'Additional context',
};

export function VerificationAnswersView({
  answers,
}: {
  answers: ClaimRecord['verification_answers'];
}) {
  if (typeof answers === 'string') {
    return (
      <p className="text-sm leading-relaxed whitespace-pre-wrap text-slate-700">
        {answers}
      </p>
    );
  }

  if (Array.isArray(answers)) {
    return (
      <ul className="list-disc space-y-1 pl-4 text-sm text-slate-700">
        {answers.map((entry, idx) => (
          <li key={idx}>{String(entry)}</li>
        ))}
      </ul>
    );
  }

  if (answers && typeof answers === 'object') {
    const entries = Object.entries(answers).filter(
      ([, val]) => val !== null && val !== undefined && String(val).trim() !== '',
    );

    if (entries.length === 0) {
      return <p className="text-sm text-slate-500">No verification details.</p>;
    }

    return (
      <dl className="space-y-2">
        {entries.map(([key, value]) => (
          <div key={key}>
            <dt className="text-xs font-semibold text-slate-500">
              {ANSWER_LABELS[key] ?? key.replace(/_/g, ' ')}
            </dt>
            <dd className="mt-0.5 text-sm leading-relaxed whitespace-pre-wrap text-slate-800">
              {typeof value === 'string' ? value : JSON.stringify(value)}
            </dd>
          </div>
        ))}
      </dl>
    );
  }

  return <p className="text-sm text-slate-500">No verification details.</p>;
}
