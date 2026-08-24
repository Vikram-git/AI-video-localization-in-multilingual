import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { languages } from "@linguavid/shared";

import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { Label } from "../components/ui/Label";
import { Select } from "../components/ui/Select";

import { InviteLink } from "../components/call/InviteLink";
import { VideoTile } from "../components/call/VideoTile";
import { useCallStore } from "../stores/callStore";
import { useAuthStore } from "../stores/authStore";
import { useSubtitleSocket } from "../hooks/useSubtitleSocket";
import { useAudioCapture } from "../hooks/useAudioCapture";
import { useWebRTC } from "../hooks/useWebRTC";
import { useCallControls } from "../hooks/useCallControls";

type CallJoinState = {
  room_id: string;
  room_code: string;
  participant_id: string;
  token: string;
  display_name: string;
  subtitle_lang: string;
};

function readJoinState(roomId: string | undefined): CallJoinState | null {
  if (!roomId) return null;
  const raw = sessionStorage.getItem(`call_join:${roomId}`);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as CallJoinState;
  } catch {
    return null;
  }
}

export default function CallRoomPage() {
  const { roomId } = useParams();
  const navigate = useNavigate();

  const joinState = useMemo(() => readJoinState(Array.isArray(roomId) ? roomId[0] : roomId), [roomId]);

  const roomIdStr = Array.isArray(roomId) ? roomId[0] : roomId;

  const [localDisplayName, setLocalDisplayName] = useState(joinState?.display_name ?? "");
  const [subtitleLang, setSubtitleLang] = useState(joinState?.subtitle_lang ?? "English");
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);

  const participantId = joinState?.participant_id ?? null;
  const token = joinState?.token ?? null;
  const roomCode = joinState?.room_code ?? null;

  const setRoom = useCallStore((s) => s.setRoom);
  const setLocalParticipantId = useCallStore((s) => s.setLocalParticipantId);
  const addParticipant = useCallStore((s) => s.addParticipant);
  const participantsMap = useCallStore((s) => s.participants);
  const setParticipantStream = useCallStore((s) => s.setParticipantStream);
  const setParticipantMuted = useCallStore((s) => s.setParticipantMuted);
  const setParticipantCamera = useCallStore((s) => s.setParticipantCamera);
  const subtitlesEnabled = useCallStore((s) => s.subtitlesEnabled);
  const toggleSubtitles = useCallStore((s) => s.toggleSubtitles);
  const endCall = useCallStore((s) => s.endCall);
  const signedIn = Boolean(useAuthStore((s) => s.token));
  const localStreamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    if (!joinState || !roomIdStr) return;
    setRoom(joinState.room_id, joinState.room_code);
    setLocalParticipantId(joinState.participant_id);
    setLocalDisplayName(joinState.display_name);
    setSubtitleLang(joinState.subtitle_lang || "English");
  }, [joinState, roomIdStr, setRoom, setLocalParticipantId]);

  useEffect(() => {
    if (!roomIdStr) return;
    if (!joinState?.participant_id) return;
    const key = `call_local_added:${joinState.participant_id}`;
    if (sessionStorage.getItem(key)) return;

    if (localStream) {
      addParticipant({
        id: joinState.participant_id,
        displayName: localDisplayName || joinState.display_name,
        stream: localStream,
        isMuted: false,
        isCameraOff: false,
        subtitles: [],
      });
      sessionStorage.setItem(key, "1");
    }
  }, [addParticipant, joinState, localDisplayName, localStream, roomIdStr]);

  useEffect(() => {
    if (!roomIdStr) return;
    let cancelled = false;
    navigator.mediaDevices
      .getUserMedia({ video: true, audio: true })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        localStreamRef.current = stream;
        setLocalStream(stream);
      })
      .catch(() => {
        // Permissions handled later in a richer UI.
      });
    return () => {
      cancelled = true;
      localStreamRef.current?.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
    };
  }, [roomIdStr]);

  const webrtcOnSignalRef = useRef<((fromId: string, signal: RTCSessionDescriptionInit | RTCIceCandidateInit) => void) | null>(
    null
  );

  const { sendAudioChunk, sendSignal, sendLangChange, sendMuteChange, disconnect, connectionStatus } = useSubtitleSocket({
    roomId: joinState?.room_id ?? "",
    token: token ?? "",
    participantId: participantId ?? "",
    displayName: localDisplayName || joinState?.display_name || "Participant",
    subtitleLang,
    onSignal: (fromId, signal) => {
      webrtcOnSignalRef.current?.(fromId, signal);
    }
  });

  const { connectionState, closeAll, onSignal, connectToParticipant } = useWebRTC({
    localParticipantId: participantId ?? "",
    localStream,
    sendSignal: sendSignal as any,
  });

  useEffect(() => {
    webrtcOnSignalRef.current = onSignal;
  }, [onSignal]);

  useEffect(() => {
    return () => {
      closeAll();
    };
  }, [closeAll]);

  const { muted, cameraOff, toggleMute, toggleCamera } = useCallControls(localStream);

  useAudioCapture(localStream, (wav) => sendAudioChunk(wav), !muted);

  const leaveCall = () => {
    disconnect();
    closeAll();
    localStreamRef.current?.getTracks().forEach((track) => track.stop());
    localStreamRef.current = null;
    setLocalStream(null);
    if (roomIdStr) sessionStorage.removeItem(`call_join:${roomIdStr}`);
    if (participantId) sessionStorage.removeItem(`call_local_added:${participantId}`);
    endCall();
    navigate(signedIn ? "/call" : "/");
  };

  const participants = Array.from(participantsMap.values());
  const remoteIds = participants
    .map((person) => person.id)
    .filter((id) => id !== participantId)
    .sort()
    .join(",");

  useEffect(() => {
    if (!participantId || !localStream || !remoteIds) return;
    for (const remoteId of remoteIds.split(",")) {
      if (participantId < remoteId) void connectToParticipant(remoteId);
    }
  }, [connectToParticipant, localStream, participantId, remoteIds]);

  useEffect(() => {
    if (!participantId || !localStream) return;
    setParticipantStream(participantId, localStream);
  }, [localStream, participantId, setParticipantStream]);

  if (!joinState || !roomIdStr || !participantId || !token) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-bg px-4">
        <Card className="w-full max-w-xl">
          <h1 className="text-xl font-semibold text-text">Join a call to start subtitles</h1>
          <p className="mt-2 text-sm text-text-muted">
            This route expects a valid join session. Use the “Call” lobby to create/join a room.
          </p>
          <div className="mt-6 flex gap-3">
            <Link to="/call">
              <Button>Go to Call lobby</Button>
            </Link>
            <Button variant="secondary" onClick={() => navigate("/dashboard")}>
              Back
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-bg text-text">
        <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
        <div className="flex min-w-0 flex-col">
          <div className="text-sm font-medium">Call Room</div>
          <div className="text-xs text-text-muted">
            Room code: {roomCode} · WS: {connectionStatus} · Peer: {connectionState}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3">
          {roomCode ? <InviteLink roomCode={roomCode} compact /> : null}
          <Badge variant="brand" dot>
            Subtitles {subtitlesEnabled ? "On" : "Off"}
          </Badge>
          <Button variant="danger" onClick={leaveCall}>
            Leave call
          </Button>
        </div>
      </div>

      <div className="flex-1 p-4">
        {participants.filter((person) => person.id !== participantId).length === 0 && roomCode ? (
          <Card className="mb-3 max-w-2xl">
            <InviteLink roomCode={roomCode} />
            <p className="mt-2 text-xs text-text-muted">Waiting for the other person to open this link and join.</p>
          </Card>
        ) : null}

        <div className="grid gap-3 md:grid-cols-2">
          {participants.map((p) => (
            <div key={p.id} className="h-[420px]">
              <VideoTile participant={p} isLocal={p.id === participantId} subtitlesEnabled={subtitlesEnabled} />
            </div>
          ))}
        </div>

        {participants.length === 0 && localStream ? (
          <div className="mt-3 h-[420px]">
            <VideoTile
              participant={{
                id: participantId,
                displayName: localDisplayName || "Participant",
                stream: localStream,
                isMuted: muted,
                isCameraOff: cameraOff,
                subtitles: [],
              }}
              isLocal
              subtitlesEnabled={subtitlesEnabled}
            />
          </div>
        ) : null}
      </div>

      <div className="flex flex-col gap-3 border-t border-border bg-surface-muted p-3 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant={muted ? "danger" : "secondary"}
            onClick={() => {
              const next = toggleMute();
              if (next !== undefined) {
                setParticipantMuted(participantId, next);
                sendMuteChange(next);
              }
            }}
          >
            {muted ? "Muted" : "Mute"}
          </Button>
          <Button
            variant={cameraOff ? "danger" : "secondary"}
            onClick={() => {
              const next = toggleCamera();
              if (next !== undefined) {
                setParticipantCamera(participantId, next);
              }
            }}
          >
            {cameraOff ? "Camera Off" : "Camera"}
          </Button>

          <Button
            variant={subtitlesEnabled ? "primary" : "secondary"}
            onClick={() => toggleSubtitles()}
          >
            Subs {subtitlesEnabled ? "On" : "Off"}
          </Button>
        </div>

        <div className="flex items-center gap-3">
          <div className="min-w-[220px]">
            <Label>Subtitle language</Label>
            <Select
              value={subtitleLang}
              onChange={(e) => {
                const next = e.target.value;
                setSubtitleLang(next);
                sendLangChange(next);
              }}
            >
              {languages.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </Select>
          </div>

          <Button variant="danger" onClick={leaveCall}>
            Leave call
          </Button>
        </div>
      </div>
    </div>
  );
}

