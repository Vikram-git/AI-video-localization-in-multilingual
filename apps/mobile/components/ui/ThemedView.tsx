import { View, type ViewProps } from "react-native";
import { usePalette } from "../../hooks/useApplyTheme";

interface Props extends ViewProps {
  variant?: "bg" | "surface" | "muted";
  className?: string;
}

const VARIANT: Record<NonNullable<Props["variant"]>, string> = {
  bg: "bg-bg",
  surface: "bg-surface",
  muted: "bg-surface-muted"
};

export function ThemedView({ variant = "bg", className = "", style, ...rest }: Props) {
  const palette = usePalette();
  const bgMap: Record<NonNullable<Props["variant"]>, string> = {
    bg: palette.bg,
    surface: palette.surface,
    muted: palette.surfaceMuted
  };
  return <View className={`${VARIANT[variant]} ${className}`.trim()} style={[{ backgroundColor: bgMap[variant] }, style]} {...rest} />;
}
