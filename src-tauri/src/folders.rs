// Everything the Folders widget needs from Rust:
//   * `list_folder`   the files in one folder, newest first (for the Fence style)
//   * `folder_counts` how many things are in each of your pinned folders (Folder list style)
//   * `move_into`     moves files you drop on the Fence into its folder

use std::path::{Path, PathBuf};
use tauri::{AppHandle, Manager};

/// One file or sub-folder, sent to the widget as JSON.
#[derive(serde::Serialize)]
pub struct Entry {
    path: String,
    name: String,
    is_dir: bool,
    modified: u64, // seconds since 1970
}

/// What `list_folder` sends back: the folder itself, how many things are in it, and some of them.
#[derive(serde::Serialize)]
pub struct Listing {
    path: String,
    name: String,
    total: usize,
    entries: Vec<Entry>,
}

/// One pinned folder for the Folder list style.
#[derive(serde::Serialize)]
pub struct FolderInfo {
    path: String,
    name: String,
    total: usize,
}

/// Lists `folder` (your Downloads folder if none is given).
/// `sort` is "newest" (default) or "name"; `limit` caps how many entries come back.
#[tauri::command]
pub fn list_folder(
    app: AppHandle,
    folder: Option<String>,
    sort: Option<String>,
    limit: Option<usize>,
) -> Result<Listing, String> {
    let dir = match folder.filter(|f| !f.trim().is_empty()) {
        Some(f) => PathBuf::from(f),
        None => app.path().download_dir().map_err(|e| e.to_string())?,
    };
    let mut entries = read_entries(&dir)?;
    let total = entries.len();
    if sort.as_deref() == Some("name") {
        entries.sort_by_key(|e| e.name.to_lowercase());
    } else {
        entries.sort_by(|a, b| b.modified.cmp(&a.modified)); // newest first
    }
    entries.truncate(limit.unwrap_or(50));
    Ok(Listing { path: dir.to_string_lossy().into_owned(), name: display_name(&dir), total, entries })
}

/// Counts what's in each folder. With no folders given, uses your usual Windows folders.
#[tauri::command]
pub fn folder_counts(app: AppHandle, folders: Vec<String>) -> Vec<FolderInfo> {
    let paths: Vec<PathBuf> = if folders.is_empty() {
        let p = app.path();
        [p.desktop_dir(), p.document_dir(), p.download_dir(), p.picture_dir(), p.audio_dir(), p.video_dir()]
            .into_iter()
            .flatten() // skip any that Windows doesn't have
            .collect()
    } else {
        folders.into_iter().map(PathBuf::from).collect()
    };
    paths
        .into_iter()
        .map(|dir| FolderInfo {
            total: read_entries(&dir).map(|e| e.len()).unwrap_or(0),
            name: display_name(&dir),
            path: dir.to_string_lossy().into_owned(),
        })
        .collect()
}

/// Moves the dropped files into `folder`. It never overwrites: a file whose name is already
/// taken there is skipped. Returns how many were moved.
#[tauri::command]
pub fn move_into(paths: Vec<String>, folder: String) -> Result<usize, String> {
    let target = PathBuf::from(&folder);
    let mut moved = 0;
    let mut problems = Vec::new();
    for path in paths {
        let source = PathBuf::from(&path);
        let Some(file_name) = source.file_name() else { continue };
        let destination = target.join(file_name);
        if source.parent() == Some(target.as_path()) {
            continue; // already in this folder
        }
        if destination.exists() {
            problems.push(format!("{} is already there", file_name.to_string_lossy()));
            continue;
        }
        // `rename` is an instant move on the same drive. Between drives it fails, and we say so
        // rather than copying and deleting behind your back.
        match std::fs::rename(&source, &destination) {
            Ok(()) => moved += 1,
            Err(e) => problems.push(format!("{}: {e}", file_name.to_string_lossy())),
        }
    }
    if problems.is_empty() { Ok(moved) } else { Err(problems.join("\n")) }
}

/// Reads a folder, skipping hidden and system files (like desktop.ini).
fn read_entries(dir: &Path) -> Result<Vec<Entry>, String> {
    let list = std::fs::read_dir(dir).map_err(|e| format!("Can't open {}: {e}", dir.display()))?;
    let mut entries = Vec::new();
    for item in list.flatten() {
        let Ok(meta) = item.metadata() else { continue };
        let name = item.file_name().to_string_lossy().into_owned();
        if name.starts_with('.') || is_hidden(&meta) {
            continue;
        }
        let modified = meta
            .modified()
            .ok()
            .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
            .map(|d| d.as_secs())
            .unwrap_or(0);
        entries.push(Entry { path: item.path().to_string_lossy().into_owned(), name, is_dir: meta.is_dir(), modified });
    }
    Ok(entries)
}

/// The last part of a path: "C:\Users\sanja\Downloads" → "Downloads".
fn display_name(dir: &Path) -> String {
    dir.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_else(|| dir.to_string_lossy().into_owned())
}

/// Windows marks some files "hidden" or "system" (2 and 4 in its attribute flags).
#[cfg(windows)]
fn is_hidden(meta: &std::fs::Metadata) -> bool {
    use std::os::windows::fs::MetadataExt;
    meta.file_attributes() & (0x2 | 0x4) != 0
}

#[cfg(not(windows))]
fn is_hidden(_meta: &std::fs::Metadata) -> bool {
    false
}
