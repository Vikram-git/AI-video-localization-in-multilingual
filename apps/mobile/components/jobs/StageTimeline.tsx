import { View } from "react-native";
import { ThemedText } from "../ui/ThemedText";

const STAGES = [
  { id: "queued", label: "Queued" },
  { id: "normalizing", label: "Normalizing" },
  { id: "transcribing", label: "Transcribing" },
  { id: "translating", label: "Translating" },
  { id: "synthesizing", label: "Synthesizing" },
  { id: "composing", label: "Composing" },
  { id: "completed", label: "Completed" }
];

interface Props {
  status: string;
  stage?: string | null;
}

export function StageTimeline({ status, stage }: Props) {
  const isFailed = status === "failed";
  const isCompleted = status === "completed";

  const activeKey = isCompleted ? "completed" : (stage ?? "queued").toLowerCase();
  const activeIdx = Math.max(
    0,
    STAGES.findIndex((s) => s.id === activeKey)
  );

  return (
    <View>
      {STAGES.map((s, idx) => {
        const completed = isCompleted ? true : idx < activeIdx;
        const active = !isFailed && !isCompleted && idx === activeIdx;
        const dotColor = completed
          ? "bg-success-500"
          : active
            ? "bg-brand-600"
            : "bg-surface-muted";
        const ring = active ? "ring-2 ring-brand-200" : "";
        return (
          <View key={s.id} className="flex-row gap-3">
            <View className="items-center">
              <View
                className={`h-3 w-3 items-center justify-center rounded-full border ${
                  completed
                    ? "border-success-500"
                    : active
                      ? "border-brand-600"
                      : "border-border"
                } ${dotColor} ${ring}`}
              />
              {idx < STAGES.length - 1 ? (
                <View
                  className={`my-0.5 w-px flex-1 ${
                    completed ? "bg-success-500/40" : "bg-border"
                  }`}
                  style={{ minHeight: 18 }}
                />
              ) : null}
            </View>
            <View className={`pb-3 ${idx === STAGES.length - 1 ? "pb-0" : ""}`}>
              <ThemedText
                weight={active ? "semibold" : "medium"}
                className={`text-sm ${
                  completed
                    ? "text-text"
                    : active
                      ? "text-brand-600"
                      : "text-text-muted"
                }`}
              >
                {s.label}
              </ThemedText>
            </View>
          </View>
        );
      })}
    </View>
  );
}
