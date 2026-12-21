// Describes the Spotify widget: the song playing in Spotify right now, with its cover,
// the Spotify symbol, a red progress bar and a red play/pause button.
import { sizeSetting, STANDARD_SIZES, type WidgetDefinition } from "../types";
import Spotify from "./Spotify";

export const spotifyWidget: WidgetDefinition = {
  kind: "spotify",
  name: "Spotify",
  description: "What's playing in Spotify, with play / pause.",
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
    { key: "accentColor", label: "Accent colour", type: "color", default: "#ff1a1a" },
    { key: "textColor", label: "Text colour", type: "color", default: "#f2f2f2" },
  ],
  component: Spotify,
};
