import { ThemedText } from "./ThemedText";

interface Props {
  children: React.ReactNode;
  className?: string;
}

export function Label({ children, className = "" }: Props) {
  return (
    <ThemedText
      weight="medium"
      className={`text-xs uppercase tracking-wide text-text-muted ${className}`.trim()}
    >
      {children}
    </ThemedText>
  );
}
