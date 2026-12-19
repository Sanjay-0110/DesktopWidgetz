// Opens and closes the small see-through windows that each widget lives in.
import { WebviewWindow } from "@tauri-apps/api/webviewWindow";
import { PlacedWidget, removePlaced } from "./widgetStore";

export const windowLabel = (id: string) => `widget-${id}`;

export async function openWidgetWindow(widget: PlacedWidget) {
  const label = windowLabel(widget.id);
  if (await WebviewWindow.getByLabel(label)) return; // already open

  new WebviewWindow(label, {
    url: `widget.html?id=${widget.id}&kind=${widget.kind}`,
    title: "Widgetzz widget",
    x: widget.x,
    y: widget.y,
    width: widget.width,
    height: widget.height,
    decorations: false, // no title bar or borders
    transparent: true, // see-through background
    shadow: false,
    skipTaskbar: true, // widgets don't show in the taskbar
    alwaysOnBottom: true, // sits behind your other windows, like part of the desktop
    resizable: false, // size is picked in the Customize panel
    focus: false,
  });
}

export async function closeWidget(id: string) {
  removePlaced(id);
  const window = await WebviewWindow.getByLabel(windowLabel(id));
  await window?.close();
}
