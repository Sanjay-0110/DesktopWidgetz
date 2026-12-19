// Describes the App shortcut widget: the "E1 · Slim" tall dock.
import type { WidgetDefinition, WidgetSettings } from "../types";
import { parseApps } from "./appList";
import AppDock from "./AppDock";

// Dock widths for each Size. The icon is about 65% of the width, so the edge around the
// icons stays even (12 / 14 / 16 px).
const WIDTHS: Record<string, number> = { small: 68, medium: 80, large: 92 };

/** The dock's size: fixed width, and 70 px more height for every app (at the Large size). */
function sizeFor(settings: WidgetSettings) {
  const width = WIDTHS[settings.size] ?? WIDTHS.medium;
  const scale = width / 92; // everything was designed at the Large size
  const count = Math.max(1, parseApps(settings.apps).length);
  return { width, height: Math.round(scale * (90 + 70 * count)) };
}

export const appsWidget: WidgetDefinition = {
  kind: "apps",
  name: "App shortcut",
  description: "A slim dock of your favourite apps. Click one to open it.",
  sizes: {
    small: { width: 68, height: 160 },
    medium: { width: 80, height: 188 },
    large: { width: 92, height: 216 },
  },
  sizeFor,
  settings: [
    { key: "apps", label: "Apps", type: "apps", default: "[]" },
    {
      key: "size",
      label: "Size",
      type: "choice",
      options: [
        { value: "small", label: "Small" },
        { value: "medium", label: "Medium" },
        { value: "large", label: "Large" },
      ],
      default: "medium",
    },
    {
      key: "background",
      label: "Background",
      type: "choice",
      options: [
        { value: "solid", label: "Solid colour" },
        { value: "glass", label: "Glass" },
      ],
      default: "solid",
    },
    { key: "backgroundColor", label: "Background colour", type: "color", default: "#000000" },
    { key: "accentColor", label: "Accent colour", type: "color", default: "#ff1a1a" },
    { key: "textColor", label: "Text colour", type: "color", default: "#f2f2f2" },
  ],
  component: AppDock,
};
