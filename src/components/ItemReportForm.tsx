import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Loader2,
  MapPin,
  PackageCheck,
  Search,
  Tag,
  X,
} from 'lucide-react';
import { createItemReport } from '../lib/items';
import {
  ITEM_CATEGORIES,
  type ItemRecord,
  type ItemType,
} from '../types/item';

interface ItemReportFormProps {
  itemType: ItemType;
  onSuccess?: (item: ItemRecord) => void;
  onCancel?: () => void;
}

interface FieldErrors {
  itemName?: string;
  category?: string;
  location?: string;
  reportDate?: string;
  description?: string;
}

function getTodayLocalDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

const formCopyByType = {
  lost: {
    badge: 'Lost Item Report',
    title: 'Report a Lost Item',
    subtitle:
      'Share details about what went missing on campus so finders can match and return it.',
    itemNamePlaceholder: 'e.g., Navy JanSport Backpack, Silver MacBook Air',
    locationLabel: 'Last seen location',
    locationPlaceholder: 'e.g., Science Building Room 204, Main Library 2F',
    dateLabel: 'Date lost',
    descriptionLabel: 'Item description',
    descriptionPlaceholder:
      'Describe color, brand, size, or visible markings. Avoid posting private serial numbers or secrets you will use to verify ownership.',
    submitLabel: 'Submit Lost Item Report',
    submittingLabel: 'Submitting lost report...',
    Icon: Search,
    badgeClass: 'border-cyan-400/35 bg-cyan-500/15 text-cyan-200',
    iconClass: 'text-cyan-300',
    submitClass:
      'bg-gradient-to-r from-blue-600 to-cyan-500 hover:brightness-110 focus-visible:ring-cyan-300 shadow-[0_8px_24px_-6px_rgba(34,211,238,0.45)]',
  },
  found: {
    badge: 'Found Item Report',
    title: 'Report a Found Item',
    subtitle:
      'Log an item you found on campus so its rightful owner can verify and recover it.',
    itemNamePlaceholder: 'e.g., Black Hydro Flask, Car Keys on Blue Lanyard',
    locationLabel: 'Found location',
    locationPlaceholder: 'e.g., Student Union Cafeteria, North Quad Bench',
    dateLabel: 'Date found',
    descriptionLabel: 'Item description',
    descriptionPlaceholder:
      'Share general appearance details (color, type, approximate brand). Keep one or two unique details private so the owner can prove ownership.',
    submitLabel: 'Submit Found Item Report',
    submittingLabel: 'Submitting found report...',
    Icon: PackageCheck,
    badgeClass: 'border-emerald-400/35 bg-emerald-500/15 text-emerald-200',
    iconClass: 'text-emerald-300',
    submitClass:
      'bg-gradient-to-r from-emerald-600 to-teal-500 hover:brightness-110 focus-visible:ring-emerald-300 shadow-[0_8px_24px_-6px_rgba(16,185,129,0.45)]',
  },
} as const;

