import { useEffect } from "react";
import { create } from "zustand";
import { useColorScheme as useNativewindColorScheme } from "nativewind";
import { palettes, type ColorScheme, type Palette } from "../theme/colors";

type Theme = "light" | "dark";

interface ThemeState {
  theme: Theme;
  setTheme: (theme: Theme) => void;
}

export const useThemeStore = create<ThemeState>((set) => ({
  theme: "light",
  setTheme: (theme) => set({ theme })
}));

export function useApplyTheme() {
  const { setColorScheme } = useNativewindColorScheme();
  const theme = useThemeStore((s) => s.theme);

  useEffect(() => {
    setColorScheme(theme);
  }, [setColorScheme, theme]);
}

export function useEffectiveScheme(): ColorScheme {
  return useThemeStore((s) => s.theme);
}

export function usePalette(): Palette {
  const scheme = useEffectiveScheme();
  return palettes[scheme];
}
