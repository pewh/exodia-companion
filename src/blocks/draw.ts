import { drawCards } from "./cards";
import { type BlockKind, readCards, readMap, readSteps } from "./data";
import { add } from "./dom";
import { drawMap } from "./map";
import { drawSteps } from "./steps";

const DRAW: Record<BlockKind, (parent: HTMLElement, data: unknown) => void> = {
  "repo-steps": (parent, data) => drawSteps(parent, readSteps(data)),
  "repo-map": (parent, data) => drawMap(parent, readMap(data)),
  "repo-cards": (parent, data) => drawCards(parent, readCards(data)),
};
export const KINDS = Object.keys(DRAW) as BlockKind[];

/** Draws a block, or its text with the reason it cannot be drawn. Never throws, so the rest of the note still shows. */
export function drawBlock(kind: BlockKind, parent: HTMLElement, source: string, parse: (s: string) => unknown): void {
  let data: unknown;
  try {
    data = parse(source);
  } catch (e) {
    return broken(parent, source, `This block could not be read: ${firstLine(e)}`);
  }
  const draw = Object.hasOwn(DRAW, kind) ? DRAW[kind] : undefined;
  if (!draw) return broken(parent, source, `Unknown block "${kind}"`);
  try {
    draw(parent, data);
  } catch (e) {
    parent.replaceChildren();
    broken(parent, source, firstLine(e));
  }
}

/** Draws the blocks of an exported page: elements with `data-block` that hold their data as JSON. */
export function drawPage(root: ParentNode): void {
  for (const el of root.querySelectorAll<HTMLElement>("[data-block]")) {
    const source = el.querySelector("script")?.textContent ?? "";
    el.replaceChildren();
    drawBlock(el.dataset.block as BlockKind, el, source, JSON.parse);
  }
}

const firstLine = (e: unknown) => (e instanceof Error ? e.message : String(e)).split("\n")[0]!;

export function broken(parent: HTMLElement, source: string, why: string): void {
  const box = add(parent, "div", "exr exr-broken");
  add(box, "div", "exr-why", why);
  add(box, "pre", "", source);
}
