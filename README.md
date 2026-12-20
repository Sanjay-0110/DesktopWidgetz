# Widgetzz

Free, unlimited desktop widgets for Windows. Built with [Tauri 2](https://v2.tauri.app): a Rust core plus a React and TypeScript front end.

## One-time setup

1. Install [Rust](https://rustup.rs) (choose the default options; it also installs the Microsoft C++ build tools if asked).
2. Install [Node.js](https://nodejs.org) (the LTS version).
3. In this folder, run:

   ```
   npm install
   ```

## Run it (while you're working on it)

```
npm run app
```

This runs a separate **Widgetzz Dev** copy, so it works even while your installed Widgetzz is
running (the two keep separate widgets and settings). The first run takes a few minutes while Rust
compiles. After that it starts in seconds, and changes to files in `src` show up instantly.

## Install it and get updates (like Obsidian)

GitHub builds the installer for you whenever you publish a new version. The installed app
checks GitHub when it starts and every 6 hours. When there's a newer version, it shows a
Windows notification and an **Update now** banner in the main window.

### One-time setup

1. **Make the repository public.** The app downloads updates without logging in to GitHub, so it can only see Releases on a public repo.
2. **Create your update key.** It proves each update really came from you. In this folder, run:

   ```
   mkdir "$env:USERPROFILE\.tauri" -Force
   npm run tauri signer generate -- -w "$env:USERPROFILE\.tauri\widgetzz.key"
   ```

   (That's for PowerShell, the VS Code terminal. Pick a password when it asks, and remember it.)
   It makes two files: `widgetzz.key` (secret, never share or commit it) and `widgetzz.key.pub` (public).
   Back up `widgetzz.key`: if you lose it, installed copies can't update any more and you'd reinstall by hand.
3. **Put the public key in the app.** Open `widgetzz.key.pub` in Notepad, copy everything, and paste it
   in `src-tauri/tauri.conf.json` in place of `PASTE_YOUR_PUBLIC_KEY_HERE`.
4. **Give GitHub the secret key.** On GitHub, go to the repo → Settings → Secrets and variables → Actions → New repository secret:
   - `TAURI_SIGNING_PRIVATE_KEY`: everything inside `widgetzz.key`
   - `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`: the password from step 2
5. Commit and push.

### Publish a new version

With everything committed, run:

```
npm version minor
git push --follow-tags
```

`npm version` raises the version in `package.json` (0.1.0 → 0.2.0), commits it, and makes the tag `v0.2.0`.
Pushing the tag starts the **Release** workflow (see the repo's Actions tab). After about 10–15 minutes the
new version is on the Releases page. Use `npm version patch` for small fixes (0.2.0 → 0.2.1).

### First install

Download the file ending in `-setup.exe` from the newest Release and run it. Windows SmartScreen will warn
you because the app isn't code-signed (that costs money, and it's only for you): click **More info → Run anyway**.
From then on, updates arrive by themselves.

You can still build an installer on your own PC with `npm run tauri build` (set the `TAURI_SIGNING_PRIVATE_KEY`
environment variable first). It ends up in `src-tauri/target/release/bundle/nsis`.

## Where things live

| Folder | What it is |
| --- | --- |
| `src/app` | The main Widgetzz window (Dashboard and Settings) |
| `src/widgets` | Every widget. Each one has its own folder, like `clock` |
| `src/widgets/registry.ts` | The list of widgets the app knows about |
| `src/widget-host` | The frame every widget window uses (dragging, the remove button) |
| `src/shared` | Saving widget positions and opening widget windows |
| `src-tauri` | The Rust core: tray icon, start with Windows, app icons, updates, app settings |
| `.github/workflows/release.yml` | Builds the installer on GitHub when you push a version tag |

## Make a widget your own

Change `src/widgets/clock/clock.css` while `npm run tauri dev` is running and the clock updates live.
