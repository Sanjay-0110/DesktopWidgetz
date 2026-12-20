// The Folders widget: shows the style you picked (Fence or Folder list).
import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";
import type { WidgetProps, WidgetSettings } from "../types";
import { useAppIcon } from "../apps/appList";
import { openPath, useFolderCounts, useListing, type Entry } from "./folderData";
import "@fontsource/saira-condensed/900.css";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "./folders.css";

export default function Folders({ settings }: WidgetProps) {
  const style = {
    "--bg": settings.backgroundColor,
    "--accent": settings.accentColor,
    "--text": settings.textColor,
  } as React.CSSProperties;
  const className = `fold fold--${settings.background} fold--${settings.style}`;
  return (
    <div className={className} style={style}>
      {settings.style === "list" ? <FolderList settings={settings} /> : <Fence settings={settings} />}
    </div>
  );
}

// ---------- Fence: one folder's files ----------

const FENCE_ITEMS = 10; // 5 across, 2 rows

function Fence({ settings }: { settings: WidgetSettings }) {
  const { data, error, reload } = useListing(settings.folder, settings.sort, FENCE_ITEMS);
  const [dropping, setDropping] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  // Drag files from File Explorer onto the Fence to move them into its folder.
  useEffect(() => {
    if (!data) return;
    const stop = getCurrentWebviewWindow().onDragDropEvent((event) => {
      const kind = event.payload.type;
      if (kind === "enter" || kind === "over") setDropping(true);
      else if (kind === "leave") setDropping(false);
      else if (kind === "drop") {
        setDropping(false);
        invoke<number>("move_into", { paths: event.payload.paths, folder: data.path })
          .then((count) => setMessage(`MOVED ${count}`))
          .catch((e) => setMessage(String(e).split("\n")[0].toUpperCase()))
          .finally(() => {
            reload();
            setTimeout(() => setMessage(null), 4000);
          });
      }
    });
    return () => {
      stop.then((unlisten) => unlisten());
    };
  }, [data?.path]);

  if (!data) return <div className="fold-note">{error ? "CAN'T OPEN THAT FOLDER" : "…"}</div>;

  return (
    <>
      <div className="fold-head">
        <span className="fold-pill">{data.name.toUpperCase()}</span>
        <span className="fold-meta">{message ?? `${data.total} ${data.total === 1 ? "FILE" : "FILES"}`}</span>
        <button className="fold-open" onClick={() => openPath(data.path)}>
          OPEN ↗
        </button>
      </div>
      <div className={dropping ? "fold-grid fold-grid--drop" : "fold-grid"}>
        {data.entries.map((entry) => (
          <FenceItem key={entry.path} entry={entry} />
        ))}
        {data.entries.length === 0 && <div className="fold-note">EMPTY. DROP FILES HERE</div>}
      </div>
    </>
  );
}

function FenceItem({ entry }: { entry: Entry }) {
  const icon = useAppIcon(entry.path); // Windows' own icon for this file type
  const dot = entry.name.lastIndexOf(".");
  const base = entry.is_dir || dot <= 0 ? entry.name : entry.name.slice(0, dot);
  const extension = entry.is_dir ? "DIR" : dot > 0 ? entry.name.slice(dot + 1).toUpperCase().slice(0, 4) : "FILE";
  return (
    <button className="fold-item" title={entry.name} onClick={() => openPath(entry.path)}>
      {icon ? <img src={icon} alt="" draggable={false} /> : <span className="fold-tag">{extension}</span>}
      <span className="fold-label">{base}</span>
    </button>
  );
}

// ---------- Folder list: pinned folders with counts ----------

const LIST_ROWS = 6;

function FolderList({ settings }: { settings: WidgetSettings }) {
  const { data, error } = useFolderCounts(settings.folders);
  return (
    <>
      <span className="fold-pill">FOLDERS</span>
      <div className="fold-list">
        {error && <div className="fold-note">{error.toUpperCase()}</div>}
        {data?.slice(0, LIST_ROWS).map((folder) => (
          <button key={folder.path} className="fold-row" title={folder.path} onClick={() => openPath(folder.path)}>
            <span className="fold-name">{folder.name}</span>
            <span className="fold-count">{folder.total}</span>
          </button>
        ))}
      </div>
      <div className="fold-foot">CLICK TO OPEN</div>
    </>
  );
}
