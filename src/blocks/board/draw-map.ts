import { add, addButton } from "../dom";
import type { MapBoard } from "./data";
import { choice, type Frame } from "./frame";
import { icon } from "./icons";
import { about, above, hidden, inside, joined, lit, parents, type MapState } from "./map";

/** Boxes in boxes, with a column for each way to look at them. What is open belongs to the drawing, so undo leaves it alone. */
export function drawMap({ body, next, send, redraw, state, onDraw }: Frame, board: MapBoard): void {
  const tree = add(body, "div", "exr-map"), now = () => state() as MapState, open = (id: string) => next[`open ${id}`] === true;

  function tap(id: string): void {
    if (now().at === id) { next[`open ${id}`] = !open(id); return redraw(); }
    // A box can be in two columns, and the reader has to see it in both. The same for a box that a line joins to it, which stays closed itself.
    for (const up of above(board, id, ...joined(board, id).flatMap((other) => parents(board, other)))) next[`open ${up}`] = true;
    send({ do: "look", box: id });
  }

  function paintBox(parent: HTMLElement, id: string, up: string): void {
    const { name } = board.boxes[id]!, on = lit(board, now().at).has(id), gone = hidden(board, now().as).has(id), things = id === board.top ? [] : inside(board, id);
    const box = add(parent, "div", `exr-node${on ? " is-lit" : ""}${gone ? " is-gone" : ""}`), button = addButton(box, "exr-name", "", () => tap(id));
    button.dataset.copy = `${up} ${id}`;
    button.setAttribute("aria-label", `${name}${up ? ` in ${board.boxes[up]!.name}` : ""}${on ? ", lit" : ""}${gone ? ", cannot see" : ""}`);
    button.setAttribute("aria-pressed", String(now().at === id));
    if (things.length) button.setAttribute("aria-expanded", String(open(id)));
    if (gone) icon(button, "unseen");
    if (on) add(button, "span", "exr-dot");
    add(button, "span", "", name);
    add(button, "span", "exr-small", about(board.boxes[id]!));
    if (!things.length || !open(id)) return;
    const floor = add(box, "div", "exr-nodes");
    things.forEach((other) => paintBox(floor, other, id));
  }

  const paintPeople = board.people && choice(add(body, "div", "exr-who"), "I am", ["", ...Object.keys(board.people)], () => now().as, (person) => { if (person !== now().as) send({ do: "as", person }); }, (person) => (person ? board.people![String(person)]!.say : "Everybody"));
  onDraw(() => {
    const had = document.activeElement as HTMLElement | null, copy = had && tree.contains(had) ? had.dataset.copy : undefined;
    tree.replaceChildren();
    paintBox(tree, board.top, "");
    const ways = add(tree, "div", "exr-ways");
    for (const [name, { say }] of Object.entries(board.ways)) {
      const way = add(ways, "div", "exr-way");
      add(way, "div", "exr-say", say);
      inside(board, board.top).filter((id) => board.boxes[id]!.way === name).forEach((id) => paintBox(way, id, board.top));
    }
    // The other copy has the same name, so the keyboard goes back by place and not by name.
    if (copy) [...tree.querySelectorAll<HTMLElement>("button")].find((b) => b.dataset.copy === copy)?.focus({ preventScroll: true });
    paintPeople?.();
  });
}
