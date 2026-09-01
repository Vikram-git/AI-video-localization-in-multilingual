import "../global.css";

import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts
} from "@expo-google-fonts/inter";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Text, TextInput, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { useApplyTheme, useEffectiveScheme, usePalette } from "../hooks/useApplyTheme";

function applyDefaultFont() {
  const TextAny = Text as unknown as { defaultProps?: { style?: unknown } };
  TextAny.defaultProps = TextAny.defaultProps || {};
  TextAny.defaultProps.style = [{ fontFamily: "Inter_400Regular" }, TextAny.defaultProps.style];

  const TextInputAny = TextInput as unknown as { defaultProps?: { style?: unknown } };
  TextInputAny.defaultProps = TextInputAny.defaultProps || {};
  TextInputAny.defaultProps.style = [{ fontFamily: "Inter_400Regular" }, TextInputAny.defaultProps.style];
}

export default function RootLayout() {
  useApplyTheme();
  const scheme = useEffectiveScheme();
  const palette = usePalette();

  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold
  });

  if (fontsLoaded) {
    applyDefaultFont();
  }

  if (!fontsLoaded) {
    return <View style={{ flex: 1, backgroundColor: palette.bg }} />;
  }

  return (
    <SafeAreaProvider>
      <StatusBar style={scheme === "dark" ? "light" : "dark"} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: palette.surface },
          headerTintColor: palette.text,
          headerTitleStyle: { fontFamily: "Inter_600SemiBold" },
          headerShadowVisible: true,
          headerLargeTitleShadowVisible: false,
          headerTitleAlign: "left",
          contentStyle: { backgroundColor: palette.bg }
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="auth/login" options={{ title: "Sign in", headerShown: false }} />
        <Stack.Screen name="auth/register" options={{ title: "Create account", headerShown: false }} />
        <Stack.Screen name="job/[id]" options={{ title: "Job" }} />
        <Stack.Screen name="join/[code]" options={{ title: "Join call" }} />
        <Stack.Screen name="call/[roomId]" options={{ headerShown: false, animation: "fade" }} />
      </Stack>
    </SafeAreaProvider>
  );
}
