import { Feather } from "@expo/vector-icons";
import { CameraView, useCameraPermissions, useMicrophonePermissions } from "expo-camera";
import * as Clipboard from "expo-clipboard";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, Share, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button } from "../../components/ui/Button";
import { ThemedText } from "../../components/ui/ThemedText";
import { useCallSocket } from "../../hooks/useCallSocket";
import { usePalette } from "../../hooks/useApplyTheme";
import { RemoteRTCView, useMobileWebRTC } from "../../hooks/useMobileWebRTC";
import { mobileInviteLinks, shareMessage } from "../../lib/callInvite";
import { useCallStore } from "../../stores/callStore";

export default function CallRoomScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const palette = usePalette();
  const { roomId } = useLocalSearchParams<{ roomId: string }>();
  const join = useCallStore((s) => s.join);
  const peersMap = useCallStore((s) => s.peers);
  const subtitles = useCallStore((s) => s.subtitles);
  const resetCall = useCallStore((s) => s.reset);
  const [cameraPermission, requestCamera] = useCameraPermissions();
  const [micPermission, requestMic] = useMicrophonePermissions();
  const [copied, setCopied] = useState(false);
  const [fallbackMuted, setFallbackMuted] = useState(false);
  const [fallbackCameraOff, setFallbackCameraOff] = useState(false);
  const signalHandler = useRef<((fromId: string, signal: Record<string, unknown>) => void) | null>(null);

  const leave = useCallback(() => {
    resetCall();
    if (router.canGoBack()) router.back();
    else router.replace("/(tabs)/call");
  }, [resetCall, router]);

  const { connectionStatus, sendMuteChange, sendSignal, disconnect } = useCallSocket({
    roomId: join?.room_id ?? "",
    token: join?.token ?? "",
    participantId: join?.participant_id ?? "",
    displayName: join?.display_name ?? "Participant",
    subtitleLang: join?.subtitle_lang ?? "English",
    onSignal: (fromId, signal) => signalHandler.current?.(fromId, signal),
    onCallEnded: leave
  });

  const webrtc = useMobileWebRTC({
    localParticipantId: join?.participant_id ?? "",
    sendSignal
  });

  useEffect(() => {
    signalHandler.current = webrtc.onSignal;
  }, [webrtc.onSignal]);

  useEffect(() => {
    if (!join || join.room_id !== roomId) return;
    let cancelled = false;
    void (async () => {
      if (!cameraPermission?.granted) await requestCamera();
      if (!micPermission?.granted) await requestMic();
      if (cancelled) return;
      if (webrtc.available) {
        await webrtc.startLocalMedia().catch(() => undefined);
      }
    })();
    return () => {
      cancelled = true;
    };
    // start once when the room is ready
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [join?.room_id, roomId, webrtc.available]);

  const remoteIds = Array.from(peersMap.keys())
    .filter((id) => id !== join?.participant_id)
    .sort()
    .join(",");

  useEffect(() => {
    if (!join?.participant_id || !remoteIds || !webrtc.available) return;
    for (const remoteId of remoteIds.split(",")) {
      if (join.participant_id < remoteId) void webrtc.connectToParticipant(remoteId);
    }
  }, [join?.participant_id, remoteIds, webrtc.available, webrtc.connectToParticipant]);

  const remotes = Array.from(peersMap.values()).filter((peer) => peer.id !== join?.participant_id);
  const latestSubtitle = subtitles[subtitles.length - 1];
  const roomCode = join?.room_code;
  const invite = roomCode ? mobileInviteLinks(roomCode) : null;
  const muted = webrtc.available ? webrtc.muted : fallbackMuted;
  const cameraOff = webrtc.available ? webrtc.cameraOff : fallbackCameraOff;

  async function copyInvite() {
    if (!invite) return;
    await Clipboard.setStringAsync(invite.webLink !== invite.appLink ? invite.webLink : invite.appLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function shareInvite() {
    if (!roomCode) return;
    await Share.share({ message: shareMessage(roomCode) });
  }

  function toggleMute() {
    const next = webrtc.available ? webrtc.toggleMute() : !fallbackMuted;
    if (!webrtc.available) setFallbackMuted(next);
    sendMuteChange(next);
  }

  function toggleCamera() {
    if (webrtc.available) webrtc.toggleCamera();
    else setFallbackCameraOff((value) => !value);
  }

  function handleLeave() {
    disconnect();
    webrtc.closeAll();
    leave();
  }

  if (!join || join.room_id !== roomId) {
    return (
      <View className="flex-1 items-center justify-center bg-bg px-6">
        <ThemedText variant="heading" weight="bold">
          Join a call first
        </ThemedText>
        <ThemedText variant="muted" className="mt-2 text-center">
          Start a new call from the Call tab, or open an invite link.
        </ThemedText>
        <View className="mt-6 w-full">
          <Button label="Go to Call" onPress={() => router.replace("/(tabs)/call")} />
        </View>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-black">
      <View className="flex-1">
        {remotes[0]?.streamURL ? (
          <RemoteRTCView streamURL={remotes[0].streamURL} style={{ flex: 1 }} />
        ) : webrtc.localStreamURL && !cameraOff ? (
          <RemoteRTCView streamURL={webrtc.localStreamURL} style={{ flex: 1 }} />
        ) : !cameraOff && cameraPermission?.granted ? (
          <View style={{ flex: 1 }}>
            <CameraView facing="front" style={{ flex: 1 }} />
          </View>
        ) : (
          <View className="flex-1 items-center justify-center bg-zinc-900">
            <Feather name="video-off" size={40} color="#94a3b8" />
            <ThemedText variant="muted" className="mt-3">
              Camera off
            </ThemedText>
          </View>
        )}

        {webrtc.localStreamURL && remotes[0]?.streamURL && !cameraOff ? (
          <View className="absolute bottom-36 right-4 h-40 w-28 overflow-hidden rounded-2xl border border-white/30">
            <RemoteRTCView streamURL={webrtc.localStreamURL} style={{ flex: 1 }} />
          </View>
        ) : null}

        <View className="absolute left-4 right-4" style={{ top: insets.top + 8 }}>
          <View className="rounded-2xl bg-black/55 px-3 py-2">
            <ThemedText weight="semibold" style={{ color: "#fff" }}>
              Room {roomCode}
            </ThemedText>
            <ThemedText style={{ color: "rgba(255,255,255,0.7)", fontSize: 12 }}>
              {connectionStatus === "open" ? "Connected" : "Connecting…"}
              {remotes.length ? ` · ${remotes.length} other` : " · waiting for someone to join"}
            </ThemedText>
            {invite ? (
              <ThemedText numberOfLines={2} style={{ color: "rgba(255,255,255,0.85)", fontSize: 12, marginTop: 4 }}>
                {invite.webLink !== invite.appLink ? invite.webLink : invite.appLink}
              </ThemedText>
            ) : null}
          </View>
        </View>

        {latestSubtitle ? (
          <View className="absolute bottom-32 left-4 right-4 rounded-2xl bg-black/70 px-3 py-2">
            <ThemedText style={{ color: "rgba(255,255,255,0.7)", fontSize: 12 }}>{latestSubtitle.displayName}</ThemedText>
            <ThemedText weight="medium" style={{ color: "#fff" }}>
              {latestSubtitle.translatedText || latestSubtitle.originalText}
            </ThemedText>
          </View>
        ) : null}
      </View>

      <View
        className="flex-row items-center justify-around border-t border-white/10 bg-zinc-950 px-3 pb-4 pt-3"
        style={{ paddingBottom: Math.max(insets.bottom, 16) }}
      >
        <RoundControl
          icon={muted ? "mic-off" : "mic"}
          label={muted ? "Unmute" : "Mute"}
          active={muted}
          onPress={toggleMute}
        />
        <RoundControl
          icon={cameraOff ? "video-off" : "video"}
          label="Camera"
          active={cameraOff}
          onPress={toggleCamera}
        />
        <RoundControl icon={copied ? "check" : "copy"} label={copied ? "Copied" : "Copy"} onPress={() => void copyInvite()} />
        <RoundControl icon="share-2" label="Share" onPress={() => void shareInvite()} />
        <Pressable
          onPress={handleLeave}
          className="h-14 w-14 items-center justify-center rounded-full bg-red-600"
          accessibilityLabel="Leave call"
        >
          <Feather name="phone-off" size={20} color="#fff" />
        </Pressable>
      </View>
    </View>
  );
}

function RoundControl({
  icon,
  label,
  onPress,
  active = false
}: {
  icon: keyof typeof Feather.glyphMap;
  label: string;
  onPress: () => void;
  active?: boolean;
}) {
  const palette = usePalette();
  return (
    <Pressable onPress={onPress} className="items-center gap-1" accessibilityLabel={label}>
      <View
        className="h-12 w-12 items-center justify-center rounded-full"
        style={{ backgroundColor: active ? palette.danger : "rgba(255,255,255,0.12)" }}
      >
        <Feather name={icon} size={18} color="#fff" />
      </View>
      <ThemedText style={{ color: "rgba(255,255,255,0.7)", fontSize: 10 }}>{label}</ThemedText>
    </Pressable>
  );
}
