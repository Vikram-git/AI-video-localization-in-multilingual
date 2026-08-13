import { motion, useReducedMotion } from "framer-motion";

/** CSS/WebGL-free 3D voice orb for the Voice Versa hero. */
export function VoiceVerseScene() {
  const reduced = useReducedMotion() ?? false;

  return (
    <div className="voice-stage relative mx-auto aspect-square w-full max-w-[520px]" aria-hidden>
      <div className="voice-stage-floor absolute inset-x-[8%] bottom-[6%] h-[18%] rounded-[100%] bg-brand-900/20 blur-2xl" />

      <motion.div
        className="absolute inset-0"
        style={{ transformStyle: "preserve-3d", perspective: 1200 }}
        animate={reduced ? undefined : { rotateY: [ -8, 8, -8 ], rotateX: [ 4, -2, 4 ] }}
        transition={reduced ? undefined : { duration: 14, repeat: Infinity, ease: "easeInOut" }}
      >
        {/* Outer orbital ring */}
        <motion.div
          className="absolute left-1/2 top-1/2 h-[78%] w-[78%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-brand-400/40"
          style={{ transform: "rotateX(68deg) translateZ(20px)" }}
          animate={reduced ? undefined : { rotateZ: 360 }}
          transition={reduced ? undefined : { duration: 22, repeat: Infinity, ease: "linear" }}
        />
        <motion.div
          className="absolute left-1/2 top-1/2 h-[62%] w-[62%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-accent/35"
          style={{ transform: "rotateX(68deg) rotateZ(40deg) translateZ(10px)" }}
          animate={reduced ? undefined : { rotateZ: -360 }}
          transition={reduced ? undefined : { duration: 16, repeat: Infinity, ease: "linear" }}
        />

        {/* Core orb */}
        <motion.div
          className="voice-orb absolute left-1/2 top-1/2 h-[42%] w-[42%] -translate-x-1/2 -translate-y-1/2"
          animate={reduced ? undefined : { y: [ -10, 12, -10 ], scale: [ 1, 1.04, 1 ] }}
          transition={reduced ? undefined : { duration: 5.5, repeat: Infinity, ease: "easeInOut" }}
        >
          <div className="voice-orb-core absolute inset-0 rounded-full" />
          <div className="voice-orb-sheen absolute inset-[12%] rounded-full" />
          <div className="absolute inset-0 flex items-center justify-center">
            <WaveBars reduced={reduced} />
          </div>
        </motion.div>

        {/* Floating language chips */}
        {[
          { label: "EN", x: "8%", y: "22%", delay: 0 },
          { label: "TA", x: "78%", y: "18%", delay: 0.4 },
          { label: "HI", x: "12%", y: "68%", delay: 0.8 },
          { label: "JA", x: "74%", y: "64%", delay: 1.2 }
        ].map((chip) => (
          <motion.span
            key={chip.label}
            className="absolute rounded-xl border border-white/40 bg-white/70 px-3 py-1.5 text-xs font-semibold tracking-wide text-brand-800 shadow-card backdrop-blur dark:border-white/10 dark:bg-surface/70 dark:text-brand-100"
            style={{ left: chip.x, top: chip.y }}
            animate={reduced ? undefined : { y: [ 0, -10, 0 ], rotate: [ -2, 2, -2 ] }}
            transition={
              reduced
                ? undefined
                : { duration: 4.2, repeat: Infinity, ease: "easeInOut", delay: chip.delay }
            }
          >
            {chip.label}
          </motion.span>
        ))}

        {/* Ribbon arcs */}
        <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-70" viewBox="0 0 400 400">
          <motion.path
            d="M60 210 C140 110, 260 110, 340 210"
            fill="none"
            stroke="url(#vvGrad)"
            strokeWidth="2.5"
            strokeLinecap="round"
            initial={{ pathLength: 0.2, opacity: 0.4 }}
            animate={reduced ? undefined : { pathLength: [ 0.25, 1, 0.25 ], opacity: [ 0.35, 0.9, 0.35 ] }}
            transition={reduced ? undefined : { duration: 4.8, repeat: Infinity, ease: "easeInOut" }}
          />
          <motion.path
            d="M70 250 C150 320, 250 320, 330 250"
            fill="none"
            stroke="url(#vvGrad2)"
            strokeWidth="2"
            strokeLinecap="round"
            initial={{ pathLength: 0.2, opacity: 0.35 }}
            animate={reduced ? undefined : { pathLength: [ 0.2, 0.95, 0.2 ], opacity: [ 0.25, 0.8, 0.25 ] }}
            transition={reduced ? undefined : { duration: 5.4, repeat: Infinity, ease: "easeInOut", delay: 0.6 }}
          />
          <defs>
            <linearGradient id="vvGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#0f766e" stopOpacity="0" />
              <stop offset="50%" stopColor="#14b8a6" />
              <stop offset="100%" stopColor="#fb923c" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="vvGrad2" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#fb923c" stopOpacity="0" />
              <stop offset="50%" stopColor="#f97316" />
              <stop offset="100%" stopColor="#0d9488" stopOpacity="0" />
            </linearGradient>
          </defs>
        </svg>
      </motion.div>
    </div>
  );
}

function WaveBars({ reduced }: { reduced: boolean }) {
  const bars = [10, 18, 28, 36, 28, 18, 10];
  return (
    <div className="flex h-16 items-end gap-1.5">
      {bars.map((h, i) => (
        <motion.span
          key={i}
          className="w-1.5 rounded-full bg-white/90"
          style={{ height: h }}
          animate={reduced ? undefined : { scaleY: [ 0.55, 1.35, 0.55 ] }}
          transition={
            reduced
              ? undefined
              : { duration: 1.1 + i * 0.08, repeat: Infinity, ease: "easeInOut", delay: i * 0.06 }
          }
        />
      ))}
    </div>
  );
}
