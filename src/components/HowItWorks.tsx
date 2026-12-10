import { recoverySteps } from '../data/recoverySteps';
import { TiltCard } from './ui/TiltCard';

export function HowItWorks() {
  return (
    <section
      id="how-it-works"
      className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8 lg:py-24"
    >
      <div className="mx-auto max-w-2xl text-center">
        <p className="text-sm font-semibold tracking-wider text-cyan-300 uppercase">
          How It Works
        </p>
        <h2 className="mt-2 text-3xl font-bold tracking-tight text-white sm:text-4xl">
          A simple path back to your belongings
        </h2>
        <p className="mt-4 text-base leading-relaxed text-slate-300">
          Whether you lost an item between classes or turned something in,
          RecoveryFlow keeps the recovery process clear, private, and reliable.
        </p>
      </div>

      <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3 lg:gap-8">
        {recoverySteps.map((step) => {
          const Icon = step.icon;

          return (
            <TiltCard key={step.number} className="h-full">
              <article className="rf-glass flex h-full flex-col rounded-2xl p-6 transition-all duration-300 hover:border-cyan-400/35 hover:shadow-[0_20px_50px_-15px_rgba(34,211,238,0.2)] sm:p-7">
                <div className="flex items-center justify-between">
                  <span className="flex h-12 w-12 items-center justify-center rounded-xl border border-cyan-400/25 bg-gradient-to-br from-blue-500/20 to-cyan-400/15 text-cyan-300 shadow-[0_0_20px_rgba(34,211,238,0.18)]">
                    <Icon className="h-6 w-6" aria-hidden="true" />
                  </span>
                  <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-xs font-bold tracking-wider text-slate-300">
                    {step.number}
                  </span>
                </div>

                <h3 className="mt-6 text-lg font-semibold text-white">
                  {step.title}
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-300 sm:text-base">
                  {step.description}
                </p>
              </article>
            </TiltCard>
          );
        })}
      </div>
    </section>
  );
}
