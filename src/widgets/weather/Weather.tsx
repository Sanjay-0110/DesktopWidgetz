// The Weather widget: temperature and rain outlook on top, a dotted picture in the middle,
// and the next few hours along the bottom. Change how it looks in weather.css.
import { useEffect, useState, type CSSProperties } from "react";
import "@fontsource/ibm-plex-mono/300.css"; // thin typewriter-style font for the numbers
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/inter/400.css"; // clean font for the sentence
import "@fontsource/inter/700.css";
import type { WidgetProps } from "../types";
import HalftoneIcon from "./HalftoneIcon";
import { fetchWeather, type WeatherData } from "./weatherApi";
import "./weather.css";

const REFRESH_MINUTES = 15;

export default function Weather({ settings }: WidgetProps) {
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = () =>
      fetchWeather(settings.city, settings.units)
        .then((data) => {
          if (cancelled) return;
          setWeather(data);
          setError(null);
        })
        .catch((e) => !cancelled && setError(e instanceof Error ? e.message : "No connection"));

    // Wait a moment after you stop typing a city before looking it up.
    const firstLoad = setTimeout(load, 600);
    const timer = setInterval(load, REFRESH_MINUTES * 60 * 1000);
    return () => {
      cancelled = true;
      clearTimeout(firstLoad);
      clearInterval(timer);
    };
  }, [settings.city, settings.units]);

  const colours = {
    "--weather-bg": settings.backgroundColor,
    "--weather-text": settings.textColor,
  } as CSSProperties;

  return (
    <div className={`weather weather--${settings.background}`} style={colours} title={weather?.place}>
      {!weather ? (
        <div className="weather-message">{error ?? "Loading weather…"}</div>
      ) : (
        <>
          <div className="weather-top">
            <div className="weather-temp">
              {weather.temperature}
              <span className="weather-degree">°</span>
            </div>
            <div className="weather-outlook">
              {weather.outlook.first}
              <br />
              {weather.outlook.lead} <strong>{weather.outlook.bold}</strong>
            </div>
          </div>

          <HalftoneIcon condition={weather.condition} isDay={weather.isDay} color={settings.textColor} />

          <div className="weather-hours">
            {weather.hours.map((hour) => (
              <div className="weather-hour" key={hour.time}>
                <div className="weather-hour-time">{hour.time}</div>
                <div className="weather-hour-temp">
                  {hour.temperature}
                  <span className="weather-degree">°</span>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
