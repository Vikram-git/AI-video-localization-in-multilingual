import { Feather } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { usePalette } from "../../hooks/useApplyTheme";

export default function TabLayout() {
  const palette = usePalette();

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: palette.surface },
        headerTintColor: palette.text,
        headerTitleStyle: { fontFamily: "Inter_700Bold", fontSize: 20 },
        headerShadowVisible: true,
        headerTitleAlign: "left",
        tabBarStyle: {
          backgroundColor: palette.surface,
          borderTopColor: palette.border,
          borderTopWidth: 1,
          paddingTop: 8,
          paddingBottom: 8,
          height: 72
        },
        tabBarActiveTintColor: palette.brand,
        tabBarInactiveTintColor: palette.textMuted,
        tabBarLabelStyle: { fontFamily: "Inter_600SemiBold", fontSize: 11 }
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Upload",
          tabBarIcon: ({ color, size }) => <Feather name="upload-cloud" color={color} size={size} />
        }}
      />
      <Tabs.Screen
        name="jobs"
        options={{
          title: "Jobs",
          tabBarIcon: ({ color, size }) => <Feather name="list" color={color} size={size} />
        }}
      />
      <Tabs.Screen
        name="call"
        options={{
          title: "Call",
          tabBarIcon: ({ color, size }) => <Feather name="phone" color={color} size={size} />
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: "Settings",
          tabBarIcon: ({ color, size }) => <Feather name="settings" color={color} size={size} />
        }}
      />
    </Tabs>
  );
}
