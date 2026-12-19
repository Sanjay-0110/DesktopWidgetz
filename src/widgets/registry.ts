// The list of every widget Widgetzz knows about.
// To add a new widget: make a folder next to `clock`, then add it to this list.
import type { WidgetDefinition } from "./types";
import { clockWidget } from "./clock/definition";

export const widgetRegistry: Record<string, WidgetDefinition> = {
  clock: clockWidget,
};
