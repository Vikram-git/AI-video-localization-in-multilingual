import { Feather } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import * as Haptics from "expo-haptics";
import { Pressable, View } from "react-native";
import { usePalette } from "../hooks/useApplyTheme";
import { ThemedText } from "./ui/ThemedText";

interface Props {
  selected?: DocumentPicker.DocumentPickerAsset;
  onPick: (asset: DocumentPicker.DocumentPickerAsset) => void;
}

export function VideoPickerCard({ selected, onPick }: Props) {
  const palette = usePalette();

  const pick = async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const result = await DocumentPicker.getDocumentAsync({ type: "video/*", copyToCacheDirectory: true });
    if (!result.canceled && result.assets[0]) onPick(result.assets[0]);
  };

  if (selected) {
    return (
      <Pressable
        onPress={pick}
        className="rounded-3xl border border-brand-100 bg-white p-4 active:bg-brand-50"
        style={{ shadowColor: "#4f46e5", shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.08, shadowRadius: 14, elevation: 4 }}
      >
        <View className="mb-3 flex-row items-center justify-between">
          <View className="rounded-full bg-brand-50 px-3 py-1">
            <ThemedText className="text-xs text-brand-700" weight="semibold">Selected video</ThemedText>
          </View>
          <Feather name="refresh-cw" size={16} color={palette.brand} />
        </View>
        <View className="flex-row items-center gap-3">
          <View className="h-12 w-12 items-center justify-center rounded-2xl bg-brand-100">
            <Feather name="film" size={20} color={palette.brand} />
          </View>
          <View className="flex-1">
            <ThemedText weight="bold" numberOfLines={1}>{selected.name}</ThemedText>
            <ThemedText variant="muted" className="mt-0.5 text-xs">
              {selected.size ? `${(selected.size / (1024 * 1024)).toFixed(2)} MB` : "Video selected"}
            </ThemedText>
          </View>
        </View>
      </Pressable>
    );
  }

  return (
    <Pressable onPress={pick} className="rounded-3xl border-2 border-dashed border-brand-200 bg-brand-50/50 p-6 active:bg-brand-50">
      <View className="items-center">
        <View className="mb-3 h-14 w-14 items-center justify-center rounded-2xl bg-white" style={{ shadowColor: "#4f46e5", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.08, shadowRadius: 10, elevation: 3 }}>
          <Feather name="upload-cloud" size={24} color={palette.brand} />
        </View>
        <ThemedText weight="bold" variant="heading">Drop your source video</ThemedText>
        <ThemedText variant="muted" className="mt-1 text-center">MP4, MOV, MKV · up to 2 GB</ThemedText>
      </View>
    </Pressable>
  );
}
