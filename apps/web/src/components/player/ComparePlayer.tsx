import { VideoPlayer } from "./VideoPlayer";

export function ComparePlayer({ originalUrl, dubbedUrl }: { originalUrl?: string; dubbedUrl?: string }) {
  if (!originalUrl || !dubbedUrl) {
    return <VideoPlayer sourceUrl={dubbedUrl || originalUrl} />;
  }
  return (
    <div className="grid gap-3 md:grid-cols-2">
      <div>
        <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-text-muted">Original</p>
        <VideoPlayer sourceUrl={originalUrl} />
      </div>
      <div>
        <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-text-muted">Dubbed</p>
        <VideoPlayer sourceUrl={dubbedUrl} />
      </div>
    </div>
  );
}
