import { useEffect } from "react";
import { resolveWsBaseUrl } from "../api/endpoints";
import { useAuthStore } from "../stores/authStore";
import { useJobStore } from "../stores/jobStore";

export function useJobProgress(jobId?: string) {
  const token = useAuthStore((s) => s.token);
  const updateProgress = useJobStore((s) => s.updateProgress);

  useEffect(() => {
    if (!jobId || !token) return;
    let ws: WebSocket | null = null;
    let stopped = false;
    let reconnectAttempts = 0;
    let reconnectTimer: number | undefined;
    const wsBase = resolveWsBaseUrl();

    const closeSocket = () => {
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.close();
      }
      ws = null;
    };

    const scheduleReconnect = () => {
      if (stopped) return;
      reconnectAttempts += 1;
      const delayMs = Math.min(1000 * 2 ** Math.min(reconnectAttempts, 4), 15_000);
      reconnectTimer = window.setTimeout(connect, delayMs);
    };

    const connect = () => {
      if (stopped) return;
      ws = new WebSocket(`${wsBase}/${jobId}?token=${token}`);
      ws.onopen = () => {
        reconnectAttempts = 0;
      };
      ws.onmessage = (event) => {
        const payload = JSON.parse(event.data);
        if (payload.type === "progress") {
          updateProgress(jobId, { progress: payload.percent, current_stage: payload.stage });
        }
        if (payload.type === "completed") {
          updateProgress(jobId, {
            status: "completed",
            progress: 100,
            output_url: payload.output_url,
            srt_url: payload.srt_url,
            vtt_url: payload.vtt_url
          });
          stopped = true;
          closeSocket();
        }
        if (payload.type === "error") {
          updateProgress(jobId, { status: "failed", error_message: payload.message });
          stopped = true;
          closeSocket();
        }
      };
      ws.onerror = () => scheduleReconnect();
      ws.onclose = (event) => {
        if (!stopped && event.code !== 1000) {
          scheduleReconnect();
        }
      };
    };

    connect();
    return () => {
      stopped = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      closeSocket();
    };
  }, [jobId, token, updateProgress]);
}
