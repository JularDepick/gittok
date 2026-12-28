/**
 * 主题状态 Hook:读取本地偏好,应用解析后的亮/暗主题;跟随系统时监听系统变化。
 */

import { useCallback, useEffect, useState } from "react";
import {
  applyTheme,
  loadThemePreference,
  resolveTheme,
  saveThemePreference,
  subscribeSystemTheme,
  type ResolvedTheme,
  type ThemePreference,
} from "./theme.ts";

export function useTheme() {
  const [preference, setPreferenceState] = useState<ThemePreference>(() => loadThemePreference());
  const [resolved, setResolved] = useState<ResolvedTheme>(() => resolveTheme(loadThemePreference()));

  useEffect(() => {
    const sync = () => setResolved(applyTheme(preference));
    sync();
    if (preference !== "system") return;
    return subscribeSystemTheme(sync);
  }, [preference]);

  const setPreference = useCallback((next: ThemePreference) => {
    saveThemePreference(next);
    setPreferenceState(next);
  }, []);

  return { preference, resolved, setPreference };
}
