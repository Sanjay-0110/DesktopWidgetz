// Asking Rust (src-tauri/src/folders.rs) about folders, and keeping the answer fresh.
import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";

export type Entry = { path: string; name: string; is_dir: boolean; modified: number };
export type Listing = { path: string; name: string; total: number; entries: Entry[] };
export type FolderInfo = { path: string; name: string; total: number };

const REFRESH = 20 * 1000; // look again every 20 seconds, to catch new downloads

/** The folders setting is saved as JSON text; this turns it back into a list of paths. */
export function parseFolders(json: string | undefined): string[] {
  try {
    const list = JSON.parse(json || "[]");
    return Array.isArray(list) ? list.filter((p) => typeof p === "string") : [];
  } catch {
    return [];
  }
}

/** Calls `load` now, every 20 seconds, and whenever `key` changes. `reload` forces a refresh. */
function usePolling<T>(key: string, load: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let cancelled = false;
    const run = () =>
      load()
        .then((d) => !cancelled && (setData(d), setError(null)))
        .catch((e) => !cancelled && setError(String(e)));
    run();
    const timer = setInterval(run, REFRESH);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [key, tick]);
  return { data, error, reload: () => setTick((t) => t + 1) };
}

/** The files in one folder (newest first, or by name). */
export function useListing(folder: string, sort: string, limit: number) {
  return usePolling(`${folder}|${sort}|${limit}`, () =>
    invoke<Listing>("list_folder", { folder: folder || null, sort, limit }),
  );
}

/** Name and item count of each pinned folder. */
export function useFolderCounts(foldersJson: string) {
  return usePolling(foldersJson, () =>
    invoke<FolderInfo[]>("folder_counts", { folders: parseFolders(foldersJson) }),
  );
}

/** Opens a file or folder, like double-clicking it in File Explorer. */
export function openPath(path: string) {
  return invoke("open_app", { path });
}
