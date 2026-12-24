/** Plain DOM calls only: these blocks also run outside Obsidian, in an exported page. Text is always set as text. */
export function add<K extends keyof HTMLElementTagNameMap>(parent: HTMLElement, tag: K, cls = "", text = ""): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text) el.textContent = text;
  parent.appendChild(el);
  return el;
}

export function addButton(parent: HTMLElement, cls: string, text: string, onclick: () => void): HTMLButtonElement {
  const button = add(parent, "button", cls, text);
  button.type = "button";
  button.onclick = onclick;
  return button;
}

let last = 0;
/** An id that no other block on the page has. */
export const newId = () => `exr-${++last}`;

export function addPath(parent: HTMLElement, path: string): void {
  const row = add(parent, "div", "exr-path");
  add(row, "code", "", path);
  const button = addButton(row, "exr-copy", "Copy path", async () => {
    try {
      await navigator.clipboard.writeText(path);
      button.textContent = "Copied";
    } catch {
      button.textContent = "Could not copy";
    }
  });
}
