"use client";

import { Moon, Sun } from "lucide-react";
import { currentTheme, deviceTheme, setTheme } from "./theme";

export function ThemeSwitch({ labelled = false }: { labelled?: boolean }) {
  function toggle() {
    const device = deviceTheme();
    const preference = currentTheme();
    const shown = preference === "system" ? device : preference;
    const next = shown === "light" ? "dark" : "light";
    setTheme(next === device ? "system" : next);
  }

  const labelClass = labelled ? undefined : "sr-only";
  return (
    <button type="button" className={labelled ? "theme-switch theme-switch-row" : "btn btn-icon btn-quiet theme-switch"} onClick={toggle}>
      <span className="theme-action theme-to-dark" title={labelled ? undefined : "Switch to dark theme"}>
        <Moon aria-hidden="true" />
        <span className={labelClass}>Switch to dark theme</span>
      </span>
      <span className="theme-action theme-to-light" title={labelled ? undefined : "Switch to light theme"}>
        <Sun aria-hidden="true" />
        <span className={labelClass}>Switch to light theme</span>
      </span>
    </button>
  );
}
