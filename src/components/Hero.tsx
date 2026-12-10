import { Suspense, lazy } from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, PackageCheck, Search, Sparkles } from 'lucide-react';
import { useViewportCapabilities } from '../hooks/useViewportCapabilities';
import { Hero3DFallback } from './three/Hero3DFallback';
import { SceneErrorBoundary } from './ui/SceneErrorBoundary';

const BelongingsScene = lazy(() => import('./three/BelongingsScene'));

const trustHighlights = [
  'Quick 60-second reports',
  'Intelligent item matching',
  'Private ownership verification',
];

interface HeroProps {
  onReportLost: () => void;
  onReportFound: () => void;
}

export function Hero({ onReportLost, onReportFound }: HeroProps) {
  const { hasWebGL, prefersReducedMotion, isMobile } =
    useViewportCapabilities();

  return (
    <section className="relative overflow-hidden border-b border-white/10">
      {/* Ambient glowing light cones */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/4 -z-10 h-96 w-96 rounded-full bg-blue-600/20 blur-[120px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-16 right-1/6 -z-10 h-80 w-80 rounded-full bg-cyan-500/15 blur-[110px]"
      />

      <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-12 lg:gap-8 lg:px-8 lg:py-24">
        {/* Left: Copy & Primary CTAs */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          className="text-center lg:col-span-6 lg:text-left"
        >
          <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/30 bg-cyan-500/10 px-3.5 py-1.5 text-xs font-semibold tracking-wide text-cyan-200 shadow-[0_0_24px_rgba(34,211,238,0.16)] sm:text-sm">
            <Sparkles className="h-4 w-4 text-cyan-300" aria-hidden="true" />
            <span>Next-Gen Campus Recovery Platform</span>
          </div>

          <h1 className="mt-6 text-4xl font-bold tracking-tight text-white sm:text-5xl lg:text-6xl lg:leading-[1.08]">
            Recover lost belongings across campus,{' '}
            <span className="bg-gradient-to-r from-blue-400 via-cyan-300 to-teal-200 bg-clip-text text-transparent">
              faster and smarter.
            </span>
          </h1>

          <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg lg:mx-0">
            Misplaced your backpack, keys, headphones, or student ID? Found
            something left behind in a lecture hall? RecoveryFlow reconnects
            owners with lost belongings using intelligent matching and private
            verification.
          </p>

          <div className="mt-9 flex flex-col items-center justify-center gap-4 sm:flex-row lg:justify-start">
            <motion.button
              type="button"
              whileHover={prefersReducedMotion ? undefined : { y: -2, scale: 1.01 }}
              whileTap={prefersReducedMotion ? undefined : { scale: 0.99 }}
              onClick={onReportLost}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 px-7 py-3.5 text-base font-semibold text-white shadow-[0_12px_32px_-8px_rgba(34,211,238,0.5)] transition-all hover:brightness-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#04091a] sm:w-auto"
            >
              <Search className="h-5 w-5" aria-hidden="true" />
              <span>Report Lost Item</span>
            </motion.button>

            <motion.button
              type="button"
              whileHover={prefersReducedMotion ? undefined : { y: -2, scale: 1.01 }}
              whileTap={prefersReducedMotion ? undefined : { scale: 0.99 }}
              onClick={onReportFound}
              className="rf-glass inline-flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-xl border border-emerald-400/35 px-7 py-3.5 text-base font-semibold text-emerald-100 transition-all hover:border-emerald-300/60 hover:bg-emerald-500/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#04091a] sm:w-auto"
            >
              <PackageCheck
                className="h-5 w-5 text-emerald-300"
                aria-hidden="true"
              />
              <span>Report Found Item</span>
            </motion.button>
          </div>

          <ul className="mt-9 flex flex-wrap items-center justify-center gap-x-6 gap-y-3 text-sm text-slate-300 lg:justify-start">
            {trustHighlights.map((highlight) => (
              <li key={highlight} className="flex items-center gap-2">
                <CheckCircle2
                  className="h-4 w-4 shrink-0 text-cyan-400"
                  aria-hidden="true"
                />
                <span>{highlight}</span>
              </li>
            ))}
          </ul>
        </motion.div>

        {/* Right: Interactive 3D Belongings Showcase */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.65, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
          className="lg:col-span-6"
        >
          <div className="rf-glass-elevated relative mx-auto h-[320px] w-full max-w-xl overflow-hidden rounded-3xl sm:h-[400px] lg:h-[440px]">
            {/* Top spatial HUD bar */}
            <div className="pointer-events-none absolute inset-x-4 top-4 z-10 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-slate-950/70 px-3 py-1 text-[11px] font-medium text-cyan-200 backdrop-blur-md">
                <span className="h-2 w-2 rounded-full bg-cyan-400 shadow-[0_0_8px_#22d3ee]" />
                <span>Interactive 3D Campus Vault</span>
              </span>
              <span className="hidden rounded-full border border-white/10 bg-slate-950/70 px-2.5 py-1 text-[11px] font-medium text-slate-300 backdrop-blur-md sm:inline-block">
                RLS Protected
              </span>
            </div>

            <div aria-hidden="true" className="h-full w-full">
              {hasWebGL ? (
                <SceneErrorBoundary fallback={<Hero3DFallback />}>
                  <Suspense fallback={<Hero3DFallback />}>
                    <BelongingsScene
                      isMobile={isMobile}
                      prefersReducedMotion={prefersReducedMotion}
                    />
                  </Suspense>
                </SceneErrorBoundary>
              ) : (
                <Hero3DFallback />
              )}
            </div>

            {/* Bottom floating status legend */}
            <div className="pointer-events-none absolute inset-x-4 bottom-4 z-10 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-slate-950/75 px-3.5 py-2.5 text-xs text-slate-300 backdrop-blur-md">
              <span className="font-medium text-white">
                Backpacks · Keys · Headphones · Wallets
              </span>
              <span className="text-cyan-300">
                {hasWebGL && !prefersReducedMotion
                  ? 'Move cursor to explore depth'
                  : 'Verified campus handoff'}
              </span>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
