import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { resolveApiBaseUrl } from "../api/endpoints";
import { useCallStore } from "../stores/callStore";
import type { SubtitleEvent } from "../types";

type SocketState = "connecting" | "open" | "closed" | "error";

interface SignalPayload {
  target_id: string;
  signal: RTCSessionDescriptionInit | RTCIceCandidateInit;
}

interface Params {
  roomId: string;
  token: string;
  participantId: string;
  displayName: string;
  subtitleLang: string;
  onSignal?: (fromId: string, signal: RTCSessionDescriptionInit | RTCIceCandidateInit) => void;
}

export function useSubtitleSocket(params: Params) {
  const { roomId, token, participantId, displayName, subtitleLang, onSignal } = params;
  const navigate = useNavigate();
  const wsRef = useRef<WebSocket | null>(null);
  const retriesRef = useRef(0);
  const pingRef = useRef<number | null>(null);
  const closedIntentional = useRef(false);
  const [connectionStatus, setConnectionStatus] = useState<SocketState>("connecting");
  const addSubtitle = useCallStore((s) => s.addSubtitle);
  const addParticipant = useCallStore((s) => s.addParticipant);
  const removeParticipant = useCallStore((s) => s.removeParticipant);
  const setParticipantMuted = useCallStore((s) => s.setParticipantMuted);

  const wsUrl = useMemo(() => {
    const api = resolveApiBaseUrl();
    const base = api.replace(/^http/, "ws").replace(/\/api\/v1\/?$/, "");
    return `${base}/api/v1/call/ws/${roomId}?token=${encodeURIComponent(token)}&participant_id=${encodeURIComponent(participantId)}`;
  }, [roomId, token, participantId]);

  const sendJson = useCallback((payload: Record<string, unknown>) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) wsRef.current.send(JSON.stringify(payload));
  }, []);

  const sendJoin = useCallback(() => {
    sendJson({ type: "join", participant_id: participantId, display_name: displayName, subtitle_lang: subtitleLang });
  }, [sendJson, participantId, displayName, subtitleLang]);

  const sendAudioChunk = useCallback((wav: ArrayBuffer) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) wsRef.current.send(wav);
  }, []);

  const sendLangChange = useCallback(
    (lang: string) => {
      sendJson({ type: "lang_change", subtitle_lang: lang });
    },
    [sendJson]
  );

  const sendMuteChange = useCallback(
    (muted: boolean) => {
      sendJson({ type: "mute", muted });
    },
    [sendJson]
  );

  const sendSignal = useCallback(
    (payload: SignalPayload) => {
      sendJson({ type: "signal", ...payload });
    },
    [sendJson]
  );

  const disconnect = useCallback(() => {
    closedIntentional.current = true;
    if (pingRef.current) {
      window.clearInterval(pingRef.current);
      pingRef.current = null;
    }
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    setConnectionStatus("closed");
  }, []);

  useEffect(() => {
    closedIntentional.current = false;
    let cancelled = false;

    const connect = () => {
      if (cancelled) return;
      // Don't open a websocket until the join session is valid.
      if (!roomId || !token || !participantId) {
        setConnectionStatus("closed");
        return;
      }
      setConnectionStatus("connecting");
      const ws = new WebSocket(wsUrl);
      ws.binaryType = "arraybuffer";
      wsRef.current = ws;

      ws.onopen = () => {
        retriesRef.current = 0;
        setConnectionStatus("open");
        sendJoin();
        if (pingRef.current) window.clearInterval(pingRef.current);
        pingRef.current = window.setInterval(() => sendJson({ type: "ping" }), 25000);
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(String(event.data));
          switch (data.type) {
            case "subtitle":
              addSubtitle(data as SubtitleEvent);
              break;
            case "participant_joined":
              if (data.participant_id !== participantId) {
                addParticipant({
                  id: data.participant_id,
                  displayName: data.display_name ?? "Participant",
                  stream: null,
                  isMuted: false,
                  isCameraOff: false,
                  subtitles: [],
                });
              }
              break;
            case "participant_left":
              removeParticipant(data.participant_id);
              break;
            case "call_ended":
              navigate(`/call/${roomId}?ended=1`);
              break;
            case "signal":
              onSignal?.(data.from_id, data.signal);
              break;
            case "mute":
              setParticipantMuted(data.participant_id, !!data.muted);
              break;
            default:
              break;
          }
        } catch {
          // Ignore malformed payloads.
        }
      };

      ws.onerror = () => setConnectionStatus("error");
      ws.onclose = () => {
        setConnectionStatus("closed");
        if (pingRef.current) {
          window.clearInterval(pingRef.current);
          pingRef.current = null;
        }
        if (closedIntentional.current) return;
        if (retriesRef.current >= 5) return;
        const delay = Math.pow(2, retriesRef.current) * 1000;
        retriesRef.current += 1;
        window.setTimeout(connect, delay);
      };
    };

    connect();
    return () => {
      cancelled = true;
      closedIntentional.current = true;
      if (pingRef.current) window.clearInterval(pingRef.current);
      wsRef.current?.close();
    };
  }, [addParticipant, addSubtitle, navigate, onSignal, participantId, removeParticipant, roomId, sendJoin, sendJson, setParticipantMuted, wsUrl]);

  return { sendAudioChunk, sendJoin, sendLangChange, sendMuteChange, sendSignal, disconnect, connectionStatus };
}
