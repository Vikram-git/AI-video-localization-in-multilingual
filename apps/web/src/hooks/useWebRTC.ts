import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getPublicConfig } from "../api/auth";
import { useCallStore } from "../stores/callStore";

interface UseWebRTCParams {
  localParticipantId: string;
  localStream: MediaStream | null;
  sendSignal: (payload: { target_id: string; signal: RTCSessionDescriptionInit | RTCIceCandidateInit }) => void;
}

export function useWebRTC({ localParticipantId, localStream, sendSignal }: UseWebRTCParams) {
  const peersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const [connectionState, setConnectionState] = useState<"connecting" | "connected" | "disconnected">("connecting");
  const setParticipantStream = useCallStore((s) => s.setParticipantStream);

  const [iceServers, setIceServers] = useState<RTCIceServer[]>([
    { urls: import.meta.env.VITE_STUN_SERVER ?? "stun:stun.l.google.com:19302" }
  ]);

  useEffect(() => {
    void getPublicConfig()
      .then((config) => {
        if (Array.isArray(config.ice_servers) && config.ice_servers.length) {
          setIceServers(config.ice_servers as RTCIceServer[]);
        }
      })
      .catch(() => undefined);
  }, []);

  const rtcConfig = useMemo(() => ({ iceServers }), [iceServers]);

  const ensurePeer = useCallback(
    async (targetId: string, initiator: boolean) => {
      if (targetId === localParticipantId) return null;
      const existing = peersRef.current.get(targetId);
      if (existing) return existing;

      const pc = new RTCPeerConnection(rtcConfig);
      peersRef.current.set(targetId, pc);
      localStream?.getTracks().forEach((track) => pc.addTrack(track, localStream));

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          sendSignal({ target_id: targetId, signal: event.candidate.toJSON() });
        }
      };

      pc.ontrack = (event) => {
        const [remoteStream] = event.streams;
        if (remoteStream) setParticipantStream(targetId, remoteStream);
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === "connected") setConnectionState("connected");
        else if (pc.connectionState === "failed" || pc.connectionState === "disconnected") {
          setConnectionState("disconnected");
        }
      };

      if (initiator) {
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        sendSignal({ target_id: targetId, signal: offer });
      }

      return pc;
    },
    [localParticipantId, localStream, rtcConfig, sendSignal, setParticipantStream]
  );

  const onSignal = useCallback(
    async (fromId: string, signal: RTCSessionDescriptionInit | RTCIceCandidateInit) => {
      const peer = await ensurePeer(fromId, false);
      if (!peer) return;

      const hasType = typeof (signal as RTCSessionDescriptionInit).type === "string";
      if (hasType) {
        const desc = signal as RTCSessionDescriptionInit;
        await peer.setRemoteDescription(desc);
        if (desc.type === "offer") {
          const answer = await peer.createAnswer();
          await peer.setLocalDescription(answer);
          sendSignal({ target_id: fromId, signal: answer });
        }
      } else {
        try {
          await peer.addIceCandidate(signal as RTCIceCandidateInit);
        } catch {
          // candidate race; ignore
        }
      }
    },
    [ensurePeer, sendSignal]
  );

  const connectToParticipant = useCallback(
    async (participantId: string) => {
      await ensurePeer(participantId, true);
    },
    [ensurePeer]
  );

  const closeAll = useCallback(() => {
    for (const peer of peersRef.current.values()) peer.close();
    peersRef.current.clear();
    setConnectionState("disconnected");
  }, []);

  return { connectionState, connectToParticipant, onSignal, closeAll };
}
