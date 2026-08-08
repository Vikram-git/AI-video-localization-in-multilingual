import { useUiStore } from "../../stores/uiStore";
import { Tabs, type TabItem } from "./Tabs";

const items: TabItem<"light" | "dark">[] = [
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" }
];

export function ThemeToggle({ className = "" }: { className?: string }) {
  const theme = useUiStore((s) => s.theme);
  const setTheme = useUiStore((s) => s.setTheme);
  return <Tabs items={items} value={theme} onChange={setTheme} className={className} />;
}
