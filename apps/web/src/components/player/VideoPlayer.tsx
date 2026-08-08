import { useVideoPlayer } from "../../hooks/useVideoPlayer";

export function VideoPlayer({ sourceUrl }: { sourceUrl?: string }) {
  const { videoRef } = useVideoPlayer(sourceUrl);
  return (
    <div className="overflow-hidden rounded-xl border border-border bg-black">
      <video
        ref={videoRef}
        className="video-js vjs-big-play-centered aspect-video w-full"
      />
    </div>
  );
}
