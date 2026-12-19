// Shared building blocks that every widget uses.
import type { ComponentType } from "react";

/** One setting a widget offers in its Customize panel. */
export type SettingField =
  | {
      key: string;
      label: string;
      type: "choice";
      options: { value: string; label: string }[];
      default: string;
    }
  | { key: string; label: string; type: "color"; default: string };

/** The settings a widget receives, for example { background: "glass", backgroundColor: "#000000" }. */
export type WidgetSettings = Record<string, string>;

export type WidgetProps = { settings: WidgetSettings };

export type WidgetDefinition = {
  kind: string;
  name: string;
  description: string;
  // Sizes you can pick in the Customize panel (a "size" setting). The first one is used for new widgets
  // if the widget has no "size" setting.
  sizes: Record<string, { width: number; height: number }>;
  settings: SettingField[]; // the Customize panel is built from this list
  component: ComponentType<WidgetProps>;
};

/** Fills in any setting the user hasn't changed with its default value. */
export function withDefaults(fields: SettingField[], saved: WidgetSettings = {}): WidgetSettings {
  const result: WidgetSettings = {};
  for (const field of fields) result[field.key] = saved[field.key] ?? field.default;
  return result;
}
