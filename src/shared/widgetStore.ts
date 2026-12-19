// Remembers which widgets are on your desktop, where they sit and how they're customised.
// It is saved in the app's local storage, which every Widgetzz window shares,
// so the widgets come back the same way next time you open the app.
import { emit, listen } from "@tauri-apps/api/event";
import type { WidgetSettings } from "../widgets/types";

export type PlacedWidget = {
  id: string; // unique per widget, so you can have two clocks
  kind: string; // which widget it is, for example "clock"
  x: number;
  y: number;
  width: number;
  height: number;
  settings?: WidgetSettings; // only the settings the user changed
};

const STORAGE_KEY = "widgetzz.placed";
const CHANGED_EVENT = "widgetzz://placed-changed";

export function loadPlaced(): PlacedWidget[] {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
  } catch {
    return [];
  }
}

function savePlaced(list: PlacedWidget[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  emit(CHANGED_EVENT); // tell every other Widgetzz window to re-read
}

export function addPlaced(widget: PlacedWidget) {
  savePlaced([...loadPlaced(), widget]);
}

export function updatePlaced(id: string, changes: Partial<PlacedWidget>) {
  savePlaced(loadPlaced().map((w) => (w.id === id ? { ...w, ...changes } : w)));
}

export function updateSettings(id: string, changes: WidgetSettings) {
  savePlaced(
    loadPlaced().map((w) => (w.id === id ? { ...w, settings: { ...w.settings, ...changes } } : w)),
  );
}

export function removePlaced(id: string) {
  savePlaced(loadPlaced().filter((w) => w.id !== id));
}

/** Calls `callback` whenever any Widgetzz window changes the saved widgets. */
export function onPlacedChange(callback: () => void): () => void {
  const stop = listen(CHANGED_EVENT, callback);
  return () => {
    stop.then((unlisten) => unlisten());
  };
}
