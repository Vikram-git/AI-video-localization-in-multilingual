import { languages } from "@linguavid/shared";
import { Picker } from "@react-native-picker/picker";
import { Platform, View } from "react-native";
import { usePalette } from "../hooks/useApplyTheme";

interface Props {
  value: string;
  onChange: (value: string) => void;
}

export function LanguageSelector({ value, onChange }: Props) {
  const palette = usePalette();

  return (
    <View
      className="overflow-hidden rounded-2xl border border-border bg-surface"
      style={Platform.OS === "android" ? { paddingHorizontal: 4 } : undefined}
    >
      <Picker
        selectedValue={value}
        onValueChange={(v) => onChange(v as string)}
        style={{
          color: palette.text,
          backgroundColor: palette.surface
        }}
        dropdownIconColor={palette.textMuted}
        itemStyle={{ color: palette.text, fontFamily: "Inter_500Medium" }}
      >
        {languages.map((lang) => (
          <Picker.Item key={lang} label={lang} value={lang} color={palette.text} />
        ))}
      </Picker>
    </View>
  );
}
