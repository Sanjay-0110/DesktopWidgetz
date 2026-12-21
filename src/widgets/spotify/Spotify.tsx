// The Spotify widget. Every second it asks Rust (src-tauri/src/media.rs) what Spotify is playing.
// Windows only tells us the song's position now and then, so in between the widget works out
// the position itself from the clock: position + time since Windows told us.
import { useEffect, useState } from "react";
import { convertFileSrc, invoke } from "@tauri-apps/api/core";
import type { WidgetProps } from "../types";
import "@fontsource/saira-condensed/900.css";
import "@fontsource/ibm-plex-mono/400.css";
import "./spotify.css";

// What the Rust command `now_playing` sends back (null when Spotify isn't open).
type NowPlaying = {
  title: string;
  artist: string;
  album: string;
  cover: string; // a picture file on disk, or "" if there's no cover
  playing: boolean;
  positionMs: number;
  durationMs: number;
  updatedAt: number; // when positionMs was true, in ms since 1970
};

export default function Spotify({ settings }: WidgetProps) {
  const [song, setSong] = useState<NowPlaying | null>(null);
  const [now, setNow] = useState(Date.now());

  // Ask Rust once a second. `cancelled` stops a late answer arriving after the widget is closed.
  useEffect(() => {
    let cancelled = false;
    const load = () =>
      invoke<NowPlaying | null>("now_playing")
        .then((next) => !cancelled && setSong(next))
        .catch(() => !cancelled && setSong(null));
    load();
    const timer = setInterval(() => {
      load();
      setNow(Date.now());
    }, 1000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, []);

  const playPause = (event: React.MouseEvent) => {
    event.stopPropagation(); // don't also count as a click on the tile (which opens Spotify)
    // Flip the button straight away so it feels instant; the next check confirms it.
    setSong((s) => (s ? { ...s, playing: !s.playing, positionMs: livePosition(s, Date.now()), updatedAt: Date.now() } : s));
    invoke("media_play_pause").catch(() => {});
  };

  // Clicking the tile (or the Spotify symbol) opens the Spotify app.
  // "spotify:" is Spotify's own link type; Windows hands it to the Spotify app.
  const openSpotify = () => invoke("open_app", { path: "spotify:" }).catch(() => {});

  const style = {
    "--bg": settings.backgroundColor,
    "--accent": settings.accentColor,
    "--text": settings.textColor,
  } as React.CSSProperties;
  const className = `spot ${settings.background === "glass" ? "spot--glass" : ""}`;

  const progress = song && song.durationMs > 0 ? Math.min(1, livePosition(song, now) / song.durationMs) : 0;

  return (
    <div className={className} style={style} title="Open Spotify" onClick={openSpotify}>
      <div className="spot-cover">
        {song?.cover ? (
          // `key` swaps in a new <img> for each album so the fade-in plays.
          <img key={song.cover} src={convertFileSrc(song.cover)} draggable={false} alt="" />
        ) : (
          <SpotifyLogo className="spot-cover-empty" />
        )}
      </div>

      <button
        className="spot-logo"
        title="Open Spotify"
        onClick={(event) => {
          event.stopPropagation(); // the tile would open Spotify a second time
          openSpotify();
        }}
      >
        <SpotifyLogo />
      </button>

      {song && (
        <button className="spot-play" title={song.playing ? "Pause" : "Play"} onClick={playPause}>
          {song.playing ? <PauseIcon /> : <PlayIcon />}
        </button>
      )}

      <div className="spot-info">
        <div className="spot-title">{song ? song.title || "Unknown song" : "Not playing"}</div>
        <div className="spot-artist">{song ? song.artist : "OPEN SPOTIFY"}</div>
        <div className="spot-bar">
          <i style={{ width: `${progress * 100}%` }} />
        </div>
      </div>
    </div>
  );
}

/** Where in the song we are right now, in milliseconds. */
function livePosition(song: NowPlaying, now: number) {
  if (!song.playing) return song.positionMs;
  return Math.min(song.durationMs, song.positionMs + Math.max(0, now - song.updatedAt));
}

/** The Spotify symbol: a circle with three curved lines. Drawn by hand as an SVG. */
function SpotifyLogo({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="16" cy="16" r="16" fill="currentColor" />
      <g fill="none" stroke="var(--logo-lines, #000)" strokeLinecap="round">
        <path d="M8 12.2c5.4-1.7 11.4-1.2 16.2 1.4" strokeWidth="2.6" />
        <path d="M9 17c4.4-1.3 9.2-.9 13 1.2" strokeWidth="2.2" />
        <path d="M10 21.4c3.4-.9 7-.6 10 1" strokeWidth="1.8" />
      </g>
    </svg>
  );
}

function PauseIcon() {
  return (
    <svg viewBox="0 0 12 14" aria-hidden="true">
      <path d="M1 0h3v14H1zM8 0h3v14H8z" fill="currentColor" />
    </svg>
  );
}

function PlayIcon() {
  return (
    <svg viewBox="0 0 12 14" aria-hidden="true">
      <path d="M1.5 0.5v13l11-6.5z" fill="currentColor" />
    </svg>
  );
}
