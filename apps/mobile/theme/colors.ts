export type ColorScheme = "light" | "dark";

export interface Palette {
  bg: string;
  surface: string;
  surfaceMuted: string;
  border: string;
  text: string;
  textMuted: string;
  brand: string;
  brandSoft: string;
  success: string;
  warning: string;
  danger: string;
}

export const palettes: Record<ColorScheme, Palette> = {
  light: {
    bg: "#f7f8fc",
    surface: "#ffffff",
    surfaceMuted: "#eef2ff",
    border: "#dbe4ff",
    text: "#0f172a",
    textMuted: "#64748b",
    brand: "#5b4bff",
    brandSoft: "#e9e7ff",
    success: "#059669",
    warning: "#d97706",
    danger: "#dc2626"
  },
  dark: {
    bg: "#0b0e16",
    surface: "#111621",
    surfaceMuted: "#161c29",
    border: "#262f41",
    text: "#f0f4fa",
    textMuted: "#94a3b8",
    brand: "#818cf8",
    brandSoft: "rgba(99,102,241,0.15)",
    success: "#10b981",
    warning: "#f59e0b",
    danger: "#ef4444"
  }
};
