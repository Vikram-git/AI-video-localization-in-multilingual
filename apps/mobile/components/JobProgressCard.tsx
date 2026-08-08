import { View } from "react-native";
import { ProgressBar } from "./ui/ProgressBar";
import { ThemedText } from "./ui/ThemedText";

interface Props {
  stage?: string;
  progress: number;
}

export function JobProgressCard({ stage, progress }: Props) {
  return (
    <View
      className="rounded-2xl border border-border bg-surface p-4"
      style={{
        shadowColor: "#0f172a",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.04,
        shadowRadius: 3,
        elevation: 1
      }}
    >
      <View className="mb-2 flex-row items-center justify-between">
        <ThemedText variant="muted" className="text-xs uppercase tracking-wide">
          {stage ?? "Queued"}
        </ThemedText>
        <ThemedText weight="semibold">{progress}%</ThemedText>
      </View>
      <ProgressBar value={progress} />
    </View>
  );
}
