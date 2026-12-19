// Describes the Clock widget: its name, its starting size and the settings in its Customize panel.
import { sizeSetting, STANDARD_SIZES, type WidgetDefinition } from "../types";
import Clock from "./Clock";

export const clockWidget: WidgetDefinition = {
  kind: "clock",
  name: "Clock",
  description: "A bold tile clock, right on your desktop.",
  sizes: STANDARD_SIZES,
  settings: [
    sizeSetting,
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
