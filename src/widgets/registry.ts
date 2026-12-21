// The list of every widget Widgetzz knows about.
// To add a new widget: make a folder next to `clock`, then add it to this list.
import type { WidgetDefinition } from "./types";
import { clockWidget } from "./clock/definition";
import { weatherWidget } from "./weather/definition";
import { calendarWidget } from "./calendar/definition";
import { photosWidget } from "./photos/definition";
import { appsWidget } from "./apps/definition";
import { foldersWidget } from "./folders/definition";
import { spotifyWidget } from "./spotify/definition";

export const widgetRegistry: Record<string, WidgetDefinition> = {
  clock: clockWidget,
  weather: weatherWidget,
  calendar: calendarWidget,
  photos: photosWidget,
  apps: appsWidget,
  folders: foldersWidget,
  spotify: spotifyWidget,
};
