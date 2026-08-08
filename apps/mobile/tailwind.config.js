/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./components/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#eef2ff",
          100: "#e0e7ff",
          200: "#c7d2fe",
          300: "#a5b4fc",
          400: "#818cf8",
          500: "#6366f1",
          600: "#4f46e5",
          700: "#4338ca",
          800: "#3730a3",
          900: "#312e81"
        },
        success: {
          50: "#ecfdf5",
          500: "#10b981",
          600: "#059669",
          700: "#047857"
        },
        warning: {
          50: "#fffbeb",
          500: "#f59e0b",
          600: "#d97706"
        },
        danger: {
          50: "#fef2f2",
          500: "#ef4444",
          600: "#dc2626"
        },
        bg: {
          DEFAULT: "#fafafc",
          dark: "#0b0e16"
        },
        surface: {
          DEFAULT: "#ffffff",
          dark: "#111621"
        },
        "surface-muted": {
          DEFAULT: "#f6f7f9",
          dark: "#161c29"
        },
        border: {
          DEFAULT: "#e2e6ec",
          dark: "#262f41"
        },
        text: {
          DEFAULT: "#111827",
          dark: "#f0f4fa"
        },
        "text-muted": {
          DEFAULT: "#64748b",
          dark: "#94a3b8"
        }
      },
      fontFamily: {
        sans: ["Inter_400Regular", "System"],
        medium: ["Inter_500Medium", "System"],
        semibold: ["Inter_600SemiBold", "System"],
        bold: ["Inter_700Bold", "System"]
      }
    }
  },
  plugins: []
};
