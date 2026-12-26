import { add } from "../dom";
import type { IconName } from "./data";

const SVG = "http://www.w3.org/2000/svg";
/** `fill` parts are solid, the others are lines, and `dash` is a dashed line. */
type Part = [d: string, look?: "fill" | "dash"];
const HEAD = "M12 3.5a4.5 4.5 0 1 1 0 9 4.500 4.500 0 1 1 0-9z";

const PARTS: Record<IconName | "undo" | "again" | "clock" | "yes" | "no" | "wait" | "star" | "unseen", Part[]> = {
  team: [["M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM2.500 20c0-4 2.800-6 6.500-6s6.500 2 6.500 6zM16.500 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM16.500 13c3.300 0 5.500 1.800 5.500 5.500h-5z", "fill"]],
  person: [[HEAD, "fill"], ["M3.500 21c0-5 3.500-7 8.500-7s8.500 2 8.500 7z", "fill"]],
  free: [[HEAD, "dash"], ["M4 20.500c0-4.500 3-6.500 8-6.500s8 2 8 6.500z", "dash"]],
  shop: [["M3 10 5 4h14l2 6v1.500H3z", "fill"], ["M5 13h14v8h-4v-5h-4v5H5z", "fill"]],
  "shop-outline": [["M4 10.500 6 5h12l2 5.500z"], ["M6 10.500V20h12v-9.500M11 20v-5h4v5"]],
  leaf: [["M5 19C4 9 11 4 20 4c0 9-4 15-13 14l-1 3z", "fill"]],
  pin: [["M12 2a7 7 0 0 1 7 7c0 5-7 13-7 13S5 14 5 9a7 7 0 0 1 7-7z", "fill"]],
  "pin-outline": [["M12 3a6 6 0 0 1 6 6c0 4.500-6 11.500-6 11.500S6 13.500 6 9a6 6 0 0 1 6-6z"], ["M12 7.500a1.500 1.500 0 1 1 0 3 1.500 1.500 0 1 1 0-3z"]],
  tent: [["M12 4 21 20h-6l-3-6-3 6H3z", "fill"]],
  undo: [["M8 5 4 9l4 4M4 9h10a5 5 0 0 1 0 10H9"]],
  again: [["M19 12a7 7 0 1 1-2-5l2 2M19 4v5h-5"]],
  clock: [["M12 3a9 9 0 1 1 0 18 9 9 0 1 1 0-18zM12 7v5l3.500 2"]],
  yes: [["M5 12.500 10 17.500 19 7"]],
  no: [["M6 6 18 18M18 6 6 18"]],
  star: [["M12 3l2.600 5.900 6.400.7-4.800 4.300 1.300 6.300L12 17l-5.500 3.200 1.300-6.300L3 9.600l6.400-.7z", "fill"]],
  unseen: [["M3 12s3.500-6 9-6 9 6 9 6-3.500 6-9 6-9-6-9-6zM12 9.500a2.500 2.500 0 1 1 0 5 2.500 2.500 0 1 1 0-5zM4 4l16 16"]],
  wait: [["M12 9a3 3 0 1 1 0 6 3 3 0 1 1 0-6z"]],
};

/** A small picture. Without a label it is only decoration. */
export function icon(parent: HTMLElement, name: keyof typeof PARTS, label = ""): void {
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("class", "exr-icon");
  svg.setAttribute("data-icon", name);
  if (label) { svg.setAttribute("role", "img"); svg.setAttribute("aria-label", label); }
  else svg.setAttribute("aria-hidden", "true");
  for (const [d, look] of PARTS[name]) {
    const path = document.createElementNS(SVG, "path");
    path.setAttribute("d", d);
    if (look) path.setAttribute("class", `is-${look}`);
    svg.appendChild(path);
  }
  parent.appendChild(svg);
}

/** The places of a container: a person for each one taken, a dashed one for each free one. */
export function seats(parent: HTMLElement, people: number, places: number): void {
  const row = add(parent, "div", "exr-seats");
  row.setAttribute("role", "img");
  row.setAttribute("aria-label", `${people} of ${places} places taken`);
  if (Math.max(places, people) > 10) { icon(row, "person"); add(row, "span", "", `${people} / ${places}`); }
  else for (let i = 0; i < Math.max(places, people); i++) icon(row, i < people ? "person" : "free");
}
