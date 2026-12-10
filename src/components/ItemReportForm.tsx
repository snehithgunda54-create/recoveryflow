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
    badgeClass: 'border-blue-200 bg-blue-50 text-blue-800',
    iconClass: 'text-blue-700',
    submitClass:
      'bg-blue-700 hover:bg-blue-800 focus-visible:ring-blue-700 shadow-blue-700/20',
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
    badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    iconClass: 'text-emerald-700',
    submitClass:
      'bg-emerald-700 hover:bg-emerald-800 focus-visible:ring-emerald-700 shadow-emerald-700/20',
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
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
      <div className="flex items-start justify-between gap-4">
        <div>
          <span
            className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold ${copy.badgeClass}`}
          >
            <Icon className={`h-3.5 w-3.5 ${copy.iconClass}`} aria-hidden="true" />
            <span>{copy.badge}</span>
          </span>

          <h2 className="mt-3 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            {copy.title}
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
            {copy.subtitle}
          </p>
        </div>

        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close report form"
            className="cursor-pointer rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        )}
      </div>

      {submittedItem && (
        <div
          role="status"
          className="mt-6 flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3.5 text-sm text-emerald-900"
        >
          <CheckCircle2
            className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600"
            aria-hidden="true"
          />
          <div>
            <p className="font-semibold">
              {itemType === 'lost' ? 'Lost' : 'Found'} item report submitted!
            </p>
            <p className="mt-0.5 text-emerald-800">
              <span className="font-medium">{submittedItem.item_name}</span> was
              saved with status{' '}
              <span className="inline-block rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold uppercase">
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
          className="mt-6 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          <AlertCircle
            className="mt-0.5 h-4 w-4 shrink-0 text-red-600"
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
              className="block text-sm font-medium text-slate-700"
            >
              Item name <span className="text-red-600">*</span>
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
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100"
            />
            {fieldErrors.itemName && (
              <p className="mt-1.5 text-xs font-medium text-red-600">
                {fieldErrors.itemName}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor={`${itemType}-category`}
              className="block text-sm font-medium text-slate-700"
            >
              Category <span className="text-red-600">*</span>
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
                className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pr-3.5 pl-10 text-sm text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100"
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
              <p className="mt-1.5 text-xs font-medium text-red-600">
                {fieldErrors.category}
              </p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <label
              htmlFor={`${itemType}-location`}
              className="block text-sm font-medium text-slate-700"
            >
              {copy.locationLabel} <span className="text-red-600">*</span>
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
                className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pr-3.5 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100"
              />
            </div>
            {fieldErrors.location && (
              <p className="mt-1.5 text-xs font-medium text-red-600">
                {fieldErrors.location}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor={`${itemType}-report-date`}
              className="block text-sm font-medium text-slate-700"
            >
              {copy.dateLabel} <span className="text-red-600">*</span>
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
                className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pr-3.5 pl-10 text-sm text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100"
              />
            </div>
            {fieldErrors.reportDate && (
              <p className="mt-1.5 text-xs font-medium text-red-600">
                {fieldErrors.reportDate}
              </p>
            )}
          </div>
        </div>

        <div>
          <label
            htmlFor={`${itemType}-description`}
            className="block text-sm font-medium text-slate-700"
          >
            {copy.descriptionLabel} <span className="text-red-600">*</span>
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
            className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100"
          />
          {fieldErrors.description && (
            <p className="mt-1.5 text-xs font-medium text-red-600">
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
              className="cursor-pointer rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
            >
              Cancel
            </button>
          )}
          <button
            type="submit"
            disabled={submitting}
            className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-70 ${copy.submitClass}`}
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
