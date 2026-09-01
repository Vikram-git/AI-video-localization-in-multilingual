import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { API_BASE_URL } from "../api/client";
import { useCallStore } from "../stores/callStore";

type SocketState = "connecting" | "open" | "closed" | "error";

interface Params {
  roomId: string;
  token: string;
  participantId: string;
  displayName: string;
  subtitleLang: string;
  onSignal?: (fromId: string, signal: Record<string, unknown>) => void;
  onCallEnded?: () => void;
}

export function useCallSocket(params: Params) {
  const { roomId, token, participantId, displayName, subtitleLang, onSignal, onCallEnded } = params;
  const wsRef = useRef<WebSocket | null>(null);
  const closedIntentional = useRef(false);
  const pingRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<SocketState>("connecting");
  const onSignalRef = useRef(onSignal);
  const onCallEndedRef = useRef(onCallEnded);
  onSignalRef.current = onSignal;
  onCallEndedRef.current = onCallEnded;
  const addPeer = useCallStore((s) => s.addPeer);
  const removePeer = useCallStore((s) => s.removePeer);
  const addSubtitle = useCallStore((s) => s.addSubtitle);
  const setPeerMuted = useCallStore((s) => s.setPeerMuted);

  const wsUrl = useMemo(() => {
    const base = API_BASE_URL.replace(/^http/, "ws").replace(/\/api\/v1\/?$/, "");
    return `${base}/api/v1/call/ws/${roomId}?token=${encodeURIComponent(token)}&participant_id=${encodeURIComponent(participantId)}`;
  }, [roomId, token, participantId]);

  const sendJson = useCallback((payload: Record<string, unknown>) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
    }
  }, []);

  const sendJoin = useCallback(() => {
    sendJson({
      type: "join",
      participant_id: participantId,
      display_name: displayName,
      subtitle_lang: subtitleLang
    });
  }, [displayName, participantId, sendJson, subtitleLang]);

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
    (payload: { target_id: string; signal: Record<string, unknown> }) => {
      sendJson({ type: "signal", ...payload });
    },
    [sendJson]
  );

  const disconnect = useCallback(() => {
    closedIntentional.current = true;
    if (pingRef.current) {
      clearInterval(pingRef.current);
      pingRef.current = null;
    }
    wsRef.current?.close();
    wsRef.current = null;
    setConnectionStatus("closed");
  }, []);

  useEffect(() => {
    closedIntentional.current = false;
    if (!roomId || !token || !participantId) {
      setConnectionStatus("closed");
      return;
    }

    let cancelled = false;
    const connect = () => {
      if (cancelled) return;
      setConnectionStatus("connecting");
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        setConnectionStatus("open");
        sendJoin();
        if (pingRef.current) clearInterval(pingRef.current);
        pingRef.current = setInterval(() => sendJson({ type: "ping" }), 25000);
      };

      ws.onmessage = (event) => {
        if (typeof event.data !== "string") return;
        try {
          const data = JSON.parse(event.data) as Record<string, unknown>;
          switch (data.type) {
            case "subtitle":
              addSubtitle({
                id: `${data.speaker_id}-${data.timestamp_ms ?? Date.now()}`,
                speakerId: String(data.speaker_id ?? ""),
                displayName: String(data.display_name ?? "Speaker"),
                originalText: String(data.original_text ?? ""),
                translatedText: String(data.translated_text ?? data.original_text ?? "")
              });
              break;
            case "participant_joined":
              if (String(data.participant_id) !== participantId) {
                addPeer({
                  id: String(data.participant_id),
                  displayName: String(data.display_name ?? "Participant"),
                  streamURL: null,
                  isMuted: false
                });
              }
              break;
            case "participant_left":
              removePeer(String(data.participant_id));
              break;
            case "mute":
              setPeerMuted(String(data.participant_id), Boolean(data.muted));
              break;
            case "signal":
              onSignalRef.current?.(String(data.from_id), (data.signal ?? {}) as Record<string, unknown>);
              break;
            case "call_ended":
              onCallEndedRef.current?.();
              break;
            default:
              break;
          }
        } catch {
          // ignore malformed payloads
        }
      };

      ws.onerror = () => setConnectionStatus("error");
      ws.onclose = () => {
        setConnectionStatus("closed");
        if (pingRef.current) {
          clearInterval(pingRef.current);
          pingRef.current = null;
        }
        if (!closedIntentional.current && !cancelled) {
          setTimeout(connect, 2000);
        }
      };
    };

    connect();
    return () => {
      cancelled = true;
      closedIntentional.current = true;
      if (pingRef.current) clearInterval(pingRef.current);
      wsRef.current?.close();
    };
  }, [addPeer, addSubtitle, participantId, removePeer, sendJoin, sendJson, setPeerMuted, wsUrl, roomId, token]);

  return { connectionStatus, sendJoin, sendLangChange, sendMuteChange, sendSignal, disconnect };
}