export function ItemReportForm({
  itemType,
  onSuccess,
  onCancel,
}: ItemReportFormProps) {
  const copy = formCopyByType[itemType];
  const Icon = copy.Icon;
  const today = getTodayLocalDate();

  const [itemName, setItemName] = useState('');
  const [category, setCategory] = useState('');
  const [location, setLocation] = useState('');
  const [reportDate, setReportDate] = useState(today);
  const [description, setDescription] = useState('');

  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedItem, setSubmittedItem] = useState<ItemRecord | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function validateForm(): FieldErrors {
    const errors: FieldErrors = {};

    if (!itemName.trim()) {
      errors.itemName = 'Item name is required.';
    } else if (itemName.trim().length > 120) {
      errors.itemName = 'Item name must be 120 characters or fewer.';
    }

    if (!category.trim()) {
      errors.category = 'Please select a category.';
    }

    if (!location.trim()) {
      errors.location = 'Campus location is required.';
    } else if (location.trim().length > 160) {
      errors.location = 'Location must be 160 characters or fewer.';
    }

    if (!reportDate.trim()) {
      errors.reportDate = 'Date is required.';
    } else if (reportDate > getTodayLocalDate()) {
      errors.reportDate = 'Date cannot be in the future.';
    }

    if (!description.trim()) {
      errors.description = 'Please provide a brief description of the item.';
    } else if (description.trim().length < 10) {
      errors.description =
        'Please enter at least 10 characters so others can identify the item.';
    }

    return errors;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitError(null);
    setSubmittedItem(null);

    const errors = validateForm();
    setFieldErrors(errors);

    if (Object.keys(errors).length > 0) {
      return;
    }

    setSubmitting(true);

    try {
      const { data, error } = await createItemReport({
        itemName,
        category,
        description,
        location,
        reportDate,
        itemType,
      });

      if (error || !data) {
        setSubmitError(
          error ?? 'Could not save your report. Please try again.',
        );
        return;
      }

      setSubmittedItem(data);
      setItemName('');
      setCategory('');
      setLocation('');
      setReportDate(getTodayLocalDate());
      setDescription('');
      setFieldErrors({});
      onSuccess?.(data);
    } catch {
      setSubmitError(
        'An unexpected error occurred while saving your report. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  function clearFieldError(field: keyof FieldErrors) {
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  }

  return (
    <div className="rf-glass-elevated rounded-3xl p-6 sm:p-8">
      <div className="flex items-start justify-between gap-4">
        <div>
          <span
            className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold ${copy.badgeClass}`}
          >
            <Icon className={`h-3.5 w-3.5 ${copy.iconClass}`} aria-hidden="true" />
            <span>{copy.badge}</span>
          </span>

          <h2 className="mt-3 text-xl font-bold tracking-tight text-white sm:text-2xl">
            {copy.title}
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
            {copy.subtitle}
          </p>
        </div>

        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close report form"
            className="cursor-pointer rounded-xl p-1.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        )}
      </div>

      {submittedItem && (
        <div
          role="status"
          className="mt-6 flex items-start gap-3 rounded-xl border border-emerald-400/35 bg-emerald-950/70 px-4 py-3.5 text-sm text-emerald-100"
        >
          <CheckCircle2
            className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400"
            aria-hidden="true"
          />
          <div>
            <p className="font-semibold">
              {itemType === 'lost' ? 'Lost' : 'Found'} item report submitted!
            </p>
            <p className="mt-0.5 text-emerald-200">
              <span className="font-medium">{submittedItem.item_name}</span> was
              saved with status{' '}
              <span className="inline-block rounded-full border border-emerald-400/30 bg-emerald-500/20 px-2 py-0.5 text-xs font-semibold uppercase">
                {submittedItem.status}
              </span>
              .
            </p>
          </div>
        </div>
      )}

      {submitError && (
        <div
          role="alert"
          className="mt-6 flex items-start gap-2.5 rounded-xl border border-rose-400/35 bg-rose-950/70 px-4 py-3 text-sm text-rose-100"
        >
          <AlertCircle
            className="mt-0.5 h-4 w-4 shrink-0 text-rose-400"
            aria-hidden="true"
          />
          <span>{submitError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <label
              htmlFor={`${itemType}-item-name`}
              className="block text-sm font-medium text-slate-200"
            >
              Item name <span className="text-rose-400">*</span>
            </label>
            <input
              id={`${itemType}-item-name`}
              name="itemName"
              type="text"
              required
              maxLength={120}
              disabled={submitting}
              value={itemName}
              onChange={(event) => {
                setItemName(event.target.value);
                clearFieldError('itemName');
              }}
              placeholder={copy.itemNamePlaceholder}
              aria-invalid={Boolean(fieldErrors.itemName)}
              className="rf-input mt-1.5 w-full rounded-xl px-3.5 py-2.5 text-sm"
            />
            {fieldErrors.itemName && (
              <p className="mt-1.5 text-xs font-medium text-rose-300">
                {fieldErrors.itemName}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor={`${itemType}-category`}
              className="block text-sm font-medium text-slate-200"
            >
              Category <span className="text-rose-400">*</span>
            </label>
            <div className="relative mt-1.5">
              <Tag
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <select
                id={`${itemType}-category`}
                name="category"
                required
                disabled={submitting}
                value={category}
                onChange={(event) => {
                  setCategory(event.target.value);
                  clearFieldError('category');
                }}
                aria-invalid={Boolean(fieldErrors.category)}
                className="rf-input w-full rounded-xl py-2.5 pr-3.5 pl-10 text-sm"
              >
                <option value="">Select a category</option>
                {ITEM_CATEGORIES.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </div>
            {fieldErrors.category && (
              <p className="mt-1.5 text-xs font-medium text-rose-300">
                {fieldErrors.category}
              </p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <label
              htmlFor={`${itemType}-location`}
              className="block text-sm font-medium text-slate-200"
            >
              {copy.locationLabel} <span className="text-rose-400">*</span>
            </label>
            <div className="relative mt-1.5">
              <MapPin
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id={`${itemType}-location`}
                name="location"
                type="text"
                required
                maxLength={160}
                disabled={submitting}
                value={location}
                onChange={(event) => {
                  setLocation(event.target.value);
                  clearFieldError('location');
                }}
                placeholder={copy.locationPlaceholder}
                aria-invalid={Boolean(fieldErrors.location)}
                className="rf-input w-full rounded-xl py-2.5 pr-3.5 pl-10 text-sm"
              />
            </div>
            {fieldErrors.location && (
              <p className="mt-1.5 text-xs font-medium text-rose-300">
                {fieldErrors.location}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor={`${itemType}-report-date`}
              className="block text-sm font-medium text-slate-200"
            >
              {copy.dateLabel} <span className="text-rose-400">*</span>
            </label>
            <div className="relative mt-1.5">
              <Calendar
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id={`${itemType}-report-date`}
                name="reportDate"
                type="date"
                required
                max={today}
                disabled={submitting}
                value={reportDate}
                onChange={(event) => {
                  setReportDate(event.target.value);
                  clearFieldError('reportDate');
                }}
                aria-invalid={Boolean(fieldErrors.reportDate)}
                className="rf-input w-full rounded-xl py-2.5 pr-3.5 pl-10 text-sm"
              />
            </div>
            {fieldErrors.reportDate && (
              <p className="mt-1.5 text-xs font-medium text-rose-300">
                {fieldErrors.reportDate}
              </p>
            )}
          </div>
        </div>

        <div>
          <label
            htmlFor={`${itemType}-description`}
            className="block text-sm font-medium text-slate-200"
          >
            {copy.descriptionLabel} <span className="text-rose-400">*</span>
          </label>
          <textarea
            id={`${itemType}-description`}
            name="description"
            rows={4}
            required
            disabled={submitting}
            value={description}
            onChange={(event) => {
              setDescription(event.target.value);
              clearFieldError('description');
            }}
            placeholder={copy.descriptionPlaceholder}
            aria-invalid={Boolean(fieldErrors.description)}
            className="rf-input mt-1.5 w-full rounded-xl px-3.5 py-2.5 text-sm"
          />
          {fieldErrors.description && (
            <p className="mt-1.5 text-xs font-medium text-rose-300">
              {fieldErrors.description}
            </p>
          )}
        </div>

        <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              disabled={submitting}
              className="cursor-pointer rounded-xl border border-white/15 bg-white/5 px-5 py-2.5 text-sm font-semibold text-slate-200 transition-colors hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 disabled:cursor-not-allowed disabled:opacity-60"
            >
              Cancel
            </button>
          )}
          <button
            type="submit"
            disabled={submitting}
            className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl px-6 py-2.5 text-sm font-semibold text-white transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 disabled:cursor-not-allowed disabled:opacity-70 ${copy.submitClass}`}
          >
            {submitting && (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            )}
            <span>{submitting ? copy.submittingLabel : copy.submitLabel}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
