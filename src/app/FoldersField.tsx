// The "Folders" setting in Customize: which folders the Folder list shows, in order.
import { open } from "@tauri-apps/plugin-dialog";
import { parseFolders } from "../widgets/folders/folderData";

export default function FoldersField(props: { value: string; onChange: (json: string) => void }) {
  const folders = parseFolders(props.value);
  const save = (list: string[]) => props.onChange(JSON.stringify(list));
  const nameOf = (path: string) => path.split(/[\\/]/).filter(Boolean).pop() ?? path;

  const addFolders = async () => {
    const picked = await open({ title: "Choose folders to pin", directory: true, multiple: true });
    if (!picked) return; // Cancel
    const paths = (Array.isArray(picked) ? picked : [picked]).filter((p) => !folders.includes(p));
    save([...folders, ...paths]);
  };

  const move = (index: number, direction: number) => {
    const target = index + direction;
    if (target < 0 || target >= folders.length) return;
    const list = [...folders];
    [list[index], list[target]] = [list[target], list[index]];
    save(list);
  };

  return (
    <div className="apps-field">
      {folders.length === 0 && (
        <p className="muted">Showing your usual folders (Desktop, Documents, Downloads…). Add your own to replace them.</p>
      )}
      {folders.map((path, index) => (
        <div className="apps-row" key={path}>
          <span className="apps-name" title={path}>
            {nameOf(path)}
          </span>
          <button type="button" className="secondary" disabled={index === 0} onClick={() => move(index, -1)}>
            ↑
          </button>
          <button type="button" className="secondary" disabled={index === folders.length - 1} onClick={() => move(index, 1)}>
            ↓
          </button>
          <button type="button" className="secondary" onClick={() => save(folders.filter((_, i) => i !== index))}>
            ✕
          </button>
        </div>
      ))}
      <button type="button" onClick={addFolders}>
        Add folders…
      </button>
    </div>
  );
}
