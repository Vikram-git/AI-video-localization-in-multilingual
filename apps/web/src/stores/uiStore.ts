import { create } from "zustand";

export type Theme = "light" | "dark";

const STORAGE_KEY = "voxshift_theme";
const LEGACY_STORAGE_KEY = "linguavid_theme";

function readStoredTheme(): Theme {
  if (typeof window === "undefined") return "light";
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    if (value === "light" || value === "dark") return value;
    const legacyValue = window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (legacyValue === "light" || legacyValue === "dark") return legacyValue;
  } catch {}
  return "light";
}

function isDarkTheme(theme: Theme): boolean {
  if (theme === "dark") return true;
  return false;
}

export function applyTheme(theme: Theme) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const dark = isDarkTheme(theme);
  root.classList.toggle("dark", dark);
}

interface UiState {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  /** Re-apply theme (e.g. when system color scheme changes). */
  syncTheme: () => void;
}

export const useUiStore = create<UiState>((set, get) => ({
  theme: readStoredTheme(),
  setTheme: (theme) => {
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(STORAGE_KEY, theme);
      } catch {}
    }
    applyTheme(theme);
    set({ theme });
  },
  syncTheme: () => {
    applyTheme(get().theme);
  }
}));
