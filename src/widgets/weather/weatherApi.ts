// Gets the weather from Open-Meteo (https://open-meteo.com): free, and no account or key needed.

export type Condition = "clear" | "partly" | "cloudy" | "fog" | "rain" | "snow" | "thunder";

export type HourForecast = { time: string; temperature: number };

export type WeatherData = {
  place: string;
  temperature: number;
  condition: Condition;
  isDay: boolean;
  outlook: { first: string; lead: string; bold: string }; // "No rain is expected" / "in the next" + "2 hours"
  hours: HourForecast[];
};

type Place = { name: string; latitude: number; longitude: number };

/** Turns a city name into map coordinates. */
async function findPlace(city: string): Promise<Place> {
  const url = `https://geocoding-api.open-meteo.com/v1/search?count=1&name=${encodeURIComponent(city)}`;
  const response = await fetch(url);
  const body = await response.json();
  const place = body.results?.[0];
  if (!place) throw new Error(`Couldn't find "${city}"`);
  return { name: place.name, latitude: place.latitude, longitude: place.longitude };
}

/** Weather codes (WMO) grouped into the pictures we can draw. */
export function conditionFromCode(code: number): Condition {
  if (code === 0) return "clear";
  if (code <= 2) return "partly";
  if (code === 3) return "cloudy";
  if (code === 45 || code === 48) return "fog";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "snow";
  if (code >= 95) return "thunder";
  return "rain"; // drizzle, rain, freezing rain and showers
}

/** An hour counts as wet if real rain or snow is forecast, or it's very likely. */
const isWet = (code: number, chance: number, amount: number) =>
  amount > 0.1 || (chance >= 60 && code >= 51);

const hoursText = (n: number) => (n === 1 ? "1 hour" : `${n} hours`);

/** Builds the sentence at the top right, like "No rain is expected in the next 2 hours". */
function buildOutlook(codes: number[], chances: number[], amounts: number[]) {
  const wet = codes.map((code, i) => isWet(code, chances[i], amounts[i]));
  const word = codes.slice(0, 3).some((c) => conditionFromCode(c) === "snow") ? "snow" : "rain";
  const lookAhead = Math.min(wet.length, 6);

  if (wet[0]) {
    const stops = wet.findIndex((w, i) => i > 0 && !w);
    if (stops === -1 || stops >= lookAhead)
      return { first: `${capital(word)} for at least`, lead: "the next", bold: hoursText(lookAhead) };
    return { first: `${capital(word)} now, easing`, lead: "off in", bold: hoursText(stops) };
  }
  const starts = wet.findIndex((w) => w);
  if (starts === -1 || starts > 2)
    return { first: `No ${word} is expected`, lead: "in the next", bold: "2 hours" };
  return { first: `${capital(word)} is expected`, lead: "in", bold: hoursText(starts) };
}

const capital = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

export async function fetchWeather(city: string, units: string): Promise<WeatherData> {
  const place = await findPlace(city);
  const url =
    "https://api.open-meteo.com/v1/forecast" +
    `?latitude=${place.latitude}&longitude=${place.longitude}` +
    "&current=temperature_2m,weather_code,is_day" +
    "&hourly=temperature_2m,precipitation_probability,precipitation,weather_code" +
    `&forecast_hours=8&timezone=auto&temperature_unit=${units === "fahrenheit" ? "fahrenheit" : "celsius"}`;
  const body = await (await fetch(url)).json();
  const hourly = body.hourly;

  return {
    place: place.name,
    temperature: Math.round(body.current.temperature_2m),
    condition: conditionFromCode(body.current.weather_code),
    isDay: body.current.is_day === 1,
    outlook: buildOutlook(hourly.weather_code, hourly.precipitation_probability, hourly.precipitation),
    // The first hourly entry is the current hour, so the row starts from the next one.
    hours: hourly.time.slice(1, 7).map((time: string, i: number) => ({
      time: time.slice(11, 16), // "2026-12-19T21:00" becomes "21:00"
      temperature: Math.round(hourly.temperature_2m[i + 1]),
    })),
  };
}
