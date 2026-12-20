// The main Widgetzz window: a Dashboard to add and remove widgets, and Settings.
import { useEffect, useState } from "react";
import { disable, enable, isEnabled } from "@tauri-apps/plugin-autostart";
import { open } from "@tauri-apps/plugin-dialog";
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { widgetRegistry } from "../widgets/registry";
import {
  addPlaced,
  loadPlaced,
  onPlacedChange,
  PlacedWidget,
  updateSettings,
} from "../shared/widgetStore";
import { withDefaults, widgetSize } from "../widgets/types";
import AppsField from "./AppsField";
import FoldersField from "./FoldersField";
import { UpdateBanner, UpdateSettings, useUpdates } from "./updates";
import { closeWidget, openWidgetWindow } from "../shared/widgetWindows";

type Page = "dashboard" | "settings";

export default function App() {
  const [page, setPage] = useState<Page>("dashboard");
  const [placed, setPlaced] = useState<PlacedWidget[]>(loadPlaced);
  const updates = useUpdates(); // checks GitHub for a newer Widgetzz

  // When Widgetzz starts, put back every widget that was on the desktop last time.
  // If Windows started us at login, hide this window once the widgets are back.
  useEffect(() => {
    Promise.all(loadPlaced().map(openWidgetWindow)).finally(async () => {
      if (await invoke<boolean>("started_hidden")) getCurrentWindow().hide();
    });
    return onPlacedChange(() => setPlaced(loadPlaced()));
  }, []);

  const addWidget = (kind: string) => {
    const definition = widgetRegistry[kind];
    const { width, height } = widgetSize(definition, withDefaults(definition.settings));
    const offset = 40 * (loadPlaced().length % 8); // so new widgets don't stack exactly on top
    const widget: PlacedWidget = {
      id: crypto.randomUUID().slice(0, 8),
      kind,
      x: 120 + offset,
      y: 120 + offset,
      width,
      height,
    };
    addPlaced(widget);
    setPlaced(loadPlaced());
    openWidgetWindow(widget);
  };

  const removeWidget = async (id: string) => {
    await closeWidget(id);
    setPlaced(loadPlaced());
  };

  return (
    <div className="app">
      <nav className="sidebar">
        <div className="brand">Widgetzz</div>
        <button className={page === "dashboard" ? "active" : ""} onClick={() => setPage("dashboard")}>
          Dashboard
        </button>
        <button className={page === "settings" ? "active" : ""} onClick={() => setPage("settings")}>
          Settings
        </button>
      </nav>

      <main className="content">
        <UpdateBanner {...updates} />
        {page === "dashboard" ? (
          <Dashboard placed={placed} onAdd={addWidget} onRemove={removeWidget} />
        ) : (
          <Settings updates={updates} />
        )}
      </main>
    </div>
  );
}

function Dashboard(props: {
  placed: PlacedWidget[];
  onAdd: (kind: string) => void;
  onRemove: (id: string) => void;
}) {
  return (
    <>
      <h1>Dashboard</h1>

      <h2>Add a widget</h2>
      <div className="cards">
        {Object.values(widgetRegistry).map((widget) => (
          <div className="card" key={widget.kind}>
            <h3>{widget.name}</h3>
            <p>{widget.description}</p>
            <button onClick={() => props.onAdd(widget.kind)}>Add to desktop</button>
          </div>
        ))}
      </div>

      <h2>On your desktop ({props.placed.length})</h2>
      {props.placed.length === 0 ? (
        <p className="muted">No widgets yet. Add one above.</p>
      ) : (
        <ul className="placed-list">
          {props.placed.map((w) => (
            <PlacedItem key={w.id} widget={w} onRemove={() => props.onRemove(w.id)} />
          ))}
        </ul>
      )}
    </>
  );
}

// Opens Windows' folder picker and saves the folder the user chose into a widget setting.
async function chooseFolder(widgetId: string, key: string) {
  const folder = await open({ directory: true, title: "Choose a folder of photos" });
  if (typeof folder === "string") updateSettings(widgetId, { [key]: folder });
}

