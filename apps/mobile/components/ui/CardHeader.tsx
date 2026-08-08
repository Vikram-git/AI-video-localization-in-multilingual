import { View } from "react-native";
import { ThemedText } from "./ThemedText";

interface Props {
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}

export function CardHeader({ title, description, action, className = "" }: Props) {
  return (
    <View className={`mb-3 flex-row items-start justify-between gap-3 ${className}`.trim()}>
      <View className="flex-1">
        <ThemedText variant="heading" weight="bold">
          {title}
        </ThemedText>
        {description ? (
          <ThemedText variant="muted" className="mt-1 leading-5">
            {description}
          </ThemedText>
        ) : null}
      </View>
      {action}
    </View>
  );
}
