import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ScrollView, View } from "react-native";
import { joinCallRoom, previewCallRoom } from "../../api/call";
import { LanguageSelector } from "../../components/LanguageSelector";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { TextInputField } from "../../components/ui/TextInputField";
import { ThemedText } from "../../components/ui/ThemedText";
import { parseInviteCode } from "../../lib/callInvite";
import { useAuthStore } from "../../stores/authStore";
import { useCallStore } from "../../stores/callStore";

export default function JoinByLinkScreen() {
  const router = useRouter();
  const { code: rawCode } = useLocalSearchParams<{ code: string }>();
  const user = useAuthStore((s) => s.user);
  const setJoin = useCallStore((s) => s.setJoin);
  const resetCall = useCallStore((s) => s.reset);
  const code = parseInviteCode(String(rawCode ?? ""));

  const [displayName, setDisplayName] = useState(user?.name || user?.email || "");
  const [subtitleLang, setSubtitleLang] = useState("English");
  const [status, setStatus] = useState<"loading" | "ready" | "missing" | "ended">("loading");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!code) {
      setStatus("missing");
      return;
    }
    let cancelled = false;
    void previewCallRoom(code)
      .then((preview) => {
        if (!cancelled) setStatus(preview.status === "ended" ? "ended" : "ready");
      })
      .catch(() => {
        if (!cancelled) setStatus("missing");
      });
    return () => {
      cancelled = true;
    };
  }, [code]);

  async function join() {
    if (!code || !displayName.trim()) return;
    setError(null);
    setLoading(true);
    try {
      const joined = await joinCallRoom(code, displayName.trim(), subtitleLang);
      resetCall();
      setJoin({
        room_id: joined.room_id,
        room_code: joined.room_code,
        participant_id: joined.participant_id,
        token: joined.token,
        display_name: displayName.trim(),
        subtitle_lang: subtitleLang
      });
      router.replace(`/call/${joined.room_id}` as any);
    } catch (err: any) {
      setError(err?.message ?? "Could not join this call.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <ScrollView className="flex-1 bg-bg" contentContainerStyle={{ padding: 16, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
      <Card>
        {status === "loading" ? <ThemedText variant="muted">Opening invite…</ThemedText> : null}

        {status === "missing" ? (
          <View className="gap-3">
            <ThemedText variant="heading" weight="bold">Invite not found</ThemedText>
            <ThemedText variant="muted">This link is invalid or expired. Ask the host to start a new call.</ThemedText>
            <Button label="Back" variant="secondary" onPress={() => router.back()} />
          </View>
        ) : null}

        {status === "ended" ? (
          <View className="gap-3">
            <ThemedText variant="heading" weight="bold">This call has ended</ThemedText>
            <ThemedText variant="muted">Ask the host to create a new room. Every call gets a new join link.</ThemedText>
            <Button label="Back" variant="secondary" onPress={() => router.back()} />
          </View>
        ) : null}

        {status === "ready" ? (
          <View className="gap-4">
            <ThemedText variant="heading" weight="bold">Join this call</ThemedText>
            <ThemedText variant="muted">
              Room {code}. Enter your name and you will be put in the call.
            </ThemedText>
            <TextInputField label="Your name" value={displayName} onChangeText={setDisplayName} autoCapitalize="words" />
            <View>
              <ThemedText variant="label" weight="medium" className="mb-1.5">
                Subtitle language
              </ThemedText>
              <LanguageSelector value={subtitleLang} onChange={setSubtitleLang} />
            </View>
            {error ? <ThemedText className="text-sm text-danger-600">{error}</ThemedText> : null}
            <Button
              label="Join call"
              onPress={() => void join()}
              loading={loading}
              disabled={!displayName.trim() || loading}
              fullWidth
              size="lg"
            />
          </View>
        ) : null}
      </Card>
    </ScrollView>
  );
}
