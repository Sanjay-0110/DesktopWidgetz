// Describes the Folders widget. One widget, two styles you pick in Customize:
//   Fence: a wide box that always shows one folder's files (drop files on it to move them in)
//   Folder list: a tall menu board of your pinned folders with how much is in each
import {
  TALL_SIZES,
  WIDE_SIZES,
  sizeSetting,
  type WidgetDefinition,
  type WidgetSettings,
} from "../types";
import Folders from "./Folders";

/** Fence is wide, Folder list is tall; both come in the usual Small / Medium / Large. */
function sizeFor(settings: WidgetSettings) {
  const sizes = settings.style === "list" ? TALL_SIZES : WIDE_SIZES;
  return sizes[settings.size as keyof typeof sizes] ?? sizes.medium;
}

const fenceOnly = { key: "style", value: "fence" };
const listOnly = { key: "style", value: "list" };

export const foldersWidget: WidgetDefinition = {
  kind: "folders",
  name: "Folders",
  description: "Keep a folder's files on your desktop, or a list of your favourite folders.",
  sizes: WIDE_SIZES,
  sizeFor,
  settings: [
    {
      key: "style",
      label: "Style",
      type: "choice",
      options: [
        { value: "fence", label: "Fence (one folder's files)" },
        { value: "list", label: "Folder list" },
      ],
      default: "fence",
    },
    sizeSetting,
    { key: "folder", label: "Folder", type: "folder", default: "", placeholder: "Downloads", visibleWhen: fenceOnly },
    {
      key: "sort",
      label: "Show",
      type: "choice",
      options: [
        { value: "newest", label: "Newest first" },
        { value: "name", label: "A to Z" },
      ],
      default: "newest",
      visibleWhen: fenceOnly,
    },
    { key: "folders", label: "Folders", type: "folders", default: "[]", visibleWhen: listOnly },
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
  component: Folders,
};
