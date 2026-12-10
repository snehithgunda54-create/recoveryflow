import { recoverySteps } from '../data/recoverySteps';

export function HowItWorks() {
  return (
    <section
      id="how-it-works"
      className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8 lg:py-24"
    >
      <div className="mx-auto max-w-2xl text-center">
        <p className="text-sm font-semibold tracking-wider text-blue-700 uppercase">
          How It Works
        </p>
        <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
          A simple path back to your belongings
        </h2>
        <p className="mt-4 text-base leading-relaxed text-slate-600">
          Whether you lost an item between classes or turned something in,
          RecoveryFlow keeps the recovery process clear and reliable.
        </p>
      </div>

      <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3 lg:gap-8">
        {recoverySteps.map((step) => {
          const Icon = step.icon;

          return (
            <article
              key={step.number}
              className="flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition-shadow hover:shadow-md sm:p-7"
            >
              <div className="flex items-center justify-between">
                <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                  <Icon className="h-6 w-6" aria-hidden="true" />
                </span>
                <span className="text-sm font-bold tracking-wider text-slate-400">
                  {step.number}
                </span>
              </div>

              <h3 className="mt-6 text-lg font-semibold text-slate-900">
                {step.title}
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600 sm:text-base">
                {step.description}
              </p>
            </article>
          );
        })}
      </div>
    </section>
  );
}
