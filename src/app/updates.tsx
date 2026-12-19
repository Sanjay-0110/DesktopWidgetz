// Auto-update, like Obsidian: Widgetzz asks GitHub "is there a newer version?" when it starts
// and every 6 hours. If there is, you get a Windows notification and a banner in this window.
// Click "Update now" and it downloads, installs and restarts by itself.
import { useEffect, useState } from "react";
import { check, type Update } from "@tauri-apps/plugin-updater";
import { relaunch } from "@tauri-apps/plugin-process";
import { getVersion } from "@tauri-apps/api/app";
import {
  isPermissionGranted,
  requestPermission,
  sendNotification,
} from "@tauri-apps/plugin-notification";

const SIX_HOURS = 6 * 60 * 60 * 1000;
const NOTIFIED_KEY = "widgetzz.notifiedVersion"; // so we only notify once per new version

export type UpdateState =
  | { status: "idle" | "checking" | "up-to-date" }
  | { status: "available"; update: Update }
  | { status: "installing"; update: Update; percent: number }
  | { status: "error"; message: string };

/** Keeps track of updates for the main window. `checkNow` is for the "Check for updates" button. */
export function useUpdates() {
  const [state, setState] = useState<UpdateState>({ status: "idle" });
  const [version, setVersion] = useState("");

  const checkNow = async (quiet = false) => {
    if (!quiet) setState({ status: "checking" });
    try {
      const update = await check(); // null = you already have the newest version
      if (!update) {
        if (!quiet) setState({ status: "up-to-date" });
        return;
      }
      setState({ status: "available", update });
      await notifyOnce(update.version);
    } catch (error) {
      // Automatic checks fail quietly (for example when you're offline).
      if (!quiet) setState({ status: "error", message: String(error) });
    }
  };

  const install = async (update: Update) => {
    let total = 0;
    let done = 0;
    setState({ status: "installing", update, percent: 0 });
    try {
      await update.downloadAndInstall((event) => {
        if (event.event === "Started") total = event.data.contentLength ?? 0;
        if (event.event === "Progress") {
          done += event.data.chunkLength;
          if (total) setState({ status: "installing", update, percent: Math.round((done / total) * 100) });
        }
      });
      await relaunch(); // start the new version
    } catch (error) {
      setState({ status: "error", message: String(error) });
    }
  };

  useEffect(() => {
    getVersion().then(setVersion);
    checkNow(true);
    const timer = setInterval(() => checkNow(true), SIX_HOURS);
    return () => clearInterval(timer);
  }, []);

  return { state, version, checkNow, install };
}

/** Shows a Windows notification, but only the first time we see each new version. */
async function notifyOnce(newVersion: string) {
  if (localStorage.getItem(NOTIFIED_KEY) === newVersion) return;
  let allowed = await isPermissionGranted();
  if (!allowed) allowed = (await requestPermission()) === "granted";
  if (allowed) {
    sendNotification({
      title: `Widgetzz ${newVersion} is available`,
      body: "Open Widgetzz from the tray icon and click Update now.",
    });
  }
  localStorage.setItem(NOTIFIED_KEY, newVersion);
}

/** The bar across the top of the main window when there's something to say about updates. */
export function UpdateBanner(props: ReturnType<typeof useUpdates>) {
  const { state, install } = props;
  if (state.status === "available") {
    return (
      <div className="update-banner">
        <span>
          <strong>Widgetzz {state.update.version}</strong> is ready.
          {state.update.body && <span className="muted"> {state.update.body}</span>}
        </span>
        <button onClick={() => install(state.update)}>Update now</button>
      </div>
    );
  }
  if (state.status === "installing") {
    return (
      <div className="update-banner">
        <span>
          Installing Widgetzz {state.update.version}… {state.percent}%
        </span>
      </div>
    );
  }
  return null;
}

/** The "Updates" part of the Settings page. */
export function UpdateSettings(props: ReturnType<typeof useUpdates>) {
  const { state, version, checkNow } = props;
  const message =
    state.status === "checking"
      ? "Checking…"
      : state.status === "up-to-date"
        ? "You have the newest version."
        : state.status === "available"
          ? `Version ${state.update.version} is available. Use the banner at the top to install it.`
          : state.status === "error"
            ? `Couldn't check: ${state.message}`
            : "";
  return (
    <div className="setting-block">
      <h2>Updates</h2>
      <p>
        You're on Widgetzz <strong>{version}</strong>.
      </p>
      <button onClick={() => checkNow()} disabled={state.status === "checking"}>
        Check for updates
      </button>
      {message && <p className="muted">{message}</p>}
    </div>
  );
}
