import { Pressable, View } from "react-native";
import { ThemedText } from "./ThemedText";

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  icon?: React.ReactNode;
}

interface Props<T extends string> {
  value: T;
  options: SegmentOption<T>[];
  onChange: (value: T) => void;
  className?: string;
}

export function SegmentedControl<T extends string>({ value, options, onChange, className = "" }: Props<T>) {
  return (
    <View
      className={`flex-row gap-1 rounded-xl border border-border bg-surface-muted p-1 ${className}`.trim()}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            className={`flex-1 flex-row items-center justify-center gap-1.5 rounded-lg px-3 py-2 ${
              active ? "bg-surface" : ""
            }`}
            style={
              active
                ? {
                    shadowColor: "#0f172a",
                    shadowOffset: { width: 0, height: 1 },
                    shadowOpacity: 0.06,
                    shadowRadius: 2,
                    elevation: 1
                  }
                : undefined
            }
          >
            {option.icon}
            <ThemedText
              weight={active ? "semibold" : "medium"}
              className={`text-sm ${active ? "text-text" : "text-text-muted"}`}
            >
              {option.label}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}
