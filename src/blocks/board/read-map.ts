import type { Expect, MapBoard } from "./data";
import { above, inside, parents } from "./map";
import { fields, list, text, within } from "./read";
import { look } from "./rules";

export function readMap(board: MapBoard): void {
  const ways = fields(board.ways, "The part ways"), boxes = fields(board.boxes, "The part boxes"), box = (id: unknown) => {
    // The rules compare names as they are, so a bare 12 would never be found.
    if (typeof id !== "string") throw new Error(`${id} is not text, so put it in quotes`);
    look(boxes, id, "box");
  };
  box(board.top);
  for (const [name, v] of Object.entries(ways)) text(fields(v, `Way "${name}"`, "say"), "say", `Way "${name}"`);
  for (const [id, v] of Object.entries(boxes)) {
    const where = `Box "${id}"`, one = fields(v, where, "name what in way who say src");
    for (const name of ["name", "what", "who", "say"]) if (["name", "what"].includes(name) || one[name] !== undefined) text(one, name, where);
    if (id === board.top) { if (one.in !== undefined || one.way !== undefined) throw new Error("The top box is in nothing, and has no way"); continue; }
    within(where, () => {
      const ups = [one.in === undefined ? [] : one.in].flat();
      ups.forEach(box);
      if (ups.includes(board.top)) throw new Error("the top box is not in a way, so name a way and leave out in");
      if (one.way !== undefined) look(ways, String(one.way), "way");
    });
    const nowhere = one.in === undefined || (Array.isArray(one.in) && !one.in.length);
    if (nowhere && one.way === undefined) throw new Error(`${where} is in nothing, and names no way`);
    if (!nowhere && one.way !== undefined) throw new Error(`${where} gets its way from the box it is in`);
  }
  for (const id of Object.keys(boxes)) if (parents(board, id).some((up) => above(board, up).has(id))) throw new Error(`Box "${id}" is inside itself`);
  for (const id of Object.keys(boxes)) {
    const names = inside(board, id).map((other) => board.boxes[other]!.name), twice = names.find((name, i) => names.indexOf(name) !== i);
    if (twice) throw new Error(`Two boxes in "${id}" are called "${twice}"`);
  }
  for (const name of Object.keys(ways)) if (!Object.values(board.boxes).some(({ way }) => way === name)) throw new Error(`Way "${name}" has no boxes`);
  list(board.lines, "The part lines").forEach((v, i) => {
    const where = `Line ${i + 1}`, one = fields(v, where, "from to say src");
    text(one, "say", where);
    within(where, () => { box(one.from); box(one.to); });
  });
  for (const [name, v] of Object.entries(fields(board.people ?? {}, "The part people"))) {
    const where = `Person "${name}"`, one = fields(v, where, "say sees can src");
    text(one, "say", where);
    text(one, "can", where);
    if (one.sees !== "all" && !Array.isArray(one.sees)) throw new Error(`${where} sees "${one.sees}", and that is not all or a list`);
    if (Array.isArray(one.sees)) within(where, () => (one.sees as unknown[]).forEach(box));
  }
}

export function expectMap(board: MapBoard, want: Expect): void {
  if (want.at !== undefined && want.at !== "") look(board.boxes, String(want.at), "box");
  if (want.as !== undefined && want.as !== "") look(board.people ?? {}, String(want.as), "person");
  for (const part of ["lit", "hidden"] as const) for (const [id, value] of Object.entries(fields(want[part] ?? {}, part))) {
    look(board.boxes, id, "box");
    if (typeof value !== "boolean") throw new Error(`${id} is not true or false`);
  }
}
