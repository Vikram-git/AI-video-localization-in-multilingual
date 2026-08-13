import { Feather } from "@expo/vector-icons";
import { Link, useRouter } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { TextInputField } from "../../components/ui/TextInputField";
import { ThemedText } from "../../components/ui/ThemedText";
import { DEMO_CREDENTIALS } from "../../constants/demo";
import { useAuthStore } from "../../stores/authStore";

export default function LoginScreen() {
  const router = useRouter();
  const login = useAuthStore((s) => s.login);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canSubmit = email.trim().length > 0 && password.length > 0 && !submitting;

  async function signIn(nextEmail: string, nextPassword: string) {
    setSubmitting(true);
    setError(null);
    try {
      await login(nextEmail.trim(), nextPassword);
      router.replace("/(tabs)");
    } catch (err: any) {
      setError(err?.message ?? "Login failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubmit() {
    if (!canSubmit) return;
    await signIn(email, password);
  }

  async function fillDemoAndSignIn() {
    setEmail(DEMO_CREDENTIALS.email);
    setPassword(DEMO_CREDENTIALS.password);
    await signIn(DEMO_CREDENTIALS.email, DEMO_CREDENTIALS.password);
  }

  return (
    <SafeAreaView className="flex-1 bg-bg" edges={["top", "bottom"]}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} className="flex-1">
        <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: "center", padding: 20 }} keyboardShouldPersistTaps="handled">
          <View className="mb-6 rounded-3xl border border-brand-100 bg-brand-50 px-4 py-5">
            <View className="mb-2 flex-row items-center gap-2">
              <View className="h-10 w-10 items-center justify-center rounded-2xl bg-brand-600">
                <ThemedText className="text-white" weight="bold">V</ThemedText>
              </View>
              <ThemedText className="text-lg" weight="bold">Voice Versa</ThemedText>
            </View>
            <ThemedText variant="title" weight="bold">Welcome back</ThemedText>
            <ThemedText variant="muted" className="mt-1">Sign in and continue creating amazing localized videos.</ThemedText>
          </View>

          <Card>
            <View className="gap-4">
              <TextInputField label="Email" value={email} onChangeText={setEmail} placeholder="you@example.com" autoCapitalize="none" autoCorrect={false} keyboardType="email-address" />
              <TextInputField label="Password" value={password} onChangeText={setPassword} placeholder="Enter your password" secureTextEntry autoCapitalize="none" />

              {error ? (
                <View className="rounded-2xl border border-danger-500/30 bg-danger-50 px-3 py-2">
                  <ThemedText className="text-danger-600 text-sm">{error}</ThemedText>
                </View>
              ) : null}

              <Button label="Sign in" onPress={handleSubmit} loading={submitting} disabled={!canSubmit} fullWidth rightIcon={<Feather name="arrow-right" size={16} color="#fff" />} />
              <Button label="Auto-fill demo" onPress={fillDemoAndSignIn} disabled={submitting} fullWidth variant="secondary" />
            </View>
          </Card>

          <ThemedText variant="muted" className="mt-3 text-center text-xs">
            Demo: {DEMO_CREDENTIALS.email} / {DEMO_CREDENTIALS.password}
          </ThemedText>

          <View className="mt-5 flex-row justify-center">
            <ThemedText variant="muted">Don't have an account? </ThemedText>
            <Link href="/auth/register" replace>
              <ThemedText weight="semibold" className="text-brand-600">Create one</ThemedText>
            </Link>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
