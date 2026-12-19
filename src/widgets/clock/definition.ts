// Describes the Clock widget: its name, its starting size and the settings in its Customize panel.
import type { WidgetDefinition } from "../types";
import Clock from "./Clock";

export const clockWidget: WidgetDefinition = {
  kind: "clock",
  name: "Clock",
  description: "A bold tile clock, right on your desktop.",
  // Widths and heights are in "logical" pixels, so they look the same on any screen scaling.
  sizes: {
    small: { width: 130, height: 130 },
    medium: { width: 170, height: 170 },
    large: { width: 220, height: 220 },
  },
  settings: [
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
    { key: "accentColor", label: "Pill colour", type: "color", default: "#ff1a1a" },
    { key: "textColor", label: "Time colour", type: "color", default: "#f2f2f2" },
  ],
  component: Clock,
};
