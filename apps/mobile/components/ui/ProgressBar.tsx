import { View } from "react-native";
import { usePalette } from "../../hooks/useApplyTheme";

interface Props {
  value: number;
  variant?: "brand" | "success";
  size?: "sm" | "md";
}

export function ProgressBar({ value, variant = "brand", size = "md" }: Props) {
  const palette = usePalette();
  const pct = Math.max(0, Math.min(100, Math.round(value)));
  const heightCls = size === "sm" ? "h-1.5" : "h-2";
  const fill = variant === "success" ? "bg-success-500" : "bg-brand-600";
  return (
    <View className={`w-full overflow-hidden rounded-full bg-surface-muted ${heightCls}`} style={{ backgroundColor: palette.surfaceMuted }}>
      <View
        className={`h-full rounded-full ${fill}`}
        style={{ width: `${pct}%`, backgroundColor: variant === "success" ? palette.success : palette.brand }}
      />
    </View>
  );
}
