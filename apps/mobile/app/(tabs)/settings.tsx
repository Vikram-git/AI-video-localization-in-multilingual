import { Feather } from "@expo/vector-icons";
import Constants from "expo-constants";
import { useRouter } from "expo-router";
import { ScrollView, View } from "react-native";
import { API_BASE_URL } from "../../api/client";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { CardHeader } from "../../components/ui/CardHeader";
import { SegmentedControl } from "../../components/ui/SegmentedControl";
import { ThemedText } from "../../components/ui/ThemedText";
import { usePalette, useThemeStore } from "../../hooks/useApplyTheme";
import { useAuthStore } from "../../stores/authStore";

export default function SettingsTab() {
  const router = useRouter();
  const palette = usePalette();
  const theme = useThemeStore((s) => s.theme);
  const setTheme = useThemeStore((s) => s.setTheme);
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);

  function handleLogout() {
    logout();
    router.replace("/auth/login");
  }

  const appVersion = Constants.expoConfig?.version ?? "1.0.0";

  return (
    <ScrollView className="flex-1 bg-bg" contentContainerStyle={{ padding: 16, paddingBottom: 64 }}>
      <View className="mb-5 rounded-3xl border border-brand-100 bg-brand-50 px-4 py-5">
        <ThemedText variant="title" weight="bold">Workspace settings</ThemedText>
        <ThemedText variant="muted" className="mt-1">Account details, app info, and your active environment.</ThemedText>
      </View>

      <View className="gap-4">
        <Card>
          <CardHeader title="Account" description={user?.email ?? "Not signed in"} action={<Feather name="user" size={16} color={palette.brand} />} />
          {user ? (
            <View className="gap-3">
              <Row label="Email" value={user.email} />
              {user.name ? <Row label="Name" value={user.name} /> : null}
              <Button label="Sign out" variant="secondary" onPress={handleLogout} leftIcon={<Feather name="log-out" size={16} color={palette.text} />} />
            </View>
          ) : (
            <Button label="Sign in" onPress={() => router.push("/auth/login")} />
          )}
        </Card>

        <Card>
          <CardHeader title="Appearance" description="Choose your app theme." action={<Feather name="moon" size={16} color={palette.brand} />} />
          <SegmentedControl
            value={theme}
            onChange={setTheme}
            options={[
              { value: "light", label: "Light" },
              { value: "dark", label: "Dark" }
            ]}
          />
        </Card>

        <Card>
          <CardHeader title="About" action={<Feather name="info" size={16} color={palette.brand} />} />
          <View className="gap-3">
            <Row label="App" value="Voice Versa Mobile" />
            <Row label="Tagline" value="Where every voice finds a new language." />
            <Row label="Version" value={appVersion} />
            <Row label="API endpoint" value={API_BASE_URL} mono />
            <View className="flex-row items-center gap-2 pt-1">
              <Badge label="AI Localization" variant="brand" dot />
              <Badge label="Expo Native" variant="info" />
            </View>
          </View>
        </Card>
      </View>
    </ScrollView>
  );
}

function Row({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <View>
      <ThemedText variant="muted" className="text-xs uppercase tracking-wide">{label}</ThemedText>
      <ThemedText className={`mt-0.5 ${mono ? "text-xs" : ""}`} numberOfLines={1}>{value}</ThemedText>
    </View>
  );
}
