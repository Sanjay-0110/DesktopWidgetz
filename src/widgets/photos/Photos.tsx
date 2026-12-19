// The Photos widget: shows one photo at a time, filling the tile, and fades to the next one.
import { useEffect, useMemo, useState } from "react";
import { convertFileSrc, invoke } from "@tauri-apps/api/core";
import type { WidgetProps } from "../types";
import "@fontsource/saira-condensed/900.css";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "./photos.css";

// What the Rust command `list_photos` (src-tauri/src/lib.rs) sends back for each picture.
type Photo = { path: string; name: string; modified: number };

const MAX_DOTS = 5;

export default function Photos({ settings }: WidgetProps) {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [index, setIndex] = useState(0);

  // Ask Rust for the list of photos now, again every 5 minutes (to pick up new ones),
  // and whenever the folder setting changes.
  useEffect(() => {
    let cancelled = false;
    const load = () =>
      invoke<Photo[]>("list_photos", { folder: settings.folder || null })
        .then((list) => {
          if (cancelled) return;
          setPhotos(settings.order === "shuffle" ? shuffle(list) : list);
          setError(null);
        })
        .catch((e) => !cancelled && setError(String(e)));
    load();
    const timer = setInterval(load, 5 * 60 * 1000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [settings.folder, settings.order]);

  // Move to the next photo every few seconds.
  useEffect(() => {
    if (photos.length < 2) return;
    const timer = setInterval(
      () => setIndex((i) => (i + 1) % photos.length),
      Number(settings.interval) * 1000,
    );
    return () => clearInterval(timer);
  }, [photos.length, settings.interval]);

  const current = photos.length ? photos[index % photos.length] : null;
  const next = photos.length > 1 ? photos[(index + 1) % photos.length] : null;
  const caption = useMemo(() => (current ? captionFor(current) : null), [current]);

  const style = { "--accent": settings.accentColor } as React.CSSProperties;

  if (!current) {
    return (
      <div className="photos photos--empty" style={style}>
        <span className="photos-pill">PHOTOS</span>
        <p>{error ? "Can't open that folder" : "No photos found"}</p>
        <small>Pick a folder in Customize</small>
      </div>
    );
  }

  // How many dots to show, and which one is "on".
  const dots = Math.min(photos.length, MAX_DOTS);
  const activeDot = Math.floor(((index % photos.length) / photos.length) * dots);

  return (
    <div className="photos" style={style}>
      {/* `key` makes React swap in a brand-new <img> for each photo, so the fade-in
          animation in photos.css plays every time the photo changes. */}
      <img key={current.path} className="photos-img" draggable={false} src={convertFileSrc(current.path)} alt="" />
      {/* Load the next photo in the background so it's ready before it fades in. */}
      {next && <link rel="preload" as="image" href={convertFileSrc(next.path)} />}

      <div className="photos-shade" />
      <span className="photos-pill">PHOTOS</span>

      {settings.caption !== "none" && (
        <div className="photos-caption">
          {settings.caption === "name" && <div className="photos-title">{caption!.title}</div>}
          <div className="photos-date">{caption!.date}</div>
        </div>
      )}

      {dots > 1 && (
        <div className="photos-dots">
          {Array.from({ length: dots }, (_, i) => (
            <span key={i} className={i === activeDot ? "on" : ""} />
          ))}
        </div>
      )}
    </div>
  );
}

/** Mixes a list into a random order (the "Fisher–Yates" shuffle). */
function shuffle<T>(list: T[]): T[] {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** Turns a file into a nice caption. Camera names like "IMG_2041" become the month instead. */
function captionFor(photo: Photo) {
  const when = new Date(photo.modified * 1000);
  const date = when
    .toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" })
    .toUpperCase();
  const base = photo.name.replace(/\.[^.]+$/, ""); // drop ".jpg"
  const looksLikeCamera =
    /^(img|dsc|dscn|pxl|mvimg|screenshot|whatsapp|photo|image)[\s_-]?/i.test(base) ||
    (base.replace(/\D/g, "").length >= base.length / 2);
  const title = looksLikeCamera
    ? when.toLocaleDateString(undefined, { month: "long" })
    : base.replace(/[_-]+/g, " ");
  return { title, date };
}
