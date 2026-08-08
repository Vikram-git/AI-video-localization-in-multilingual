import { Job } from "../../types";

const STAGES: { id: string; label: string; description: string }[] = [
  { id: "normalizing", label: "Normalizing", description: "Probing and standardizing the video" },
  { id: "transcribing", label: "Transcribing", description: "Whisper speech recognition" },
  { id: "translating", label: "Translating", description: "Script-aware AI translation" },
  { id: "synthesizing", label: "Synthesizing", description: "Per-segment dubbing with time alignment" },
  { id: "composing", label: "Composing", description: "Muxing video, audio, and subtitles" }
];

type StageState = "completed" | "active" | "pending";

function stageState(stageId: string, job: Job): StageState {
  const stageIndex = STAGES.findIndex((s) => s.id === stageId);
  const currentIndex = STAGES.findIndex((s) => s.id === job.current_stage);
  if (job.status === "completed") return "completed";
  if (job.status === "failed") {
    if (currentIndex >= 0 && stageIndex < currentIndex) return "completed";
    if (stageIndex === currentIndex) return "active";
    return "pending";
  }
  if (currentIndex < 0) return "pending";
  if (stageIndex < currentIndex) return "completed";
  if (stageIndex === currentIndex) return "active";
  return "pending";
}

export function StageTimeline({ job }: { job: Job }) {
  return (
    <ol className="space-y-0">
      {STAGES.map((stage, idx) => {
        const state = stageState(stage.id, job);
        const isLast = idx === STAGES.length - 1;
        return (
          <li key={stage.id} className="relative flex gap-4 pb-5 last:pb-0">
            {!isLast && (
              <span
                className={`absolute left-3 top-7 h-full w-px ${
                  state === "completed" ? "bg-brand-600" : "bg-border"
                }`}
                aria-hidden
              />
            )}
            <span
              className={`relative z-10 mt-0.5 flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full border ${
                state === "completed"
                  ? "border-brand-600 bg-brand-600 text-white"
                  : state === "active"
                  ? "border-brand-600 bg-surface text-brand-600"
                  : "border-border bg-surface text-text-muted"
              }`}
            >
              {state === "completed" ? (
                <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.5" className="h-3 w-3">
                  <path d="M5 10l3.5 3.5L15 6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              ) : state === "active" ? (
                <span className="h-2 w-2 animate-pulse rounded-full bg-brand-600" />
              ) : (
                <span className="h-1.5 w-1.5 rounded-full bg-text-muted/60" />
              )}
            </span>
            <div className="min-w-0 pb-1">
              <p
                className={`text-sm font-medium ${
                  state === "pending" ? "text-text-muted" : "text-text"
                }`}
              >
                {stage.label}
              </p>
              <p className="mt-0.5 text-xs text-text-muted">{stage.description}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
