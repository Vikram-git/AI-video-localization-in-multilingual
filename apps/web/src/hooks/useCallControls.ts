import { useCallback, useState } from "react";

export function useCallControls(localStream: MediaStream | null) {
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);

  const toggleMute = useCallback(() => {
    if (!localStream) return false;
    const next = !muted;
    localStream.getAudioTracks().forEach((t) => {
      t.enabled = !next;
    });
    setMuted(next);
    return next;
  }, [localStream, muted]);

  const toggleCamera = useCallback(() => {
    if (!localStream) return false;
    const next = !cameraOff;
    localStream.getVideoTracks().forEach((t) => {
      t.enabled = !next;
    });
    setCameraOff(next);
    return next;
  }, [cameraOff, localStream]);

  return { muted, cameraOff, toggleMute, toggleCamera };
}
