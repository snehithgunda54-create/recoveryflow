import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  MapPin,
  ShieldCheck,
  Tag,
  X,
} from 'lucide-react';
import { submitClaim } from '../lib/claims';
import type { ClaimRecord } from '../types/claim';
import type { AvailableItem } from '../types/item';
import { formatReportDate } from './ReportCard';

interface ClaimModalProps {
  item: AvailableItem | null;
  onClose: () => void;
  onSubmitted: (claim: ClaimRecord) => void;
}

interface ClaimFormErrors {
  identifyingFeatures?: string;
  contentsOrProof?: string;
}

export function ClaimModal({ item, onClose, onSubmitted }: ClaimModalProps) {
  const [identifyingFeatures, setIdentifyingFeatures] = useState('');
  const [contentsOrProof, setContentsOrProof] = useState('');
  const [additionalDetails, setAdditionalDetails] = useState('');
  const [fieldErrors, setFieldErrors] = useState<ClaimFormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedClaim, setSubmittedClaim] = useState<ClaimRecord | null>(
    null,
  );
  const [submitting, setSubmitting] = useState(false);
  const dialogPanelRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    setIdentifyingFeatures('');
    setContentsOrProof('');
    setAdditionalDetails('');
    setFieldErrors({});
    setSubmitError(null);
    setSubmittedClaim(null);
    setSubmitting(false);
  }, [item?.id]);

  useEffect(() => {
    if (!item) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    dialogPanelRef.current?.focus();

    return () => {
      previousFocusRef.current?.focus();
    };
  }, [item]);

  useEffect(() => {
    if (!item) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !submitting) {
        onClose();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [item, submitting, onClose]);

  if (!item) return null;

  function validate(): ClaimFormErrors {
    const errors: ClaimFormErrors = {};

    if (!identifyingFeatures.trim()) {
      errors.identifyingFeatures =
        'Please describe unique identifying details not listed publicly.';
    } else if (identifyingFeatures.trim().length < 5) {
      errors.identifyingFeatures =
        'Please provide a bit more detail (at least 5 characters).';
    }

    if (!contentsOrProof.trim()) {
      errors.contentsOrProof =
        'Please describe contents, markings, or other ownership proof.';
    } else if (contentsOrProof.trim().length < 5) {
      errors.contentsOrProof =
        'Please provide a bit more detail (at least 5 characters).';
    }

    return errors;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!item || submitting) return;

    setSubmitError(null);
    const errors = validate();
    setFieldErrors(errors);

    if (Object.keys(errors).length > 0) {
      return;
    }

    setSubmitting(true);

    try {
      const { data, error } = await submitClaim({
        itemId: item.id,
        verificationAnswers: {
          identifying_features: identifyingFeatures,
          contents_or_proof: contentsOrProof,
          additional_details: additionalDetails,
        },
      });

      if (error || !data) {
        setSubmitError(
          error ?? 'Could not submit your claim. Please try again.',
        );
        return;
      }

      setSubmittedClaim(data);
      onSubmitted(data);
    } catch {
      setSubmitError(
        'An unexpected error occurred while submitting your claim. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/75 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="claim-modal-title"
      onClick={(event) => {
        if (event.target === event.currentTarget && !submitting) {
          onClose();
        }
      }}
    >
      <div
        ref={dialogPanelRef}
        tabIndex={-1}
        className="rf-glass-elevated relative my-8 w-full max-w-lg rounded-3xl p-6 focus:outline-none sm:p-7"
      >
        <button
          type="button"
          onClick={onClose}
          disabled={submitting}
          aria-label="Close claim dialog"
          className="absolute top-4 right-4 cursor-pointer rounded-xl p-1.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>

        <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/35 bg-cyan-500/15 px-3 py-1 text-xs font-semibold text-cyan-200">
          <ShieldCheck className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
          <span>Private Ownership Verification</span>
        </div>

        <h2
          id="claim-modal-title"
          className="mt-3 text-xl font-bold tracking-tight text-white"
        >
          Claim Found Item
        </h2>

        <p className="mt-1 text-sm text-slate-300">
          Your answers are private and visible only to you and the person who
          reported this item.
        </p>

        <div className="rf-glass-subcard mt-4 rounded-2xl p-3.5">
          <p className="text-sm font-semibold text-white">{item.item_name}</p>
          <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-300">
            <span className="inline-flex items-center gap-1">
              <Tag className="h-3.5 w-3.5 text-cyan-300/80" aria-hidden="true" />
              {item.category}
            </span>
            <span className="inline-flex items-center gap-1">
              <MapPin
                className="h-3.5 w-3.5 text-cyan-300/80"
                aria-hidden="true"
              />
              {item.location}
            </span>
            <span>Reported {formatReportDate(item.report_date)}</span>
          </div>
        </div>

        {submittedClaim ? (
          <div className="mt-5 space-y-4">
            <div
              role="status"
              className="flex items-start gap-3 rounded-xl border border-emerald-400/35 bg-emerald-950/70 px-4 py-3.5 text-sm text-emerald-100"
            >
              <CheckCircle2
                className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400"
                aria-hidden="true"
              />
              <div>
                <p className="font-semibold">Claim submitted for review</p>
                <p className="mt-1 text-emerald-200">
                  Your verification answers were saved with status{' '}
                  <span className="inline-block rounded-full border border-emerald-400/30 bg-emerald-500/20 px-2 py-0.5 text-xs font-semibold uppercase">
                    {submittedClaim.status}
                  </span>
                  . You can track its progress in <strong>My Claims</strong>.
                </p>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="cursor-pointer rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 px-5 py-2.5 text-sm font-semibold text-white transition-all hover:brightness-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
            {submitError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-rose-400/35 bg-rose-950/70 px-3.5 py-3 text-sm text-rose-100"
              >
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-rose-400"
                  aria-hidden="true"
                />
                <span>{submitError}</span>
              </div>
            )}

            <div>
              <label
                htmlFor="claim-identifying-features"
                className="block text-sm font-medium text-slate-200"
              >
                Unique identifying features{' '}
                <span className="text-rose-400">*</span>
              </label>
              <textarea
                id="claim-identifying-features"
                rows={3}
                required
                disabled={submitting}
                aria-invalid={Boolean(fieldErrors.identifyingFeatures)}
                aria-describedby={
                  fieldErrors.identifyingFeatures
                    ? 'claim-identifying-features-error'
                    : undefined
                }
                value={identifyingFeatures}
                onChange={(event) => {
                  setIdentifyingFeatures(event.target.value);
                  if (fieldErrors.identifyingFeatures) {
                    setFieldErrors((prev) => ({
                      ...prev,
                      identifyingFeatures: undefined,
                    }));
                  }
                }}
                placeholder="Describe stickers, scratches, initials, engraving, or specific color details not mentioned in the listing."
                className="rf-input mt-1.5 w-full rounded-xl px-3.5 py-2.5 text-sm"
              />
              {fieldErrors.identifyingFeatures && (
                <p
                  id="claim-identifying-features-error"
                  className="mt-1 text-xs font-medium text-rose-300"
                >
                  {fieldErrors.identifyingFeatures}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="claim-contents-proof"
                className="block text-sm font-medium text-slate-200"
              >
                Contents, serial number suffix, or ownership proof{' '}
                <span className="text-rose-400">*</span>
              </label>
              <textarea
                id="claim-contents-proof"
                rows={3}
                required
                disabled={submitting}
                aria-invalid={Boolean(fieldErrors.contentsOrProof)}
                aria-describedby={
                  fieldErrors.contentsOrProof
                    ? 'claim-contents-proof-error'
                    : undefined
                }
                value={contentsOrProof}
                onChange={(event) => {
                  setContentsOrProof(event.target.value);
                  if (fieldErrors.contentsOrProof) {
                    setFieldErrors((prev) => ({
                      ...prev,
                      contentsOrProof: undefined,
                    }));
                  }
                }}
                placeholder="Mention items inside a bag/wallet, keychain details, lockscreen wallpaper, or last 4 digits of a serial number."
                className="rf-input mt-1.5 w-full rounded-xl px-3.5 py-2.5 text-sm"
              />
              {fieldErrors.contentsOrProof && (
                <p
                  id="claim-contents-proof-error"
                  className="mt-1 text-xs font-medium text-rose-300"
                >
                  {fieldErrors.contentsOrProof}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="claim-additional-details"
                className="block text-sm font-medium text-slate-200"
              >
                Approximate time lost &amp; extra notes{' '}
                <span className="text-xs font-normal text-slate-400">
                  (optional)
                </span>
              </label>
              <input
                id="claim-additional-details"
                type="text"
                disabled={submitting}
                value={additionalDetails}
                onChange={(event) => setAdditionalDetails(event.target.value)}
                placeholder="e.g., Left near the 2nd floor study tables around 2:30 PM"
                className="rf-input mt-1.5 w-full rounded-xl px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                className="cursor-pointer rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold text-slate-200 transition-colors hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 px-5 py-2.5 text-sm font-semibold text-white shadow-[0_8px_24px_-6px_rgba(34,211,238,0.45)] transition-all hover:brightness-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 disabled:cursor-not-allowed disabled:opacity-70"
              >
                {submitting && (
                  <Loader2
                    className="h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />
                )}
                <span>
                  {submitting ? 'Submitting claim...' : 'Submit Claim'}
                </span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
