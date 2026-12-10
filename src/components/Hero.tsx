import { CheckCircle2, PackageCheck, Search, Sparkles } from 'lucide-react';

const trustHighlights = [
  'Quick 60-second reports',
  'AI-assisted item matching',
  'Verified campus pickup',
];

interface HeroProps {
  onReportLost: () => void;
  onReportFound: () => void;
}

export function Hero({ onReportLost, onReportFound }: HeroProps) {
  return (
    <section className="relative overflow-hidden border-b border-slate-200/80 bg-gradient-to-b from-blue-50/70 via-white to-slate-50">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 mx-auto h-72 max-w-4xl rounded-full bg-blue-100/50 blur-3xl"
      />

      <div className="mx-auto max-w-4xl px-4 py-16 text-center sm:px-6 sm:py-24 lg:px-8 lg:py-28">
        <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3.5 py-1.5 text-xs font-semibold tracking-wide text-blue-800 sm:text-sm">
          <Sparkles className="h-4 w-4 text-blue-700" aria-hidden="true" />
          <span>AI-Powered Campus Lost &amp; Found</span>
        </div>

        <h1 className="mt-6 text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl lg:text-6xl">
          Recover lost belongings across campus,{' '}
          <span className="text-blue-700">faster and smarter.</span>
        </h1>

        <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
          Misplaced your backpack, keys, or student ID? Found something left
          behind in a lecture hall? RecoveryFlow helps students and campus staff
          report items and reconnect owners with what matters most.
        </p>

        <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row sm:gap-5">
          <button
            type="button"
            onClick={onReportLost}
            className="inline-flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-xl bg-blue-700 px-7 py-3.5 text-base font-semibold text-white shadow-sm shadow-blue-700/20 transition-all hover:bg-blue-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2 sm:w-auto"
          >
            <Search className="h-5 w-5" aria-hidden="true" />
            <span>Report Lost Item</span>
          </button>

          <button
            type="button"
            onClick={onReportFound}
            className="inline-flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-xl border border-slate-300 bg-white px-7 py-3.5 text-base font-semibold text-slate-900 shadow-sm transition-all hover:border-emerald-500 hover:bg-emerald-50/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 sm:w-auto"
          >
            <PackageCheck
              className="h-5 w-5 text-emerald-700"
              aria-hidden="true"
            />
            <span>Report Found Item</span>
          </button>
        </div>

        <ul className="mt-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-3 text-sm text-slate-600">
          {trustHighlights.map((highlight) => (
            <li key={highlight} className="flex items-center gap-2">
              <CheckCircle2
                className="h-4 w-4 shrink-0 text-emerald-600"
                aria-hidden="true"
              />
              <span>{highlight}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
