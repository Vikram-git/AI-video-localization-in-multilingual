import { Feather } from "@expo/vector-icons";
import { Link } from "expo-router";
import { Pressable, View } from "react-native";
import { Badge } from "../ui/Badge";
import { ProgressBar } from "../ui/ProgressBar";
import { ThemedText } from "../ui/ThemedText";

interface Props {
  job: {
    id: string;
    source_filename: string;
    target_language: string;
    status: string;
    progress: number;
  };
}

const STATUS_VARIANT: Record<string, "neutral" | "brand" | "success" | "warning" | "danger" | "info"> = {
  queued: "neutral",
  normalizing: "info",
  transcribing: "info",
  translating: "info",
  synthesizing: "info",
  composing: "info",
  processing: "info",
  completed: "success",
  failed: "danger"
};

export function JobListCard({ job }: Props) {
  const variant = STATUS_VARIANT[job.status] ?? "neutral";
  return (
    <Link href={`/job/${job.id}` as any} asChild>
      <Pressable
        className="rounded-3xl border border-border bg-white p-4 active:bg-brand-50"
        style={{
          shadowColor: "#4f46e5",
          shadowOffset: { width: 0, height: 5 },
          shadowOpacity: 0.08,
          shadowRadius: 12,
          elevation: 4
        }}
      >
        <View className="mb-3 flex-row items-start justify-between gap-3">
          <View className="flex-1">
            <ThemedText weight="bold" numberOfLines={1}>
              {job.source_filename}
            </ThemedText>
            <ThemedText variant="muted" className="mt-1 text-xs">
              Target: {job.target_language}
            </ThemedText>
          </View>
          <Badge label={job.status} variant={variant} dot />
        </View>
        <ProgressBar value={job.progress} variant={job.status === "completed" ? "success" : "brand"} size="sm" />
        <View className="mt-2 flex-row items-center justify-between">
          <ThemedText variant="muted" className="text-xs">
            {job.progress}% complete
          </ThemedText>
          <Feather name="arrow-up-right" size={16} color="#4f46e5" />
        </View>
      </Pressable>
    </Link>
  );
}
