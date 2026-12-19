// The App shortcut widget ("E1 · Slim"): a narrow column of app icons.
// Point at an app to see its name at the bottom, click it to open it.
import { useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import type { WidgetProps } from "../types";
import { parseApps, useAppIcon, type AppEntry } from "./appList";
import "@fontsource/saira-condensed/900.css";
import "@fontsource/ibm-plex-mono/500.css";
import "./apps.css";

export default function AppDock({ settings }: WidgetProps) {
  const apps = parseApps(settings.apps);
  const [hovered, setHovered] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const openApp = (app: AppEntry) => {
    setError(null);
    invoke("open_app", { path: app.path }).catch((e) => setError(String(e)));
  };

  // CSS variables carry your colour settings into apps.css.
  const style = {
    "--dock-bg": settings.backgroundColor,
    "--accent": settings.accentColor,
    "--text": settings.textColor,
  } as React.CSSProperties;

  const label =
    error ? "ERROR" : hovered !== null && apps[hovered] ? apps[hovered].name : null;

  return (
    <div className={`dock dock--${settings.background}`} style={style}>
      <span className="dock-dot" />

      <div className="dock-apps">
        {apps.length === 0 && <div className="dock-empty">+</div>}
        {apps.map((app, index) => (
          <DockIcon
            key={app.path}
            app={app}
            active={hovered === index}
            onHover={(on) => setHovered(on ? index : null)}
            onOpen={() => openApp(app)}
          />
        ))}
      </div>

      <div className={label ? "dock-name" : "dock-name dock-name--quiet"} title={error ?? undefined}>
        {label ?? (apps.length ? `${apps.length} APPS` : "ADD APPS")}
      </div>
    </div>
  );
}

function DockIcon(props: {
  app: AppEntry;
  active: boolean;
  onHover: (on: boolean) => void;
  onOpen: () => void;
}) {
  const src = useAppIcon(props.app.path);
  return (
    // It's a <button>, so the widget host won't start dragging when you click it.
    <button
      className={props.active ? "dock-app dock-app--active" : "dock-app"}
      title={props.app.name}
      onMouseEnter={() => props.onHover(true)}
      onMouseLeave={() => props.onHover(false)}
      onClick={props.onOpen}
    >
      {src ? (
        <img src={src} alt="" draggable={false} />
      ) : (
        // No icon (yet): show the first letter on a tile instead.
        <span className="dock-letter">{props.app.name.charAt(0)}</span>
      )}
    </button>
  );
}
