import { View, type ViewProps } from "react-native";
import { usePalette } from "../../hooks/useApplyTheme";

interface Props extends ViewProps {
  padded?: boolean;
  className?: string;
}

export function Card({ padded = true, className = "", style, ...rest }: Props) {
  const palette = usePalette();
  return (
    <View
      className={`rounded-3xl border border-border bg-surface ${padded ? "p-4" : ""} ${className}`.trim()}
      style={[
        {
          backgroundColor: palette.surface,
          borderColor: palette.border,
          shadowColor: palette.brand,
          shadowOffset: { width: 0, height: 6 },
          shadowOpacity: 0.08,
          shadowRadius: 18,
          elevation: 4
        },
        style
      ]}
      {...rest}
    />
  );
}
