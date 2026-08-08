import { useEffect, useMemo, useRef } from "react";
import type { CallParticipantState } from "../../stores/callStore";
import { SubtitleOverlay } from "./SubtitleOverlay";

export function VideoTile({
  participant,
  isLocal,
  subtitlesEnabled,
}: {
  participant: CallParticipantState;
  isLocal: boolean;
  subtitlesEnabled: boolean;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  useEffect(() => {
    if (videoRef.current && participant.stream) {
      videoRef.current.srcObject = participant.stream;
    }
  }, [participant.stream]);

  const initials = useMemo(
    () =>
      participant.displayName
        .split(" ")
        .map((x) => x.trim()[0] || "")
        .join("")
        .slice(0, 2)
        .toUpperCase(),
    [participant.displayName]
  );

  return (
    <div className="relative overflow-hidden rounded-xl bg-black/60">
      <video ref={videoRef} autoPlay playsInline muted={isLocal} className="h-full w-full object-cover" />
      {participant.isCameraOff && (
        <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-brand-700/60 to-brand-500/50">
          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-white/20 text-2xl font-semibold text-white">
            {initials}
          </div>
        </div>
      )}
      <div className="absolute bottom-3 left-3 rounded-md bg-black/60 px-2 py-1 text-xs text-white">
        {participant.displayName} {participant.isMuted ? "· muted" : ""}
      </div>
      {subtitlesEnabled && <SubtitleOverlay subtitles={participant.subtitles} />}
    </div>
  );
}
