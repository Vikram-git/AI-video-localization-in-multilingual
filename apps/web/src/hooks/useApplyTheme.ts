import { useEffect } from "react";
import { useUiStore } from "../stores/uiStore";

export function useApplyTheme() {
  const theme = useUiStore((s) => s.theme);
  const syncTheme = useUiStore((s) => s.syncTheme);

  useEffect(() => {
    syncTheme();
  }, [theme, syncTheme]);
}
