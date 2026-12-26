import { cover, followFacts } from "./cover";
import type { CoverAction, CoverBoard } from "./data";
import { type Fields, fields, isValue, list, needed, once, readAct, readFlag, type Reading, text, within } from "./read";
import { checkWhen, type Facts, fill, type Known, look, type Value, type When } from "./rules";

const FOLLOW = ["keep", "only", "none"], DOES = ["put", "take", "give"];

export function readCover(board: CoverBoard, r: Reading): void {
  const called = fields(board.called, "The part called", "cover thing");
  for (const name of ["cover", "thing"]) text(called, name, "The part called");
  const spots = fields(board.spots, "The part spots"), covers = fields(board.covers, "The part covers"), states = fields(board.states, "The part states");
  for (const [name, v] of Object.entries(spots)) text(fields(v, `Spot "${name}"`, "name"), "name", `Spot "${name}"`);
  for (const [name, v] of Object.entries(states)) text(fields(v, `State "${name}"`, "say"), "say", `State "${name}"`);
  for (const [name, v] of Object.entries(covers)) {
    const one = fields(v, `Cover "${name}"`);
    text(one, "name", `Cover "${name}"`);
    for (const [property, value] of Object.entries(one)) if (!isValue(value)) throw new Error(`Cover "${name}": ${property} is not a value`);
  }
  const all = Object.values(covers) as Facts[];
  if (!all.length) throw new Error("This board has no covers");
  for (const property of new Set(all.flatMap((c) => Object.keys(c)))) if (!all.every((c) => Object.hasOwn(c, property))) throw new Error(`No property called "${property}" on every cover`);
  const state = (v: unknown) => look(states, String(v), "state");

  for (const [spot, v] of Object.entries(fields(board.start, "The part start"))) {
    look(spots, spot, "spot");
    list(v, `Start "${spot}"`).forEach((id, i, ids) => {
      look(covers, String(id), "cover");
      if (ids.indexOf(id) !== i) throw new Error(`Start "${spot}" names "${id}" twice`);
    });
  }
  for (const [name, v] of Object.entries(fields(board.things, "The part things"))) within(`Thing "${name}"`, () => {
    const one = fields(v, "It", "at cover state");
    look(spots, String(one.at), "spot");
    state(one.state);
    if (one.cover !== "" && !board.start[String(one.at)]?.includes(String(one.cover))) throw new Error(`"${one.cover}" does not cover "${one.at}"`);
  });

  const ids = ["", ...Object.keys(covers)], names = ["", ...all.map((c) => c.name!)], properties = Object.keys(all[0]!).filter((name) => name !== "name");
  const known: Known = {
    cover: ids, spot: ["", ...Object.keys(spots)], thing: ["", ...Object.keys(board.things)], state: ["", ...Object.keys(states)], "cover name": names, twin: names, "spot name": ["", ...Object.values(board.spots).map((s) => s.name)],
    ...Object.fromEntries(properties.filter((name) => typeof all[0]![name] === "string").flatMap((name) => ["cover", "twin"].map((of): [string, Value[]] => [`${of}.${name}`, ["", ...all.map((c) => c[name]!)]]))),
  };
  const begin = cover.start(board);
  once(...Object.keys(cover.facts({ ...board, switches: {} }, begin, {}, true)), "still", "had", "spots", ...Object.keys(board.switches ?? {}));

  const follow = list(board.follow, "The part follow"), facts = followFacts(board, {}, [], { cover: "", state: Object.keys(states)[0] ?? "" });
  follow.forEach((v, i) => within(`Line ${i + 1} of follow`, () => {
    const one = fields(v, "It", "when flag cover state src");
    readFlag(one.flag, r);
    if (!FOLLOW.includes(String(one.cover))) throw new Error(`cover is keep, only or none, not "${one.cover}"`);
    if (one.state !== undefined) state(one.state);
    checkWhen(fields(one.when, "when") as When, facts, known);
  }));
  const last = follow.at(-1) as Fields | undefined;
  if (!last || last.flag !== undefined || Object.keys(last.when as object).length) throw new Error("The last line of follow must hold always");
  if (board.one_left !== undefined) {
    const say = text(fields(board.one_left, "one_left", "say src"), "say", "one_left");
    within("one_left", () => fill(say, { "cover name": "", spots: "" }));
  }

  for (const [name, v] of Object.entries(fields(board.actions, "The part actions"))) {
    const where = `Action "${name}"`, act = fields(v, where, "does state button asks notes src");
    if (!DOES.includes(String(act.does))) throw new Error(`${where} does "${act.does}", and that is not one of ${DOES.join(", ")}`);
    if (act.does === "give" && text(act, "state", where)) within(where, () => state(act.state));
    else if (act.state !== undefined) throw new Error(`${where} gives nothing, so it has no state`);
    readAct(act as unknown as CoverAction, cover.facts(board, begin, { do: name }, true), known, name, r);
  }
}

export function expectCover(board: CoverBoard, want: Fields): void {
  for (const [spot, ids] of Object.entries(fields(want.covers ?? {}, "covers"))) {
    look(board.spots, spot, "spot");
    for (const id of needed(ids, spot)) look(board.covers, String(id), "cover");
  }
  for (const [name, v] of Object.entries(fields(want.has ?? {}, "has"))) {
    look(board.things, name, "thing");
    const one = fields(v, name, "cover state");
    if (one.cover !== undefined && one.cover !== "") look(board.covers, String(one.cover), "cover");
    if (one.state !== undefined) look(board.states, String(one.state), "state");
  }
}
