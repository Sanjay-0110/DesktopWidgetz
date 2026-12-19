// The Clock widget: a rounded tile with a coloured pill on top and the time underneath.
// Change how it looks in clock.css. The colours come from the Customize panel.
import { useEffect, useState, type CSSProperties } from "react";
import type { WidgetProps } from "../types";
import "@fontsource/saira-condensed/900.css"; // the heavy, narrow font for the time (works offline)
import "./clock.css";

const twoDigits = (n: number) => String(n).padStart(2, "0");

export default function Clock({ settings }: WidgetProps) {
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer); // stop the timer when the widget closes
  }, []);

  const time = `${twoDigits(now.getHours())}:${twoDigits(now.getMinutes())}`;

  // These become CSS variables (--clock-bg and so on) that clock.css uses.
  const colours = {
    "--clock-bg": settings.backgroundColor,
    "--clock-accent": settings.accentColor,
    "--clock-text": settings.textColor,
  } as CSSProperties;

  return (
    <div className={`clock clock--${settings.background}`} style={colours}>
      <div className="clock-pill">
        <div className="clock-pill-dot" />
      </div>
      <div className="clock-time">{time}</div>
    </div>
  );
}
