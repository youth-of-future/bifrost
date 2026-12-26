import { useCallback, useEffect, useState } from "react";

export type ThemePreference = "light" | "dark" | "system";

const STORAGE_KEY = "ioe-theme-preference";

/** Dark is the default for a new viewer (AP-07/08 brief section 4). An explicitly saved preference always wins, and the
 * default is never written to storage, so choosing "System" or "Light" later is remembered as an explicit choice. The same
 * rule runs before first paint in public/theme-init.js. */
export const DEFAULT_THEME: ThemePreference = "dark";

function systemPrefersDark(): boolean {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: dark)").matches;
}

function applyTheme(pref: ThemePreference) {
  const root = document.documentElement;
  const resolved = pref === "system" ? (systemPrefersDark() ? "dark" : "light") : pref;
  root.setAttribute("data-theme", resolved);
  // Keep the mobile browser chrome in step with an explicit in-app theme choice (Skills R09 #10): the
  // per-scheme <meta name="theme-color"> tags only follow the OS setting.
  // matches the header, which sits on --ap-bg (AP-09.1)
  const headerColour = resolved === "dark" ? "#0a1120" : "#f4f6f5";
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute("content", headerColour));
}

export function useTheme(): { preference: ThemePreference; setPreference: (p: ThemePreference) => void } {
  const [preference, setPreferenceState] = useState<ThemePreference>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === "light" || saved === "dark" || saved === "system") return saved;
    } catch {
      /* private window or blocked storage - fall through to the default */
    }
    return DEFAULT_THEME;
  });

  useEffect(() => {
    applyTheme(preference);
    if (preference !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => applyTheme("system");
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [preference]);

  const setPreference = useCallback((p: ThemePreference) => {
    setPreferenceState(p);
    try {
      localStorage.setItem(STORAGE_KEY, p);
    } catch {
      /* per-viewer convenience only - ignore storage failures */
    }
  }, []);

  return { preference, setPreference };
}
