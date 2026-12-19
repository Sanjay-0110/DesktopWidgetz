// The "Apps" setting in Customize: the list of apps in a dock, with buttons to add,
// reorder and remove them.
import { open } from "@tauri-apps/plugin-dialog";
import { nameFromPath, parseApps, useAppIcon, type AppEntry } from "../widgets/apps/appList";

// Most installed apps have a shortcut here, so the picker starts in this folder.
const START_MENU = "C:\\ProgramData\\Microsoft\\Windows\\Start Menu\\Programs";

export default function AppsField(props: { value: string; onChange: (json: string) => void }) {
  const apps = parseApps(props.value);
  const save = (list: AppEntry[]) => props.onChange(JSON.stringify(list));

  const addApps = async () => {
    const picked = await open({
      title: "Choose apps for the dock",
      multiple: true,
      defaultPath: START_MENU,
      filters: [{ name: "Apps and shortcuts", extensions: ["exe", "lnk", "url"] }],
    });
    if (!picked) return; // you pressed Cancel
    const paths = Array.isArray(picked) ? picked : [picked];
    const fresh = paths
      .filter((path) => !apps.some((a) => a.path === path)) // skip ones already in the dock
      .map((path) => ({ path, name: nameFromPath(path) }));
    save([...apps, ...fresh]);
  };

  // Swaps an app with its neighbour (direction -1 = up, +1 = down).
  const move = (index: number, direction: number) => {
    const target = index + direction;
    if (target < 0 || target >= apps.length) return;
    const list = [...apps];
    [list[index], list[target]] = [list[target], list[index]];
    save(list);
  };

  return (
    <div className="apps-field">
      {apps.length === 0 && <p className="muted">No apps yet.</p>}
      {apps.map((app, index) => (
        <div className="apps-row" key={app.path}>
          <AppIcon path={app.path} />
          <span className="apps-name" title={app.path}>
            {app.name}
          </span>
          <button type="button" className="secondary" disabled={index === 0} onClick={() => move(index, -1)}>
            ↑
          </button>
          <button
            type="button"
            className="secondary"
            disabled={index === apps.length - 1}
            onClick={() => move(index, 1)}
          >
            ↓
          </button>
          <button type="button" className="secondary" onClick={() => save(apps.filter((_, i) => i !== index))}>
            ✕
          </button>
        </div>
      ))}
      <button type="button" onClick={addApps}>
        Add apps…
      </button>
    </div>
  );
}

function AppIcon({ path }: { path: string }) {
  const src = useAppIcon(path);
  return src ? <img className="apps-icon" src={src} alt="" /> : <span className="apps-icon" />;
}
