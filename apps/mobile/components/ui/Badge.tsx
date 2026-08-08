import { View } from "react-native";
import { usePalette } from "../../hooks/useApplyTheme";
import { ThemedText } from "./ThemedText";

type Variant = "neutral" | "brand" | "success" | "warning" | "danger" | "info";

interface Props {
  label: string;
  variant?: Variant;
  dot?: boolean;
  className?: string;
}

const STYLES: Record<Variant, { bg: string; text: string; dot: string }> = {
  neutral: {
    bg: "bg-surface-muted",
    text: "text-text-muted",
    dot: "bg-text-muted"
  },
  brand: {
    bg: "bg-brand-50",
    text: "text-brand-700",
    dot: "bg-brand-500"
  },
  success: {
    bg: "bg-success-50",
    text: "text-success-700",
    dot: "bg-success-500"
  },
  warning: {
    bg: "bg-warning-50",
    text: "text-warning-600",
    dot: "bg-warning-500"
  },
  danger: {
    bg: "bg-danger-50",
    text: "text-danger-600",
    dot: "bg-danger-500"
  },
  info: {
    bg: "bg-brand-50",
    text: "text-brand-700",
    dot: "bg-brand-400"
  }
};

export function Badge({ label, variant = "neutral", dot = false, className = "" }: Props) {
  const palette = usePalette();
  const v = STYLES[variant];
  const style =
    variant === "neutral"
      ? { backgroundColor: palette.surfaceMuted }
      : variant === "brand" || variant === "info"
        ? { backgroundColor: palette.brandSoft }
        : variant === "success"
          ? { backgroundColor: "rgba(16,185,129,0.14)" }
          : variant === "warning"
            ? { backgroundColor: "rgba(245,158,11,0.14)" }
            : { backgroundColor: "rgba(239,68,68,0.14)" };
  return (
    <View
      className={`flex-row items-center gap-1.5 self-start rounded-full px-2.5 py-1 ${v.bg} ${className}`.trim()}
      style={style}
    >
      {dot ? <View className={`h-1.5 w-1.5 rounded-full ${v.dot}`} /> : null}
      <ThemedText weight="medium" className={`text-[11px] ${v.text}`}>
        {label}
      </ThemedText>
    </View>
  );
}
