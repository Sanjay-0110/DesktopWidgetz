// The Calendar widget: month name, year and today's date on the left, the month grid on the right.
// Change how it looks in calendar.css.
import { useEffect, useState, type CSSProperties } from "react";
import "@fontsource/saira-condensed/900.css";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import type { WidgetProps } from "../types";
import "./calendar.css";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export default function Calendar({ settings }: WidgetProps) {
  const [today, setToday] = useState(new Date());

  // Check once a minute so the calendar moves on at midnight.
  useEffect(() => {
    const timer = setInterval(() => setToday(new Date()), 60 * 1000);
    return () => clearInterval(timer);
  }, []);

  const year = today.getFullYear();
  const month = today.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const mondayFirst = settings.weekStart !== "sunday";

  // How many empty cells come before the 1st (getDay(): 0 = Sunday ... 6 = Saturday).
  const firstWeekday = new Date(year, month, 1).getDay();
  const blanks = mondayFirst ? (firstWeekday + 6) % 7 : firstWeekday;
  const headers = mondayFirst ? ["M", "T", "W", "T", "F", "S", "S"] : ["S", "M", "T", "W", "T", "F", "S"];

  const cells: (number | null)[] = [
    ...Array<null>(blanks).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const isWeekend = (index: number) => {
    const column = index % 7;
    return mondayFirst ? column >= 5 : column === 0 || column === 6;
  };

  const colours = {
    "--cal-bg": settings.backgroundColor,
    "--cal-accent": settings.accentColor,
    "--cal-text": settings.textColor,
  } as CSSProperties;

  return (
    <div className={`calendar calendar--${settings.background}`} style={colours}>
      <div className="cal-left">
        {/* Long names like September get a slightly smaller size so they fit */}
        <div className={`cal-month ${MONTHS[month].length > 8 ? "cal-month--long" : ""}`}>{MONTHS[month]}</div>
        <div className="cal-year">{year}</div>
        <div className="cal-today">
          <span className="cal-today-number">{today.getDate()}</span>
          <span className="cal-today-weekday">{WEEKDAYS[today.getDay()]}</span>
        </div>
      </div>

      <div className="cal-grid">
        {headers.map((letter, i) => (
          <div className="cal-head" key={`h${i}`}>
            {letter}
          </div>
        ))}
        {cells.map((day, i) => (
          <div
            key={i}
            className={[
              "cal-day",
              day === today.getDate() ? "cal-day--today" : "",
              isWeekend(i) ? "cal-day--weekend" : "",
            ].join(" ")}
          >
            {day ?? ""}
          </div>
        ))}
      </div>
    </div>
  );
}
