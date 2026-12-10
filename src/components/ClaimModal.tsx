import { useEffect, useState, type FormEvent } from 'react';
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
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="claim-modal-title"
      onClick={(event) => {
        if (event.target === event.currentTarget && !submitting) {
          onClose();
        }
      }}
    >
      <div className="relative my-8 w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl sm:p-7">
        <button
          type="button"
          onClick={onClose}
          disabled={submitting}
          aria-label="Close claim dialog"
          className="absolute top-4 right-4 cursor-pointer rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>

        <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-800">
          <ShieldCheck className="h-3.5 w-3.5 text-blue-700" aria-hidden="true" />
          <span>Private Ownership Verification</span>
        </div>

        <h2
          id="claim-modal-title"
          className="mt-3 text-xl font-bold tracking-tight text-slate-900"
        >
          Claim Found Item
        </h2>

        <p className="mt-1 text-sm text-slate-600">
          Your answers are private and visible only to you and the person who
          reported this item.
        </p>

        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
          <p className="text-sm font-semibold text-slate-900">
            {item.item_name}
          </p>
          <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1">
              <Tag className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              {item.category}
            </span>
            <span className="inline-flex items-center gap-1">
              <MapPin
                className="h-3.5 w-3.5 text-slate-400"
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
              className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3.5 text-sm text-emerald-900"
            >
              <CheckCircle2
                className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600"
                aria-hidden="true"
              />
              <div>
                <p className="font-semibold">Claim submitted for review</p>
                <p className="mt-1 text-emerald-800">
                  Your verification answers were saved with status{' '}
                  <span className="inline-block rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold uppercase">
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
                className="cursor-pointer rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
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
                className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800"
              >
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-red-600"
                  aria-hidden="true"
                />
                <span>{submitError}</span>
              </div>
            )}

            <div>
              <label
                htmlFor="claim-identifying-features"
                className="block text-sm font-medium text-slate-700"
              >
                Unique identifying features{' '}
                <span className="text-red-600">*</span>
              </label>
              <textarea
                id="claim-identifying-features"
                rows={3}
                required
                disabled={submitting}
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
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100"
              />
              {fieldErrors.identifyingFeatures && (
                <p className="mt-1 text-xs font-medium text-red-600">
                  {fieldErrors.identifyingFeatures}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="claim-contents-proof"
                className="block text-sm font-medium text-slate-700"
              >
                Contents, serial number suffix, or ownership proof{' '}
                <span className="text-red-600">*</span>
              </label>
              <textarea
                id="claim-contents-proof"
                rows={3}
                required
                disabled={submitting}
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
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100"
              />
              {fieldErrors.contentsOrProof && (
                <p className="mt-1 text-xs font-medium text-red-600">
                  {fieldErrors.contentsOrProof}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="claim-additional-details"
                className="block text-sm font-medium text-slate-700"
              >
                Approximate time lost &amp; extra notes{' '}
                <span className="text-xs font-normal text-slate-500">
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
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100"
              />
            </div>

            <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                className="cursor-pointer rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-blue-700/20 transition-all hover:bg-blue-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-70"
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
