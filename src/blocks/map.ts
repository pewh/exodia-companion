import type { Part, RepoMap } from "./data";
import { add, addButton, addPath } from "./dom";

/** Parts in layers. The open part marks the parts it is connected to, which works on a phone where lines would not. */
export function drawMap(parent: HTMLElement, { title, layers }: RepoMap): void {
  const box = add(parent, "div", "exr");
  if (title) add(box, "div", "exr-title", title);
  const parts = new Map<string, Part>(), buttons = new Map<string, HTMLButtonElement>();
  for (const layer of layers) {
    const row = add(box, "div", "exr-layer");
    add(row, "div", "exr-layer-name", layer.name);
    const list = add(row, "div", "exr-parts");
    for (const part of layer.parts) {
      parts.set(part.id, part);
      buttons.set(part.id, addButton(list, "exr-part", part.name, () => show(open === part.id ? "" : part.id)));
    }
  }
  const panel = add(box, "div", "exr-panel");
  panel.setAttribute("aria-live", "polite");
  let open = "";

  function show(id: string): void {
    open = id;
    const part = parts.get(id), uses = part?.uses ?? [];
    const usedBy = part ? [...parts.values()].filter((p) => p.uses?.includes(id)).map((p) => p.id) : [];
    for (const [other, button] of buttons) {
      button.setAttribute("aria-pressed", String(other === id));
      button.classList.toggle("is-open", other === id);
      button.classList.toggle("is-near", other !== id && (uses.includes(other) || usedBy.includes(other)));
    }
    panel.replaceChildren();
    if (!part) return void add(panel, "div", "exr-hint", "Tap a part to see what it does.");
    add(panel, "div", "exr-title", part.name);
    add(panel, "div", "exr-text", part.text);
    links("Uses", uses);
    links("Used by", usedBy);
    if (part.folder) addPath(panel, part.folder);
  }

  function links(label: string, ids: string[]): void {
    if (!ids.length) return;
    const row = add(panel, "div", "exr-links");
    add(row, "span", "exr-label", label);
    for (const id of ids) addButton(row, "exr-link", parts.get(id)!.name, () => { show(id); buttons.get(id)!.focus(); });
  }
  show("");
}
