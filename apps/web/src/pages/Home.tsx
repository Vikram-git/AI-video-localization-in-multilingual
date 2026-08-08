import { PageHeader } from "../components/layout/PageHeader";
import { VideoUploader } from "../components/upload/VideoUploader";

export function HomePage() {
  return (
    <div className="page-shell">
      <PageHeader
        title="Localize a video"
        description="Upload a video, choose a target language, and we'll handle transcription, translation, dubbing, and composition automatically."
      />

      <VideoUploader />

      <section className="mt-10 grid gap-4 md:grid-cols-3">
        {[
          {
            title: "Whisper transcription",
            description: "Accurate multilingual speech recognition with auto-detected source language."
          },
          {
            title: "Quality-gated translation",
            description: "Script-aware translation with sanitization and a per-language quality gate."
          },
          {
            title: "Time-aligned dubbing",
            description: "Per-segment XTTS or Google TTS with time-stretching to match the video timeline."
          }
        ].map((item) => (
          <div key={item.title} className="rounded-2xl border border-border bg-surface p-5">
            <h3 className="text-sm font-semibold text-text">{item.title}</h3>
            <p className="mt-1.5 text-sm text-text-muted">{item.description}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
