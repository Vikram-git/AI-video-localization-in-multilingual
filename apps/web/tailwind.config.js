/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#f0fdfa",
          100: "#ccfbf1",
          200: "#99f6e4",
          300: "#5eead4",
          400: "#2dd4bf",
          500: "#14b8a6",
          600: "#0d9488",
          700: "#0f766e",
          800: "#115e59",
          900: "#134e4a"
        },
        accent: {
          DEFAULT: "#f97316",
          soft: "#ffedd5",
          deep: "#c2410c"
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
        bg: "rgb(var(--bg) / <alpha-value>)",
        surface: "rgb(var(--surface) / <alpha-value>)",
        "surface-muted": "rgb(var(--surface-muted) / <alpha-value>)",
        border: "rgb(var(--border) / <alpha-value>)",
        text: "rgb(var(--text) / <alpha-value>)",
        "text-muted": "rgb(var(--text-muted) / <alpha-value>)",
        primary: "#0d9488"
      },
      fontFamily: {
        display: ["Syne", "Manrope", "system-ui", "sans-serif"],
        sans: ["Manrope", "system-ui", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "sans-serif"]
      },
      boxShadow: {
        card: "0 1px 2px 0 rgba(15, 23, 42, 0.04), 0 1px 3px 0 rgba(15, 23, 42, 0.06)",
        "card-hover":
          "0 10px 30px -12px rgba(13, 148, 136, 0.28), 0 4px 12px rgba(15, 23, 42, 0.06)",
        focus: "0 0 0 3px rgba(20, 184, 166, 0.28)",
        orb: "0 30px 80px rgba(13, 148, 136, 0.35)"
      },
      borderRadius: {
        xl: "0.875rem",
        "2xl": "1rem"
      },
      keyframes: {
        "vv-drift": {
          "0%, 100%": { transform: "translate3d(0,0,0)" },
          "50%": { transform: "translate3d(0,-12px,0)" }
        }
      },
      animation: {
        "vv-drift": "vv-drift 6s ease-in-out infinite"
      }
    }
  },
  plugins: []
};
