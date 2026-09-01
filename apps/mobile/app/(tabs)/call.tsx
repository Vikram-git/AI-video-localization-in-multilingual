import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Alert, ScrollView, View } from "react-native";
import { createCallRoom, joinCallRoom } from "../../api/call";
import { LanguageSelector } from "../../components/LanguageSelector";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { CardHeader } from "../../components/ui/CardHeader";
import { TextInputField } from "../../components/ui/TextInputField";
import { ThemedText } from "../../components/ui/ThemedText";
import { usePalette } from "../../hooks/useApplyTheme";
import { parseInviteCode } from "../../lib/callInvite";
import { useAuthStore } from "../../stores/authStore";
import { useCallStore } from "../../stores/callStore";

export default function CallTab() {
  const router = useRouter();
  const palette = usePalette();
  const user = useAuthStore((s) => s.user);
  const setJoin = useCallStore((s) => s.setJoin);
  const resetCall = useCallStore((s) => s.reset);

  const [displayName, setDisplayName] = useState(user?.name || user?.email || "Participant");
  const [subtitleLang, setSubtitleLang] = useState("English");
  const [invite, setInvite] = useState("");
  const [busy, setBusy] = useState<"start" | "join" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const code = parseInviteCode(invite);

  async function enterRoom(roomCode: string) {
    const joined = await joinCallRoom(roomCode, displayName.trim(), subtitleLang);
    resetCall();
    setJoin({
      room_id: joined.room_id,
      room_code: joined.room_code,
      participant_id: joined.participant_id,
      token: joined.token,
      display_name: displayName.trim(),
      subtitle_lang: subtitleLang
    });
    router.push(`/call/${joined.room_id}` as any);
  }

  async function startCall() {
    if (!displayName.trim()) {
      Alert.alert("Name required", "Enter a display name before starting a call.");
      return;
    }
    setError(null);
    setBusy("start");
    try {
      const room = await createCallRoom();
      await enterRoom(room.room_code);
    } catch (err: any) {
      setError(err?.message ?? "Could not start a call.");
    } finally {
      setBusy(null);
    }
  }

  async function joinExisting() {
    if (code.length < 6) {
      Alert.alert("Invite needed", "Paste a join link or room code.");
      return;
    }
    setError(null);
    setBusy("join");
    try {
      await enterRoom(code);
    } catch (err: any) {
      setError(err?.message ?? "Could not join. Check the link or code.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <ScrollView className="flex-1 bg-bg" contentContainerStyle={{ padding: 16, paddingBottom: 64 }} keyboardShouldPersistTaps="handled">
      <View className="mb-4 rounded-3xl border border-brand-100 bg-brand-50 px-4 py-5">
        <ThemedText variant="title" weight="bold">Live call</ThemedText>
        <ThemedText variant="muted" className="mt-1">
          Start a room and you join it right away. Share the invite so someone on web or another phone can join you.
        </ThemedText>
      </View>

      <Card>
        <CardHeader title="Your details" description="Shown to the other person, and used for live subtitles." action={<Feather name="user" size={16} color={palette.brand} />} />
        <View className="gap-4">
          <TextInputField
            label="Display name"
            value={displayName}
            onChangeText={setDisplayName}
            autoCapitalize="words"
          />
          <View>
            <ThemedText variant="label" weight="medium" className="mb-1.5">
              Subtitle language
            </ThemedText>
            <LanguageSelector value={subtitleLang} onChange={setSubtitleLang} />
          </View>
        </View>
      </Card>

      <View className="mt-4">
        <Button
          label="Start a new call"
          onPress={() => void startCall()}
          loading={busy === "start"}
          disabled={busy !== null || !displayName.trim()}
          fullWidth
          size="lg"
          rightIcon={<Feather name="phone" size={16} color="#fff" />}
        />
        <ThemedText variant="muted" className="mt-2 text-center">
          Creates a unique room and puts you in it immediately.
        </ThemedText>
      </View>

      <View className="mt-6">
        <Card>
          <CardHeader title="Join with a link" description="Paste an invite or room code from another device." action={<Feather name="link" size={16} color={palette.brand} />} />
          <TextInputField
            label="Invite link or room code"
            value={invite}
            onChangeText={setInvite}
            autoCapitalize="characters"
            autoCorrect={false}
            placeholder="XK92PLQ1 or /join/XK92PLQ1"
          />
          <View className="mt-4">
            <Button
              label="Join call"
              variant="secondary"
              onPress={() => void joinExisting()}
              loading={busy === "join"}
              disabled={busy !== null || code.length < 6}
              fullWidth
            />
          </View>
        </Card>
      </View>

      {error ? (
        <View className="mt-4 rounded-2xl border border-danger-500/30 bg-danger-50 px-3 py-2">
          <ThemedText className="text-sm text-danger-600">{error}</ThemedText>
        </View>
      ) : null}
    </ScrollView>
  );
}
