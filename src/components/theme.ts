"use client";

import { useSyncExternalStore } from "react";
import { THEME_COOKIE, THEME_COOKIE_MAX_AGE } from "@/lib/theme-cookie";

export type ThemeChoice = "system" | "light" | "dark";
const CHANGE = "staygreen-theme-change";

export function currentTheme(): ThemeChoice {
  const t = document.documentElement.dataset.theme;
  return t === "light" || t === "dark" ? t : "system";
}

export function deviceTheme(): Exclude<ThemeChoice, "system"> {
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function subscribe(notify: () => void) {
  window.addEventListener(CHANGE, notify);
  return () => window.removeEventListener(CHANGE, notify);
}

export function useThemeChoice(): ThemeChoice {
  return useSyncExternalStore(subscribe, currentTheme, () => "system");
}

export function setTheme(t: ThemeChoice) {
  const root = document.documentElement;
  if (t === "system") delete root.dataset.theme;
  else root.dataset.theme = t;
  const secure = location.protocol === "https:" ? "; secure" : "";
  const value = t === "system" ? "" : t;
  const maxAge = t === "system" ? 0 : THEME_COOKIE_MAX_AGE;
  document.cookie = `${THEME_COOKIE}=${value}; path=/; max-age=${maxAge}; samesite=lax${secure}`;
  window.dispatchEvent(new Event(CHANGE));
}
