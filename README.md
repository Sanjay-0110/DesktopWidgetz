# Widgetzz (DesktopWidgetz)

This project is developed out of boring windows desktop.

Free, unlimited desktop widgets for Windows. Built with [Tauri 2](https://v2.tauri.app): a Rust core plus a React and TypeScript front end.

## One-time setup

1. Install [Rust](https://rustup.rs) (choose the default options; it also installs the Microsoft C++ build tools if asked).
2. Install [Node.js](https://nodejs.org) (the LTS version).
3. In this folder, run:

   ```
   npm install
   ```

## Run it

```
npm run tauri dev
```

The first run takes a few minutes while Rust compiles. After that it starts in seconds, and changes to files in `src` show up instantly.

## Build an installer

```
npm run tauri build
```

The installer appears in `src-tauri/target/release/bundle/nsis`.

## Where things live

| Folder | What it is |
| --- | --- |
| `src/app` | The main Widgetzz window (Dashboard and Settings) |
| `src/widgets` | Every widget. Each one has its own folder, like `clock` |
| `src/widgets/registry.ts` | The list of widgets the app knows about |
| `src/widget-host` | The frame every widget window uses (dragging, the remove button) |
| `src/shared` | Saving widget positions and opening widget windows |
| `src-tauri` | The Rust core: tray icon, start with Windows, app settings |

## Make a widget your own

Change `src/widgets/clock/clock.css` while `npm run tauri dev` is running and the clock updates live.
