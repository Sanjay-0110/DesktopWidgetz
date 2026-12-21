// Every widget window loads this page. It reads which widget to show from the address
// (for example widget.html?id=ab12cd34&kind=clock), shows it, and lets you drag it around.
import React, { useEffect, useState } from "react";
import ReactDOM from "react-dom/client";
import { getCurrentWindow, LogicalSize } from "@tauri-apps/api/window";
import { widgetRegistry } from "../widgets/registry";
import { closeWidget } from "../shared/widgetWindows";
import { loadPlaced, onPlacedChange, updatePlaced } from "../shared/widgetStore";
import { widgetSize, withDefaults } from "../widgets/types";
import "./widget-host.css";

const params = new URLSearchParams(window.location.search);
const id = params.get("id") ?? "";
const kind = params.get("kind") ?? "";

function WidgetHost() {
  const definition = widgetRegistry[kind];
  const readSettings = () => loadPlaced().find((w) => w.id === id)?.settings;
  const [savedSettings, setSavedSettings] = useState(readSettings);

  // Update straight away when you change this widget in the Customize panel.
  useEffect(() => onPlacedChange(() => setSavedSettings(readSettings())), []);

  // Save the widget's position and size whenever you move or resize it.
  useEffect(() => {
    const win = getCurrentWindow();
    let saveTimer: number | undefined;
    const saveSoon = () => {
      clearTimeout(saveTimer);
      saveTimer = window.setTimeout(async () => {
        const scale = await win.scaleFactor();
        const position = (await win.outerPosition()).toLogical(scale);
        const size = (await win.innerSize()).toLogical(scale);
        updatePlaced(id, { x: position.x, y: position.y, width: size.width, height: size.height });
      }, 300);
    };
    const stopMoved = win.onMoved(saveSoon);
    const stopResized = win.onResized(saveSoon);
    return () => {
      stopMoved.then((stop) => stop());
      stopResized.then((stop) => stop());
    };
  }, []);

  const settings = definition ? withDefaults(definition.settings, savedSettings) : {};

  // When the settings change the widget's size (a different Size, or more apps in the dock),
  // resize this window to match.
  const size = definition ? widgetSize(definition, settings) : null;
  useEffect(() => {
    if (size) getCurrentWindow().setSize(new LogicalSize(size.width, size.height));
  }, [size?.width, size?.height]);

  if (!definition) return <div className="widget-missing">Unknown widget: {kind}</div>;
  const Widget = definition.component;

  // Press anywhere on the widget (except a button) and move the mouse to drag it.
  // We wait until the mouse has moved a few pixels before dragging, so a simple
  // press-and-let-go still counts as a click (the Spotify tile opens Spotify on click).
  const startDrag = (event: React.MouseEvent) => {
    if (event.button !== 0 || (event.target as HTMLElement).closest("button")) return;
    const startX = event.screenX;
    const startY = event.screenY;
    const onMove = (move: MouseEvent) => {
      if (Math.abs(move.screenX - startX) + Math.abs(move.screenY - startY) > 4) {
        stopWatching();
        getCurrentWindow().startDragging();
      }
    };
    const stopWatching = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", stopWatching);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", stopWatching);
  };

  return (
    <div className="widget-frame" onMouseDown={startDrag}>
      <button className="widget-remove" title="Remove widget" onClick={() => closeWidget(id)}>
        ×
      </button>
      <Widget settings={settings} />
    </div>
  );
}

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <WidgetHost />
  </React.StrictMode>,
);
