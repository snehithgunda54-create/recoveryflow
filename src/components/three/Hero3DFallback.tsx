import {
  Backpack,
  Headphones,
  KeyRound,
  Sparkles,
  Wallet,
} from 'lucide-react';

export function Hero3DFallback() {
  return (
    <div
      aria-hidden="true"
      className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-3xl"
    >
      {/* Glowing orbital rings */}
      <div className="rf-animate-pulse-ring absolute h-64 w-64 rounded-full border border-cyan-400/30 shadow-[0_0_60px_rgba(34,211,238,0.2)] sm:h-76 sm:w-76" />
      <div className="absolute h-44 w-44 rounded-full border border-blue-400/35 sm:h-52 sm:w-52" />

      {/* Center recovery beacon */}
      <div className="rf-glass-elevated relative z-10 flex h-24 w-24 flex-col items-center justify-center rounded-2xl border border-cyan-400/40 shadow-[0_0_45px_rgba(6,182,212,0.32)]">
        <Sparkles className="h-8 w-8 text-cyan-300" />
        <span className="mt-1 text-[10px] font-semibold tracking-wider text-cyan-200 uppercase">
          Match Core
        </span>
      </div>

      {/* Floating 3D-styled belonging cards */}
      <div className="rf-glass-elevated rf-animate-float absolute top-7 left-6 flex items-center gap-2.5 rounded-2xl px-3.5 py-2.5 sm:top-10 sm:left-10">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-500/20 text-blue-300">
          <Backpack className="h-5 w-5" />
        </span>
        <div>
          <p className="text-xs font-semibold text-white">Backpack</p>
          <p className="text-[11px] text-cyan-300">Library 2F</p>
        </div>
      </div>

      <div className="rf-glass-elevated rf-animate-float-delayed absolute top-9 right-5 flex items-center gap-2.5 rounded-2xl px-3.5 py-2.5 sm:top-12 sm:right-9">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-500/20 text-cyan-300">
          <Headphones className="h-5 w-5" />
        </span>
        <div>
          <p className="text-xs font-semibold text-white">Headphones</p>
          <p className="text-[11px] text-emerald-300">92% Match</p>
        </div>
      </div>

      <div className="rf-glass-elevated rf-animate-float-delayed absolute bottom-8 left-7 flex items-center gap-2.5 rounded-2xl px-3.5 py-2.5 sm:bottom-11 sm:left-11">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/20 text-amber-300">
          <KeyRound className="h-5 w-5" />
        </span>
        <div>
          <p className="text-xs font-semibold text-white">Campus Keys</p>
          <p className="text-[11px] text-slate-300">Verified</p>
        </div>
      </div>

      <div className="rf-glass-elevated rf-animate-float absolute right-6 bottom-7 flex items-center gap-2.5 rounded-2xl px-3.5 py-2.5 sm:right-10 sm:bottom-10">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-300">
          <Wallet className="h-5 w-5" />
        </span>
        <div>
          <p className="text-xs font-semibold text-white">Wallet &amp; ID</p>
          <p className="text-[11px] text-emerald-300">Recovered</p>
        </div>
      </div>
    </div>
  );
}
