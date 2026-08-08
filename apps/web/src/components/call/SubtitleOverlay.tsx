import { AnimatePresence, motion } from "framer-motion";
import type { SubtitleEntry } from "../../stores/callStore";

export function SubtitleOverlay({ subtitles }: { subtitles: SubtitleEntry[] }) {
  const active = subtitles.slice(-2);
  return (
    <div className="pointer-events-none absolute bottom-3 left-0 right-0 z-10 flex flex-col items-center gap-1 px-3">
      <AnimatePresence mode="popLayout">
        {active.map((sub) => (
          <motion.div
            key={sub.id}
            initial={{ opacity: 0, y: 6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            className="max-w-[85%] rounded-lg border border-white/15 bg-black/70 px-3.5 py-1.5 text-center text-sm font-medium text-white backdrop-blur"
          >
            <div className="truncate">{sub.translatedText}</div>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
