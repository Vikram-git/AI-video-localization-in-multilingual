import { View } from "react-native";
import { ThemedText } from "./ThemedText";

interface Props {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}

export function EmptyState({ icon, title, description, action }: Props) {
  return (
    <View className="items-center rounded-3xl border border-dashed border-border bg-surface-muted px-6 py-12">
      {icon ? <View className="mb-3">{icon}</View> : null}
      <ThemedText variant="heading" weight="semibold" className="text-center">
        {title}
      </ThemedText>
      {description ? (
        <ThemedText variant="muted" className="mt-1.5 text-center">
          {description}
        </ThemedText>
      ) : null}
      {action ? <View className="mt-4">{action}</View> : null}
    </View>
  );
}