// One widget in the "On your desktop" list, with its Customize panel.
function PlacedItem(props: { widget: PlacedWidget; onRemove: () => void }) {
  const [open, setOpen] = useState(false);
  const { widget } = props;
  const definition = widgetRegistry[widget.kind];
  const values = definition ? withDefaults(definition.settings, widget.settings) : {};

  return (
    <li>
      <div className="placed-row">
        <span>
          {definition?.name ?? widget.kind} <span className="muted">#{widget.id}</span>
        </span>
        <span className="row-buttons">
          {definition && definition.settings.length > 0 && (
            <button onClick={() => setOpen(!open)}>{open ? "Done" : "Customize"}</button>
          )}
          <button className="secondary" onClick={props.onRemove}>
            Remove
          </button>
        </span>
      </div>

      {open && definition && (
        <div className="customize">
          {definition.settings
            // Hide settings that don't apply, e.g. the Fence's folder when you chose Folder list.
            .filter((f) => !f.visibleWhen || values[f.visibleWhen.key] === f.visibleWhen.value)
            .map((field) => {
            // Fields with their own buttons use a <div>: a <label> would "click" its first
            // button whenever you click anywhere inside it.
            const stacked = field.type === "apps" || field.type === "folders";
            const Row = stacked || field.type === "folder" ? "div" : "label";
            return (
            <Row key={field.key} className={stacked ? "field field--stacked" : "field"}>
              <span>{field.label}</span>
              {field.type === "choice" ? (
                <select
                  value={values[field.key]}
                  onChange={(e) => updateSettings(widget.id, { [field.key]: e.target.value })}
                >
                  {field.options.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              ) : field.type === "apps" ? (
                <AppsField
                  value={values[field.key]}
                  onChange={(json) => updateSettings(widget.id, { [field.key]: json })}
                />
              ) : field.type === "folders" ? (
                <FoldersField
                  value={values[field.key]}
                  onChange={(json) => updateSettings(widget.id, { [field.key]: json })}
                />
              ) : field.type === "folder" ? (
                <span className="folder-field">
                  <span className="folder-path" title={values[field.key]}>
                    {values[field.key] || field.placeholder}
                  </span>
                  <button type="button" onClick={() => chooseFolder(widget.id, field.key)}>
                    Choose…
                  </button>
                  {values[field.key] && (
                    <button
                      type="button"
                      className="secondary"
                      onClick={() => updateSettings(widget.id, { [field.key]: "" })}
                    >
                      Reset
                    </button>
                  )}
                </span>
              ) : field.type === "text" ? (
                <input
                  type="text"
                  value={values[field.key]}
                  placeholder={field.placeholder}
                  onChange={(e) => updateSettings(widget.id, { [field.key]: e.target.value })}
                />
              ) : (
                <input
                  type="color"
                  value={values[field.key]}
                  onChange={(e) => updateSettings(widget.id, { [field.key]: e.target.value })}
                />
              )}
            </Row>
            );
          })}
        </div>
      )}
    </li>
  );
}

function Settings(props: { updates: ReturnType<typeof useUpdates> }) {
  const [startWithWindows, setStartWithWindows] = useState(false);

  useEffect(() => {
    isEnabled().then(setStartWithWindows);
  }, []);

  const toggle = async () => {
    if (startWithWindows) await disable();
    else await enable();
    setStartWithWindows(await isEnabled());
  };

  return (
    <>
      <h1>Settings</h1>
      <label className="setting">
        <input type="checkbox" checked={startWithWindows} onChange={toggle} />
        Start Widgetzz when Windows starts
      </label>
      <p className="muted">
        Closing this window keeps your widgets running. Use the Widgetzz icon next to the Windows
        clock to open it again or to quit.
      </p>
      <UpdateSettings {...props.updates} />
    </>
  );
}
