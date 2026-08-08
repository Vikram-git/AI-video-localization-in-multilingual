import { Text, type TextProps } from "react-native";
import { usePalette } from "../../hooks/useApplyTheme";

interface Props extends TextProps {
  variant?: "default" | "muted" | "title" | "heading" | "label";
  weight?: "regular" | "medium" | "semibold" | "bold";
  className?: string;
}

const VARIANT: Record<NonNullable<Props["variant"]>, string> = {
  default: "text-text text-base",
  muted: "text-text-muted text-sm",
  title: "text-text text-2xl",
  heading: "text-text text-lg",
  label: "text-text text-sm"
};

const WEIGHT: Record<NonNullable<Props["weight"]>, string> = {
  regular: "font-sans",
  medium: "font-medium",
  semibold: "font-semibold",
  bold: "font-bold"
};

export function ThemedText({
  variant = "default",
  weight = "regular",
  className = "",
  style,
  ...rest
}: Props) {
  const palette = usePalette();
  const colorMap: Record<NonNullable<Props["variant"]>, string> = {
    default: palette.text,
    muted: palette.textMuted,
    title: palette.text,
    heading: palette.text,
    label: palette.text
  };

  return (
    <Text
      className={`${VARIANT[variant]} ${WEIGHT[weight]} ${className}`.trim()}
      style={[{ color: colorMap[variant] }, style]}
      {...rest}
    />
  );
}
