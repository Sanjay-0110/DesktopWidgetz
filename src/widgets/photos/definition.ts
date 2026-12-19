// Describes the Photos widget: a slideshow that fills the whole tile ("Full bleed" design).
import { sizeSetting, STANDARD_SIZES, type WidgetDefinition } from "../types";
import Photos from "./Photos";

export const photosWidget: WidgetDefinition = {
  kind: "photos",
  name: "Photos",
  description: "A slideshow of your photos, edge to edge.",
  sizes: STANDARD_SIZES,
  settings: [
    sizeSetting,
    { key: "folder", label: "Photos folder", type: "folder", default: "", placeholder: "Pictures" },
    {
      key: "interval",
      label: "Change every",
      type: "choice",
      options: [
        { value: "10", label: "10 seconds" },
        { value: "30", label: "30 seconds" },
        { value: "60", label: "1 minute" },
        { value: "300", label: "5 minutes" },
      ],
      default: "30",
    },
    {
      key: "order",
      label: "Order",
      type: "choice",
      options: [
        { value: "shuffle", label: "Shuffle" },
        { value: "name", label: "By name" },
      ],
      default: "shuffle",
    },
    {
      key: "caption",
      label: "Caption",
      type: "choice",
      options: [
        { value: "name", label: "Name and date" },
        { value: "date", label: "Date only" },
        { value: "none", label: "None" },
      ],
      default: "name",
    },
    { key: "accentColor", label: "Accent colour", type: "color", default: "#ff1a1a" },
  ],
  component: Photos,
};
