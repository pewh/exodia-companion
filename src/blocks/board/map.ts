import type { MapBoard, MapBox } from "./data";
import type { Kind } from "./kind";
import { onlyKnown } from "./kind";
import { look } from "./rules";

/** The chosen box and the chosen person, "" for none. */
export interface MapState { at: string; as: string }

/** The boxes that a box is in. The first level is in the top box. */
export const parents = (board: MapBoard, id: string): string[] => (id === board.top ? [] : board.boxes[id]!.in === undefined ? [board.top] : [board.boxes[id]!.in!].flat());
export const inside = (board: MapBoard, id: string): string[] => Object.keys(board.boxes).filter((other) => parents(board, other).includes(id));

/** These boxes, and what `next` gives for each of them, and so on. */
function all(from: string[], next: (id: string) => string[]): Set<string> {
  const found = new Set(from);
  // A set also goes through what is added on the way.
  for (const id of found) next(id).forEach((other) => found.add(other));
  return found;
}
export const above = (board: MapBoard, ...from: string[]) => all(from, (id) => parents(board, id));
const below = (board: MapBoard, ...from: string[]) => all(from, (id) => inside(board, id));

/** What a line joins to this box. */
export const joined = (board: MapBoard, at: string): string[] => (board.lines ?? []).flatMap(({ from, to }) => (from === at ? [to] : to === at ? [from] : []));

/** The box, everything above it, everything inside it, and what a line joins to it. */
export function lit(board: MapBoard, at: string): Set<string> {
  if (!at) return new Set();
  return new Set([...above(board, at), ...below(board, at), ...joined(board, at)]);
}

/** What this person cannot see: all but their boxes, what is inside those, and what is above that. */
export function hidden(board: MapBoard, as: string): Set<string> {
  const sees = as ? board.people![as]!.sees : "all", seen = sees === "all" ? undefined : above(board, ...below(board, ...sees));
  return new Set(Object.keys(board.boxes).filter((id) => seen && !seen.has(id)));
}

export const about = ({ what, who }: MapBox) => (who ? `${what}, ${who}` : what);

/** Boxes in boxes, from more than one side. Nothing is refused: a look tells what a box is. */
export const map: Kind<MapBoard, MapState> = {
  start: () => ({ at: "", as: "" }),
  facts: () => ({}),
  act(board, state, action) {
    const said = { ok: true, unknown: false, nothing: false, problems: [], button: "" };
    if (action.do === "look") {
      onlyKnown(action, ["do", "box"]);
      const id = String(action.box), box = look(board.boxes, id, "box"), next = { ...state, at: id };
      const lines = [box.say, ...(board.lines ?? []).filter(({ from, to }) => from === id || to === id).map(({ say }) => say), hidden(board, state.as).has(id) && `${board.people![state.as]!.say} cannot see this`];
      return { ...said, title: box.name, note: about(box), lines: lines.filter((line) => !!line) as string[], state: next };
    }
    if (action.do !== "as") throw new Error(`No action called "${action.do}"`);
    onlyKnown(action, ["do", "person"]);
    const id = String(action.person), person = id ? look(board.people ?? {}, id, "person") : undefined;
    return { ...said, title: person?.say ?? "Everybody", note: person?.can ?? "", state: { ...state, as: id },
      lines: hidden(board, id).has(state.at) ? [`${person!.say} cannot see ${board.boxes[state.at]!.name}`] : [] };
  },
  got(board, state, want) {
    const which = (names: Record<string, boolean>, set: Set<string>) => Object.fromEntries(Object.keys(names).map((id) => [id, set.has(id)]));
    return { at: state.at, as: state.as, ...(want.lit && { lit: which(want.lit, lit(board, state.at)) }), ...(want.hidden && { hidden: which(want.hidden, hidden(board, state.as)) }) };
  },
};
