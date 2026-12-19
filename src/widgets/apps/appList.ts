// Shared helpers for the list of apps in the App shortcut widget.
import { useEffect, useState } from "react";
import { convertFileSrc, invoke } from "@tauri-apps/api/core";

/** One app in the dock. `path` is an .exe or a Start-menu shortcut (.lnk). */
export type AppEntry = { path: string; name: string };

/** Settings can only hold text, so the list is saved as JSON. This turns it back into a list. */
export function parseApps(json: string | undefined): AppEntry[] {
  try {
    const list = JSON.parse(json || "[]");
    return Array.isArray(list) ? list.filter((a) => a && typeof a.path === "string") : [];
  } catch {
    return []; // broken text: start with an empty list rather than crash
  }
}

/** A friendly name from a path: "C:\...\Visual Studio Code.lnk" → "Visual Studio Code". */
export function nameFromPath(path: string): string {
  const file = path.split(/[\\/]/).pop() ?? path;
  return file.replace(/\.(lnk|exe|url)$/i, "").replace(/ - Shortcut$/i, "");
}

// Icons we've already asked Rust for, so each one is only looked up once per window.
const iconCache = new Map<string, Promise<string | null>>();

/** Gives the picture address of an app's icon, or null while loading / if it has none. */
export function useAppIcon(path: string): string | null {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    if (!iconCache.has(path)) {
      iconCache.set(
        path,
        invoke<string>("app_icon", { path })
          .then((png) => convertFileSrc(png))
          .catch(() => null),
      );
    }
    iconCache.get(path)!.then((url) => !cancelled && setSrc(url));
    return () => {
      cancelled = true;
    };
  }, [path]);
  return src;
}
