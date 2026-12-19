// Describes the Calendar widget: a wide month grid.
import { sizeSetting, WIDE_SIZES, type WidgetDefinition } from "../types";
import Calendar from "./Calendar";

export const calendarWidget: WidgetDefinition = {
  kind: "calendar",
  name: "Calendar",
  description: "This month at a glance, with today in red.",
  sizes: WIDE_SIZES,
  settings: [
    sizeSetting,
    {
      key: "weekStart",
      label: "Week starts on",
      type: "choice",
      options: [
        { value: "monday", label: "Monday" },
        { value: "sunday", label: "Sunday" },
      ],
      default: "monday",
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
    { key: "accentColor", label: "Today colour", type: "color", default: "#ff1a1a" },
    { key: "textColor", label: "Text colour", type: "color", default: "#f2f2f2" },
  ],
  component: Calendar,
};
