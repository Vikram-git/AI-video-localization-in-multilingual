import { Modal, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LocalizedVideoView } from "./LocalizedVideoView";
import { Button } from "./ui/Button";
import { ThemedText } from "./ui/ThemedText";

interface Props {
  visible: boolean;
  sourceUrl?: string;
  onClose: () => void;
}

export function VideoPlayerModal({ visible, sourceUrl, onClose }: Props) {
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen">
      <SafeAreaView className="flex-1 bg-black" edges={["top", "bottom"]}>
        <View className="flex-1 justify-center p-4">
          {visible && sourceUrl ? (
            <View className="overflow-hidden rounded-2xl bg-black" style={{ aspectRatio: 16 / 9 }}>
              <LocalizedVideoView key={sourceUrl} uri={sourceUrl} autoPlay />
            </View>
          ) : (
            <ThemedText className="text-center text-white">No video URL available</ThemedText>
          )}
        </View>
        <View className="border-t border-white/10 bg-black px-4 pb-4 pt-3">
          <Button label="Close" variant="secondary" onPress={onClose} fullWidth />
        </View>
      </SafeAreaView>
    </Modal>
  );
}
