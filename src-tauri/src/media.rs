// Everything the Spotify widget needs from Rust.
//
// Windows keeps a list of "media sessions": every app that plays music or video tells Windows
// what's playing (that's how the box next to the volume pop-up knows the song). We read
// Spotify's session from that list, so the widget needs no Spotify login or developer key.
//
//   * `now_playing`        the song, artist, album, cover picture, play state and position.
//   * `media_play_pause`   presses play/pause in Spotify.
//
// The Windows part only exists on Windows (`#[cfg(windows)]`). On other systems the commands
// just say "nothing is playing", so the project still builds there.

use serde::Serialize;
use tauri::AppHandle;

/// What the widget gets back from `now_playing`. Sent to TypeScript as JSON.
#[derive(Serialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct NowPlaying {
    pub title: String,
    pub artist: String,
    pub album: String,
    /// Path of the cover picture on disk (saved once per album), or empty if there isn't one.
    pub cover: String,
    pub playing: bool,
    /// Where in the song we were, in milliseconds, at the moment `updated_at` ...
    pub position_ms: u64,
    pub duration_ms: u64,
    /// ... which is in milliseconds since 1970. The widget moves the bar on from there by itself.
    pub updated_at: u64,
}

/// Returns Spotify's current song, or `None` when Spotify isn't open.
/// `async` makes Tauri run it off the main thread, because talking to Windows can take a moment.
#[tauri::command]
pub async fn now_playing(app: AppHandle) -> Result<Option<NowPlaying>, String> {
    tauri::async_runtime::spawn_blocking(move || platform::now_playing(&app))
        .await
        .map_err(|e| e.to_string())?
}

/// Play or pause Spotify.
#[tauri::command]
pub async fn media_play_pause() -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(platform::play_pause)
        .await
        .map_err(|e| e.to_string())?
}

#[cfg(windows)]
mod platform {
    use super::NowPlaying;
    use std::hash::{Hash, Hasher};
    use tauri::{AppHandle, Manager};
    use windows::Media::Control::{
        GlobalSystemMediaTransportControlsSession as Session,
        GlobalSystemMediaTransportControlsSessionManager as SessionManager,
        GlobalSystemMediaTransportControlsSessionPlaybackStatus as Status,
    };
    use windows::Storage::Streams::DataReader;

    /// Windows counts time in "ticks" of 100 nanoseconds. 10,000 ticks = 1 millisecond.
    const TICKS_PER_MS: i64 = 10_000;
    /// Windows dates start in the year 1601; normal computer dates start in 1970.
    /// This is the gap between the two, in milliseconds.
    const MS_1601_TO_1970: i64 = 11_644_473_600_000;

    /// Turns any Windows error into a plain message.
    fn err(e: windows::core::Error) -> String {
        e.message().to_string()
    }

    /// Finds Spotify in Windows' list of media sessions.
    /// Spotify calls itself "Spotify.exe" (normal installer) or "SpotifyAB.SpotifyMusic_..." (Microsoft Store).
    fn spotify_session() -> Result<Option<Session>, String> {
        // `.join()` waits for Windows to answer (most Windows media calls are "async").
        let manager = SessionManager::RequestAsync().map_err(err)?.join().map_err(err)?;
        let sessions = manager.GetSessions().map_err(err)?;
        for session in sessions {
            let app_id = session.SourceAppUserModelId().map_err(err)?.to_string();
            if app_id.to_lowercase().contains("spotify") {
                return Ok(Some(session));
            }
        }
        Ok(None)
    }

    pub fn now_playing(app: &AppHandle) -> Result<Option<NowPlaying>, String> {
        let Some(session) = spotify_session()? else { return Ok(None) };

        let props = session.TryGetMediaPropertiesAsync().map_err(err)?.join().map_err(err)?;
        let title = props.Title().map_err(err)?.to_string();
        let artist = props.Artist().map_err(err)?.to_string();
        let album = props.AlbumTitle().map_err(err)?.to_string();

        let playing = session
            .GetPlaybackInfo()
            .and_then(|info| info.PlaybackStatus())
            .map(|status| status == Status::Playing)
            .unwrap_or(false);

        // Position and length of the song. Windows only updates the position now and then
        // (when you play, pause or skip), together with the time it did so.
        let timeline = session.GetTimelineProperties().map_err(err)?;
        let position_ms = timeline.Position().map_err(err)?.Duration / TICKS_PER_MS;
        let end_ms = timeline.EndTime().map_err(err)?.Duration / TICKS_PER_MS;
        let updated_ms = timeline.LastUpdatedTime().map_err(err)?.UniversalTime / TICKS_PER_MS - MS_1601_TO_1970;

        // Save the cover picture to a file, once per album.
        let cover = save_cover(app, &props, &artist, &album, &title).unwrap_or_default();

        Ok(Some(NowPlaying {
            title,
            artist,
            album,
            cover,
            playing,
            position_ms: position_ms.max(0) as u64,
            duration_ms: end_ms.max(0) as u64,
            updated_at: updated_ms.max(0) as u64,
        }))
    }

    /// Writes the cover to Widgetzz's cache folder and returns its path.
    /// The file is named after a fingerprint ("hash") of the artist and album, so we only
    /// ask Spotify for the picture the first time we see an album.
    fn save_cover(
        app: &AppHandle,
        props: &windows::Media::Control::GlobalSystemMediaTransportControlsSessionMediaProperties,
        artist: &str,
        album: &str,
        title: &str,
    ) -> Result<String, String> {
        let mut hasher = std::collections::hash_map::DefaultHasher::new();
        // Singles often have no album name, so use the song title instead.
        (artist, if album.is_empty() { title } else { album }).hash(&mut hasher);
        let dir = app.path().app_cache_dir().map_err(|e| e.to_string())?.join("covers");
        let file = dir.join(format!("{:016x}.jpg", hasher.finish()));
        if file.exists() {
            return Ok(file.to_string_lossy().into_owned());
        }

        // The cover arrives as a "stream" of bytes; read them all into `bytes`.
        let thumbnail = props.Thumbnail().map_err(err)?;
        let stream = thumbnail.OpenReadAsync().map_err(err)?.join().map_err(err)?;
        let size = stream.Size().map_err(err)? as u32;
        if size == 0 {
            return Err("no cover".into());
        }
        let reader = DataReader::CreateDataReader(&stream).map_err(err)?;
        reader.LoadAsync(size).map_err(err)?.join().map_err(err)?;
        let mut bytes = vec![0u8; size as usize];
        reader.ReadBytes(&mut bytes).map_err(err)?;

        std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
        std::fs::write(&file, &bytes).map_err(|e| e.to_string())?;
        Ok(file.to_string_lossy().into_owned())
    }

    pub fn play_pause() -> Result<(), String> {
        let Some(session) = spotify_session()? else { return Err("Spotify isn't open".into()) };
        session.TryTogglePlayPauseAsync().map_err(err)?.join().map_err(err)?;
        Ok(())
    }
}

#[cfg(not(windows))]
mod platform {
    use super::NowPlaying;
    use tauri::AppHandle;

    pub fn now_playing(_app: &AppHandle) -> Result<Option<NowPlaying>, String> {
        Ok(None)
    }

    pub fn play_pause() -> Result<(), String> {
        Err("Only works on Windows".into())
    }
}
