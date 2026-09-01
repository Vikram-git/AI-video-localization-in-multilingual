import { NativeModules } from "react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import { getPublicConfig } from "../api/call";
import { useCallStore } from "../stores/callStore";

type IceServer = { urls: string | string[]; username?: string; credential?: string };

export function isWebRTCAvailable() {
  return Boolean(NativeModules.WebRTCModule);
}

function loadWebRTC(): any | null {
  if (!isWebRTCAvailable()) return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require("react-native-webrtc");
  } catch {
    return null;
  }
}

interface Params {
  localParticipantId: string;
  sendSignal: (payload: { target_id: string; signal: Record<string, unknown> }) => void;
}

export function useMobileWebRTC({ localParticipantId, sendSignal }: Params) {
  const webrtcRef = useRef<any>(loadWebRTC());
  const peersRef = useRef<Map<string, any>>(new Map());
  const localStreamRef = useRef<any>(null);
  const [localStreamURL, setLocalStreamURL] = useState<string | null>(null);
  const [cameraOff, setCameraOff] = useState(false);
  const [muted, setMuted] = useState(false);
  const [connectionState, setConnectionState] = useState<"connecting" | "connected" | "disconnected">("connecting");
  const setPeerStream = useCallStore((s) => s.setPeerStream);
  const iceRef = useRef<IceServer[]>([{ urls: "stun:stun.l.google.com:19302" }]);

  useEffect(() => {
    void getPublicConfig()
      .then((config) => {
        if (Array.isArray(config.ice_servers) && config.ice_servers.length) {
          iceRef.current = config.ice_servers;
        }
      })
      .catch(() => undefined);
  }, []);

  const startLocalMedia = useCallback(async () => {
    const webrtc = webrtcRef.current;
    if (!webrtc?.mediaDevices) return null;
    const stream = await webrtc.mediaDevices.getUserMedia({
      audio: true,
      video: { facingMode: "user", width: 720, height: 1280 }
    });
    localStreamRef.current = stream;
    setLocalStreamURL(typeof stream.toURL === "function" ? stream.toURL() : null);
    return stream;
  }, []);

  const stopLocalMedia = useCallback(() => {
    localStreamRef.current?.getTracks?.().forEach((track: { stop: () => void }) => track.stop());
    localStreamRef.current = null;
    setLocalStreamURL(null);
  }, []);

  const ensurePeer = useCallback(
    async (targetId: string, initiator: boolean) => {
      const webrtc = webrtcRef.current;
      if (!webrtc || targetId === localParticipantId) return null;
      const existing = peersRef.current.get(targetId);
      if (existing) return existing;

      const pc = new webrtc.RTCPeerConnection({ iceServers: iceRef.current });
      peersRef.current.set(targetId, pc);
      localStreamRef.current?.getTracks?.().forEach((track: unknown) => {
        pc.addTrack(track, localStreamRef.current);
      });

      pc.onicecandidate = (event: { candidate?: { toJSON?: () => Record<string, unknown> } | Record<string, unknown> }) => {
        const candidate = event.candidate;
        if (!candidate) return;
        const payload = typeof (candidate as { toJSON?: () => Record<string, unknown> }).toJSON === "function"
          ? (candidate as { toJSON: () => Record<string, unknown> }).toJSON()
          : (candidate as Record<string, unknown>);
        sendSignal({ target_id: targetId, signal: payload });
      };

      pc.ontrack = (event: { streams?: Array<{ toURL?: () => string }>; stream?: { toURL?: () => string } }) => {
        const remote = event.streams?.[0] ?? event.stream;
        const url = remote && typeof remote.toURL === "function" ? remote.toURL() : null;
        if (url) setPeerStream(targetId, url);
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === "connected") setConnectionState("connected");
        else if (pc.connectionState === "failed" || pc.connectionState === "disconnected") {
          setConnectionState("disconnected");
        }
      };

      if (initiator) {
        const offer = await pc.createOffer({});
        await pc.setLocalDescription(offer);
        sendSignal({
          target_id: targetId,
          signal: { type: offer.type, sdp: offer.sdp }
        });
      }

      return pc;
    },
    [localParticipantId, sendSignal, setPeerStream]
  );

  const onSignal = useCallback(
    async (fromId: string, signal: Record<string, unknown>) => {
      const webrtc = webrtcRef.current;
      if (!webrtc) return;
      const peer = await ensurePeer(fromId, false);
      if (!peer) return;
      if (typeof signal.type === "string") {
        await peer.setRemoteDescription(new webrtc.RTCSessionDescription(signal));
        if (signal.type === "offer") {
          const answer = await peer.createAnswer();
          await peer.setLocalDescription(answer);
          sendSignal({ target_id: fromId, signal: { type: answer.type, sdp: answer.sdp } });
        }
        return;
      }
      try {
        await peer.addIceCandidate(new webrtc.RTCIceCandidate(signal));
      } catch {
        // candidate race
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

  const toggleMute = useCallback(() => {
    const next = !muted;
    localStreamRef.current?.getAudioTracks?.().forEach((track: { enabled: boolean }) => {
      track.enabled = !next;
    });
    setMuted(next);
    return next;
  }, [muted]);

  const toggleCamera = useCallback(() => {
    const next = !cameraOff;
    localStreamRef.current?.getVideoTracks?.().forEach((track: { enabled: boolean }) => {
      track.enabled = !next;
    });
    setCameraOff(next);
    return next;
  }, [cameraOff]);

  const closeAll = useCallback(() => {
    for (const peer of peersRef.current.values()) {
      try {
        peer.close();
      } catch {
        // ignore
      }
    }
    peersRef.current.clear();
    stopLocalMedia();
    setConnectionState("disconnected");
  }, [stopLocalMedia]);

  return {
    available: Boolean(webrtcRef.current),
    localStreamURL,
    cameraOff,
    muted,
    connectionState,
    startLocalMedia,
    stopLocalMedia,
    onSignal,
    connectToParticipant,
    toggleMute,
    toggleCamera,
    closeAll
  };
}

export function RemoteRTCView({ streamURL, style }: { streamURL: string; style?: object }) {
  const webrtc = loadWebRTC();
  if (!webrtc?.RTCView) return null;
  const RTCView = webrtc.RTCView;
  return <RTCView streamURL={streamURL} objectFit="cover" style={style} />;
}
