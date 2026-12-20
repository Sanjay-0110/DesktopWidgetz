// Shared building blocks that every widget uses.
import type { ComponentType } from "react";

/** One setting a widget offers in its Customize panel. */
export type SettingField = (
  | {
      key: string;
      label: string;
      type: "choice";
      options: { value: string; label: string }[];
      default: string;
    }
  | { key: string; label: string; type: "color"; default: string }
  | { key: string; label: string; type: "text"; default: string; placeholder?: string }
  // A folder on your PC, picked with Windows' own "choose folder" window. Empty = use the placeholder.
  | { key: string; label: string; type: "folder"; default: string; placeholder?: string }
  // A list of apps on your PC, saved as JSON text: [{ "path": "...", "name": "..." }].
  | { key: string; label: string; type: "apps"; default: string }
  // A list of folders on your PC, saved as JSON text: ["C:\\...", ...].
  | { key: string; label: string; type: "folders"; default: string }
) & {
  // Only show this setting when another setting has a certain value,
  // e.g. { key: "style", value: "fence" }.
  visibleWhen?: { key: string; value: string };
};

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
  // Optional: work out the window size from the settings, for widgets whose size depends on
  // what's in them (the app dock gets taller with every app you add).
  sizeFor?: (settings: WidgetSettings) => { width: number; height: number };
  component: ComponentType<WidgetProps>;
};

/** Fills in any setting the user hasn't changed with its default value. */
export function withDefaults(fields: SettingField[], saved: WidgetSettings = {}): WidgetSettings {
  const result: WidgetSettings = {};
  for (const field of fields) result[field.key] = saved[field.key] ?? field.default;
  return result;
}

/** The window size a widget should have with these settings. */
export function widgetSize(definition: WidgetDefinition, settings: WidgetSettings) {
  if (definition.sizeFor) return definition.sizeFor(settings);
  return definition.sizes[settings.size] ?? Object.values(definition.sizes)[0];
}

/** Every widget uses the same three sizes, so widgets line up neatly side by side.
 *  Numbers are "logical" pixels, so they look the same at any Windows display scaling. */
export const STANDARD_SIZES = {
  small: { width: 130, height: 130 },
  medium: { width: 170, height: 170 },
  large: { width: 220, height: 220 },
};

/** Tall widgets (like the folder list) are twice as tall, with the same width. */
export const TALL_SIZES = {
  small: { width: 130, height: 260 },
  medium: { width: 170, height: 340 },
  large: { width: 220, height: 440 },
};

/** Wide widgets (like the calendar) are twice as wide, with the same height. */
export const WIDE_SIZES = {
  small: { width: 260, height: 130 },
  medium: { width: 340, height: 170 },
  large: { width: 440, height: 220 },
};

/** The Size setting every widget puts in its Customize panel. */
export const sizeSetting: SettingField = {
  key: "size",
  label: "Size",
  type: "choice",
  options: [
    { value: "small", label: "Small" },
    { value: "medium", label: "Medium" },
    { value: "large", label: "Large" },
  ],
  default: "medium",
};
