// Describes the Weather widget: its name, sizes and the settings in its Customize panel.
import { sizeSetting, STANDARD_SIZES, type WidgetDefinition } from "../types";
import Weather from "./Weather";

export const weatherWidget: WidgetDefinition = {
  kind: "weather",
  name: "Weather",
  description: "Temperature, rain outlook and the next few hours, with a dotted weather picture.",
  sizes: STANDARD_SIZES,
  settings: [
    { key: "city", label: "City", type: "text", default: "London", placeholder: "Type a city" },
    {
      key: "units",
      label: "Units",
      type: "choice",
      options: [
        { value: "celsius", label: "°C" },
        { value: "fahrenheit", label: "°F" },
      ],
      default: "celsius",
    },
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
    { key: "textColor", label: "Text and picture colour", type: "color", default: "#ffffff" },
  ],
  component: Weather,
};
