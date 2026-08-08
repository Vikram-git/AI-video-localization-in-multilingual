import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, View, type PressableProps } from "react-native";
import { usePalette } from "../../hooks/useApplyTheme";
import { ThemedText } from "./ThemedText";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

interface Props extends Omit<PressableProps, "children"> {
  label: string;
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  fullWidth?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  className?: string;
}

const SIZE: Record<Size, { padX: string; padY: string; text: string; icon: number; minH: string }> = {
  sm: { padX: "px-3", padY: "py-2", text: "text-sm", icon: 16, minH: "min-h-[38px]" },
  md: { padX: "px-4", padY: "py-3", text: "text-base", icon: 18, minH: "min-h-[46px]" },
  lg: { padX: "px-5", padY: "py-3.5", text: "text-base", icon: 20, minH: "min-h-[52px]" }
};

const VARIANT_BG: Record<Variant, string> = {
  primary: "bg-brand-600 active:bg-brand-700 border border-brand-700",
  secondary:
    "bg-surface border border-border active:bg-brand-50",
  ghost: "bg-transparent border border-transparent active:bg-brand-50",
  danger: "bg-danger-600 active:bg-danger-700 border border-danger-700"
};

const VARIANT_TEXT: Record<Variant, string> = {
  primary: "text-white",
  secondary: "text-text",
  ghost: "text-text",
  danger: "text-white"
};

export function Button({
  label,
  variant = "primary",
  size = "md",
  loading = false,
  fullWidth = false,
  leftIcon,
  rightIcon,
  disabled,
  className = "",
  ...rest
}: Props) {
  const sz = SIZE[size];
  const isDisabled = disabled || loading;
  const palette = usePalette();

  const variantStyle =
    variant === "primary"
      ? { backgroundColor: palette.brand, borderColor: palette.brand }
      : variant === "secondary"
        ? { backgroundColor: palette.surface, borderColor: palette.border }
        : variant === "danger"
          ? { backgroundColor: palette.danger, borderColor: palette.danger }
          : { backgroundColor: "transparent", borderColor: "transparent" };
  return (
    <Pressable
      accessibilityRole="button"
      disabled={isDisabled}
      className={`flex-row items-center justify-center gap-2 rounded-2xl ${sz.minH} ${sz.padX} ${sz.padY} ${VARIANT_BG[variant]} ${
        fullWidth ? "w-full" : ""
      } ${isDisabled ? "opacity-60" : ""} ${className}`.trim()}
      style={variantStyle}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator size="small" color={variant === "primary" || variant === "danger" ? "#fff" : palette.brand} />
      ) : leftIcon ? (
        <View className="h-5 w-5 items-center justify-center">{leftIcon}</View>
      ) : null}
      <ThemedText
        weight="semibold"
        className={`${VARIANT_TEXT[variant]} ${sz.text}`}
      >
        {label}
      </ThemedText>
      {!loading && rightIcon ? <View className="h-5 w-5 items-center justify-center">{rightIcon}</View> : null}
    </Pressable>
  );
}
