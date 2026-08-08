import { useEffect, useRef } from "react";
import videojs from "video.js";
import "video.js/dist/video-js.css";

export function useVideoPlayer(sourceUrl?: string) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const playerRef = useRef<ReturnType<typeof videojs> | null>(null);

  useEffect(() => {
    if (!videoRef.current) return;
    if (!playerRef.current) {
      playerRef.current = videojs(videoRef.current, { controls: true, preload: "auto" });
    }
    if (sourceUrl) {
      playerRef.current.src({ src: sourceUrl, type: "video/mp4" });
    }
    return () => {
      playerRef.current?.dispose();
      playerRef.current = null;
    };
  }, [sourceUrl]);

  return { videoRef };
}
