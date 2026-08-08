import { Switch as RNSwitch, View } from "react-native";
import { ThemedText } from "./ThemedText";
import { usePalette } from "../../hooks/useApplyTheme";

interface Props {
  value: boolean;
  onValueChange: (next: boolean) => void;
  label?: string;
  description?: string;
  disabled?: boolean;
}

export function Switch({ value, onValueChange, label, description, disabled }: Props) {
  const palette = usePalette();
  return (
    <View className="flex-row items-center justify-between gap-3 py-1">
      {(label || description) && (
        <View className="flex-1 pr-2">
          {label ? (
            <ThemedText weight="medium" variant="label">
              {label}
            </ThemedText>
          ) : null}
          {description ? (
            <ThemedText variant="muted" className="mt-0.5 text-xs">
              {description}
            </ThemedText>
          ) : null}
        </View>
      )}
      <RNSwitch
        value={value}
        onValueChange={onValueChange}
        disabled={disabled}
        thumbColor={value ? "#ffffff" : palette.surface}
        trackColor={{ false: palette.border, true: palette.brand }}
        ios_backgroundColor={palette.border}
      />
    </View>
  );
}
