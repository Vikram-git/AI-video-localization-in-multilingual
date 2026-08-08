import { useState } from "react";
import { TextInput, View, type TextInputProps } from "react-native";
import { Label } from "./Label";
import { ThemedText } from "./ThemedText";
import { usePalette } from "../../hooks/useApplyTheme";

interface Props extends TextInputProps {
  label?: string;
  error?: string;
  helperText?: string;
}

export function TextInputField({ label, error, helperText, style, onFocus, onBlur, ...rest }: Props) {
  const palette = usePalette();
  const [focused, setFocused] = useState(false);

  return (
    <View className="w-full">
      {label ? <Label className="mb-1.5">{label}</Label> : null}
      <View
        className={`rounded-2xl border bg-surface px-3.5 ${
          error
            ? "border-danger-500"
            : focused
              ? "border-brand-500"
              : "border-border"
        }`}
        style={{
          backgroundColor: palette.surface,
          borderColor: error ? palette.danger : focused ? palette.brand : palette.border
        }}
      >
        <TextInput
          placeholderTextColor={palette.textMuted}
          className="text-text"
          style={[
            {
              color: palette.text,
              fontFamily: "Inter_400Regular",
              fontSize: 15,
              paddingVertical: 12
            },
            style
          ]}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          {...rest}
        />
      </View>
      {error ? (
        <ThemedText variant="muted" className="mt-1 text-danger-500">
          {error}
        </ThemedText>
      ) : helperText ? (
        <ThemedText variant="muted" className="mt-1">
          {helperText}
        </ThemedText>
      ) : null}
    </View>
  );
}
