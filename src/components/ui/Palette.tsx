"use client";
import { useEffect, useState } from "react";

export const palettes = [
  ["midnight", "Midnight Aurora", "#52e5c5", "#49a7ff"],
  ["forest", "Emerald Forest", "#36ef9c", "#ff9945"],
  ["violet", "Cosmic Violet", "#a78bfa", "#f472b6"],
  ["daylight", "Daylight Studio", "#087f70", "#e7a54b"],
] as const;
export type Palette = (typeof palettes)[number][0];

export function applyPalette(key: Palette) {
  if (key === "daylight") return;
  document.documentElement.dataset.palette = key;
  try {
    localStorage.setItem("routineos-palette", key);
  } catch {}
}
function current() {
  if (document.documentElement.dataset.theme === "light") return "daylight";
  const p = document.documentElement.dataset.palette;
  return p === "forest" || p === "violet" ? p : "midnight";
}
export function PalettePicker({
  onPick,
  saving,
}: {
  onPick?: (p: Palette) => void;
  saving?: boolean;
}) {
  const [active, setActive] = useState<Palette | "system">("system");
  useEffect(() => {
    const sync = () =>
      setActive(
        !onPick && document.documentElement.dataset.guest === "system"
          ? "system"
          : current(),
      );
    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme", "data-palette", "data-guest"],
    });
    const timer = setTimeout(sync, 0);
    return () => {
      clearTimeout(timer);
      observer.disconnect();
    };
  }, [onPick]);
  if (!onPick)
    return (
      <select
        aria-label="Public appearance"
        className="au-select"
        value={active}
        onChange={(e) => {
          const key = e.target.value as Palette | "system";
          if (key !== "system") applyPalette(key);
          const mode =
            key === "system" ? "system" : key === "daylight" ? "light" : "dark";
          try {
            localStorage.setItem("routineos-guest", mode);
          } catch {}
          document.documentElement.dataset.guest = mode;
          document.documentElement.dataset.theme =
            mode === "system"
              ? matchMedia("(prefers-color-scheme: light)").matches
                ? "light"
                : "dark"
              : mode;
        }}
      >
        <option value="system">System appearance</option>
        {palettes.map(([key, label]) => (
          <option value={key} key={key}>
            {label}
          </option>
        ))}
      </select>
    );
  return (
    <div className="au-palettes" role="group" aria-label="Aurora themes">
      {palettes.map(([key, label, start, end]) => (
        <button
          key={key}
          type="button"
          disabled={saving}
          aria-pressed={active === key}
          onClick={() => onPick(key)}
        >
          <i
            style={{
              background: "linear-gradient(120deg," + start + "," + end + ")",
            }}
          />
          {label}
        </button>
      ))}
    </div>
  );
}
