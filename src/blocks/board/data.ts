import { startOf } from "./checks";
import { settled } from "./kind";
import { mayDo, path } from "./path";
import { counted, daysOf, known as properties, places } from "./places";
import { bothSides, type Fields, fields, isFields, isValue, list, needed, once, readAct, readFlag, type Reading, text, truth, whole, within } from "./read";
import { expectCover, readCover } from "./read-cover";
import { expectDays, readDays } from "./read-days";
import { expectMap, readMap } from "./read-map";
import { expectPick, readPick } from "./read-pick";
import { expectSums, readSums } from "./read-sums";
import { type Add, type Asks, type ByFlag, checkValue, checkWhen, type Facts, fill, type Known, look, type Refusal, side, type Value, type When } from "./rules";

export interface Note { when: When; flag?: "if-on" | "if-off"; say: string; nothing?: boolean; title?: string; src?: ByFlag<string> }
/** `do`, `by`, `anyway`, and the inputs and switches of the board. */
export type Action = Record<string, Value>;
export interface Expect { ok?: boolean; nothing?: boolean; shorts?: string[]; button?: string; today?: number; at?: string; as?: string; lit?: Record<string, boolean>; hidden?: Record<string, boolean>; kept?: Facts; set?: Facts; gives?: Facts;
  holds?: { thing: string; in: string; day: number; label?: string }[]; limit?: Record<string, number>; owner?: Record<string, string>; stays?: { day: number; in: string; state?: string }[]; covers?: Record<string, string[]>; has?: Record<string, { cover?: string; state?: string }>; wins?: Record<string, string>; rule?: Record<string, string>; shown?: { in: string; day: number; say?: string; number?: number }[];
}
export interface Example { flag?: "if-on" | "if-off"; do: Action[]; then: Expect; src?: ByFlag<string> }
/** `when`: it is only shown if this holds. */
export interface Input { say: string; start: Value; choices?: Value[]; min?: number; max?: number; step?: number; unit?: string; when?: When }

export interface AnyBoard {
  title: string; flag?: string; note?: string; refusals: Record<string, Refusal>;
  switches?: Record<string, { say: string; start: boolean }>; goals?: { say: string; reach: Expect }[]; examples: Example[];
}
export interface ChecksBoard extends AnyBoard { kind: "checks"; inputs: Record<string, Input>; asks: ByFlag<Asks>; notes?: Note[]; button?: ByFlag<string> }
/** `at`: a fact, and from where on it counts for this rung. A text names another fact. */
export interface Rung { name: string; at: Record<string, number | string>; gives?: Record<string, number> }
/** One step of a sum, with one of the ways to work it out. It may only name inputs, switches and earlier steps.
 * `when`: the line is only drawn if this holds. It is always worked out. `divide` and `percent` take names in this order, and `percent` takes so many percent of the first.
 * `first`: the first line that holds; a text names a fact. `none`: the word when no rung is reached. `adds` and `highest`: a ladder, and the name of what its rungs give. */
export interface Sum {
  name: string; say?: string; unit?: string; when?: When; round?: "up" | "down"; src?: ByFlag<string>;
  plus?: string[]; minus?: string[]; divide?: [string, string]; percent?: [string, string | number];
  first?: { when: When; is?: number | string; text?: string; bad?: boolean }[]; ladder?: Rung[]; none?: string; adds?: [string, string]; highest?: [string, string];
}
export interface SumsBoard extends AnyBoard { kind: "sums"; inputs: Record<string, Input>; steps: Sum[]; asks?: ByFlag<Asks>; notes?: Note[]; button?: ByFlag<string> }
/** The day that is so many days after today. */
export interface InDays { in_days: number }
/** `asks_for`: names of inputs. One that is also in `keeps` stays known after the step, any other only counts for this step.
 * `by`: one or more people may do it. With `days` nobody has to be chosen: 0 is something that just happens. */
export interface PathAction {
  by: string | string[]; only?: When; asks_for?: string[]; days?: number | "next stop"; asks?: ByFlag<Asks>; notes?: Note[]; button?: ByFlag<string>; src?: ByFlag<string>;
  to: { when: When; flag?: "if-on" | "if-off"; state?: string; set?: Record<string, Value | InDays | Add>; src?: ByFlag<string> }[];
}
/** `aside` states are drawn on a second row. `days_until` names a fact that counts the days from today to a kept day.
 * With a `calendar`, today starts at `start`, and an action with "next stop" goes to the first stop after today.
 * `own_steps`: only the buttons of the person who is chosen are there.
 * `show`: the kept values that are drawn, always and in this way. `of` makes dots, `boxes` a box for each value, `good` a card that is ticked at that value. */
export interface PathBoard extends AnyBoard {
  kind: "path"; own_steps?: boolean; start: string; states: { name: string; say: string; aside?: boolean }[]; keeps: Facts; inputs?: Record<string, Input>;
  calendar?: { start: number; stops: { day: number; say: string }[] }; days_until?: Record<string, string>; actions: Record<string, PathAction>;
  show?: Record<string, { say?: string; of?: number; boxes?: Value[]; good?: Value; reached?: string }>;
}
/** Counts the things with these properties, or how many different values of one property they have. `label` is a property too. */
export interface Counter { of: Facts; distinct?: string }
export const ICONS = ["person", "free", "shop", "shop-outline", "leaf", "tent", "pin", "pin-outline", "team"] as const;
export type IconName = (typeof ICONS)[number];
/** Every day is drawn, so there is a limit. */
const MOST_DAYS = 366;
const DOES = ["add", "move", "remove", "label", "limit", "owner"] as const, COUNTS = ["day", "today"] as const;
export interface PlacesAction {
  does: (typeof DOES)[number]; counts?: (typeof COUNTS)[number]; words?: Record<string, string>; with_planned?: ByFlag<boolean>;
  button?: ByFlag<string>; asks?: ByFlag<Asks>; notes?: Note[]; src?: ByFlag<string>;
}
/** `called`: the words for one thing and for one of the people, such as "Tin" and "Guest", and `nobody` for no owner. Without `days`, every action counts at once.
 * `label_first`: false if a thing gets its label only after it has a place. `owners`: who a container can belong to. `is`: what a refusal needs to know of a container.
 * A container with a `limit` and no `people` is filled by its things. In an action, `with_planned` gives the new owner also to every container that shares a thing with this one, on whatever day. */
export interface PlacesBoard extends AnyBoard {
  kind: "places"; called: { thing: string; person?: string; owner?: string; owner_icon?: IconName; nobody?: string }; days?: { today: number; last: number }; owners?: Record<string, Facts>;
  containers: Record<string, { name: string; people?: number; limit?: number; owner?: string; is?: Facts }>;
  things: Record<string, Facts>; labels: Record<string, { icon: IconName }>; start: { thing: string; in: string; label: string }[];
  counts?: Record<string, Counter>; shows?: { when: When; flag?: "if-on" | "if-off"; say: string; number?: number; src?: ByFlag<string> }[];
  group_by?: string; label_first?: boolean; actions: Record<string, PlacesAction>;
}
/** From one day to another, both included. */
export interface Stay { in: string; from: number; to: number; state: string }
/** `old`: the stay that moves ends the day before the new one starts, or it is dropped. */
export interface DaysAction {
  asks?: ByFlag<Asks>; notes?: Note[]; button?: ByFlag<string>; src?: ByFlag<string>;
  to: { when: When; flag?: "if-on" | "if-off"; old: "end" | "drop"; old_state?: string; state: string; src?: ByFlag<string> }[];
}
/** `after`: the name of the one day that follows the month, and in a state, that it is a plan for that day. In the `night` before a day, each stay gets the state of the first line that holds. */
export interface DaysBoard extends AnyBoard {
  kind: "days"; month: { today: number; last: number; after: string }; lanes: Record<string, { name: string }>;
  states: Record<string, { say: string; active?: boolean; waits?: boolean; after?: boolean }>; start: Stay[]; actions: Record<string, DaysAction>;
  night: { notes?: Note[]; src?: ByFlag<string>; to: { when: When; flag?: "if-on" | "if-off"; state?: string; src?: ByFlag<string> }[] };
}
/** `give` hands one thing to a cover, and it gets this state. */
export interface CoverAction { does: "put" | "take" | "give"; state?: string; asks?: ByFlag<Asks>; notes?: Note[]; button?: ByFlag<string>; src?: ByFlag<string> }
/** A spot has any number of covers, and each thing on it has one of them or none. After a change, the first line of `follow` that holds decides for each thing there.
 * `one_left`: if one cover is left in all, it gets every empty spot. */
export interface CoverBoard extends AnyBoard {
  kind: "cover"; called: { cover: string; thing: string }; spots: Record<string, { name: string }>; covers: Record<string, Facts>;
  things: Record<string, { at: string; cover: string; state: string }>; states: Record<string, { say: string }>; start: Record<string, string[]>;
  follow: { when: When; flag?: "if-on" | "if-off"; cover: "keep" | "only" | "none"; state?: string; src?: ByFlag<string> }[];
  one_left?: { say: string; src?: ByFlag<string> }; actions: Record<string, CoverAction>;
}
/** `facts`: what it is about. `sets`: the value it gives to one or more fields. */
export interface Rule { facts: Facts; sets: Facts; replace?: boolean; state: string }
/** `add` makes a rule from the inputs: `field` and `value` say what it sets, `replace` if it replaces, and `set` gives the facts that the form does not ask for. */
export interface PickAction {
  does: "add" | "state"; asks?: ByFlag<Asks>; notes?: Note[]; button?: ByFlag<string>; src?: ByFlag<string>;
  to: { when: When; flag?: "if-on" | "if-off"; set?: Facts; state: string; src?: ByFlag<string> }[];
}
/** `ranks`: best first. In `states`, `wins` is whether a rule can win, and `holds` whether it blocks another one with the `same` facts. */
export interface PickBoard extends AnyBoard {
  kind: "pick"; subject: { name: string; shows: Record<string, string> }; fields: Record<string, { say: string }>;
  states: Record<string, { say: string; wins: boolean; holds: boolean }>; ranks: { say: string; when: When; src?: ByFlag<string> }[];
  same: string[]; rules: Record<string, Rule>; inputs: Record<string, Input>; actions: Record<string, PickAction>;
}
/** `in`: the box or boxes that it is in. A box of the first level has a `way` instead: the column it stands in. `what`: what sort of box it is. */
export interface MapBox { name: string; what: string; in?: string | string[]; way?: string; who?: string; say?: string; src?: string }
/** Boxes in boxes, to look at from more than one side. `lines` join boxes that are not in each other. `people`: whose eyes the reader can borrow, and what these people can do. Nothing is refused here. */
export interface MapBoard extends AnyBoard {
  kind: "map"; top: string; ways: Record<string, { say: string }>; boxes: Record<string, MapBox>; lines?: { from: string; to: string; say: string; src?: string }[];
  people?: Record<string, { say: string; sees: "all" | string[]; can: string; src?: string }>;
}
export type Board = ChecksBoard | SumsBoard | PathBoard | PlacesBoard | DaysBoard | CoverBoard | PickBoard | MapBoard;

const EXPECT: Record<Board["kind"], string> = { checks: "ok nothing shorts button set", sums: "ok nothing shorts button set gives", path: "ok nothing shorts button at kept today", places: "ok nothing shorts button holds limit owner shown",
  days: "ok nothing shorts button stays today", cover: "ok nothing shorts button covers has", pick: "ok nothing shorts button wins rule", map: "at as lit hidden" };
const TOP = "kind title flag note refusals switches goals examples";
const FIELDS: Record<Board["kind"], string> = { checks: `${TOP} inputs asks notes button`, sums: `${TOP} inputs steps asks notes button`, path: `${TOP} own_steps start states keeps inputs calendar days_until actions show`,
  places: `${TOP} called days owners containers things labels start counts shows group_by label_first actions`, days: `${TOP} month lanes states start actions night`,
  cover: `${TOP} called spots covers things states start follow one_left actions`, pick: `${TOP} subject fields states ranks same rules inputs actions`, map: "kind title note goals examples top ways boxes lines people" };

/** Turns the data of a block into a board. Every name in it is checked here, so a mistake shows before the first tap. */
export function readBoard(data: unknown): Board {
  if (!isFields(data) || !("kind" in data)) throw new Error("This is not a board");
  if (!Object.hasOwn(FIELDS, String(data.kind))) throw new Error(`This block needs a newer Exodia Companion: it does not know boards of the kind "${data.kind}"`);
  const board = data as unknown as Board, r: Reading = { board, hasFlag: !!data.flag, asked: new Set() };
  fields(data, "This board", FIELDS[board.kind]);
  for (const name of Object.keys(data)) if (data[name] === null) throw new Error(`The part ${name} is empty`);
  for (const name of ["title", "flag", "note"]) if (name === "title" || data[name] !== undefined) text(data, name, "This board");
  for (const [name, v] of Object.entries(board.kind === "map" ? {} : fields(board.refusals, "The part refusals"))) {
    const where = `Refusal "${name}"`, one = fields(v, where, "when short text quote pass skip unknown leaves only src");
    if (one.only !== undefined && !Object.keys(fields(one.only, `${where}: only`)).length) throw new Error(`${where}: only is empty`);
    for (const part of ["when", "short", "text", "quote"]) bothSides(one[part], where, r);
    if (one.when === undefined) throw new Error(`${where} has no when`);
    if (settled(board)) text(one, "pass", where);
    for (const part of ["skip", "unknown"]) truth(one, part, where);
    if (one.leaves !== undefined) within(where, () => {
      if (board.kind !== "path") throw new Error("only a path board can have leaves");
      const left = Object.entries(fields(one.leaves, "leaves")), kept = fields(board.keeps ?? {}, "The part keeps");
      if (!left.length) throw new Error("leaves is empty");
      for (const [name, value] of left) readKept(name, value, look(kept, name, "kept value") as Value, "add");
    });
  }
  for (const [name, v] of Object.entries(fields(board.switches ?? {}, "The part switches"))) {
    const where = `Switch "${name}"`, one = fields(v, where, "say start");
    text(one, "say", where);
    if (typeof one.start !== "boolean") throw new Error(`${where} does not start with true or false`);
  }
  for (const [name, v] of Object.entries(!("inputs" in board) ? {} : fields(board.inputs ?? {}, "The part inputs"))) readInput(v, `Input "${name}"`);
  if (board.kind !== "checks" && board.kind !== "sums" && board.kind !== "map") for (const [name, v] of Object.entries(fields(board.actions, "The part actions"))) {
    // The kinds look at all lines together, so these must have the right form first.
    const where = `Action "${name}"`, lines = list(fields(v, where).to, where);
    if (["days", "pick"].includes(board.kind) && !lines.length) throw new Error(`${where} has no to`);
    for (const t of lines) within(where, () => {
      const when = fields(fields(t, "A line of to").when, "when"), empty = Object.keys(when).find((fact) => when[fact] === null);
      if (empty) throw new Error(`${empty} has an empty test`);
    });
  }
  if (board.kind === "checks") readChecks(board, r);
  else if (board.kind === "sums") readSums(board, r, knownInputs(board.inputs));
  else if (board.kind === "path") readPath(board, r);
  else if (board.kind === "places") readPlaces(board, r);
  else if (board.kind === "days") readDays(board, r);
  else if (board.kind === "cover") readCover(board, r);
  else if (board.kind === "pick") readPick(board, r);
  else readMap(board);
  for (const name of Object.keys(board.refusals ?? {})) if (!r.asked.has(name)) throw new Error(`Refusal "${name}" is never asked`);
  list(board.goals, "The part goals").forEach((g, i) => {
    const where = `Goal ${i + 1}`, goal = fields(g, where, "say reach");
    text(goal, "say", where);
    readExpect(goal.reach, where, board);
  });
  if (!list(board.examples, "The part examples").length) throw new Error("This board has no examples");
  board.examples.forEach((e, i) => {
    const where = `Example ${i + 1}`, one = fields(e, where, "flag do then src");
    within(where, () => readFlag(one.flag, r));
    if (one.do === undefined) throw new Error(`${where} has no do`);
    list(one.do, where).forEach((a) => fields(a, where));
    readExpect(one.then, where, board);
  });
  return board;
}

function readExpect(v: unknown, where: string, board: Board): void {
  const want = fields(v ?? {}, where, EXPECT[board.kind]);
  if (!Object.keys(want).length) throw new Error(`${where} expects nothing`);
  within(where, () => {
    for (const name of ["ok", "nothing"]) if (want[name] !== undefined && typeof want[name] !== "boolean") throw new Error(`${name} is not true or false`);
    list(want.shorts, "shorts");
    if (want.today !== undefined) whole(want.today, "today");
    if (board.kind === "checks") {
      const start = startOf(board);
      for (const [name, value] of Object.entries(fields(want.set ?? {}, "set"))) checkValue(name, value, look(start, name, "input"), knownInputs(board.inputs));
    } else if (board.kind === "sums") expectSums(board, want, knownInputs(board.inputs));
    else if (board.kind === "path") {
      if (want.at !== undefined && want.at !== "") look(Object.fromEntries(board.states.map((s) => [s.name, s])), String(want.at), "state");
      for (const [name, value] of Object.entries(fields(want.kept ?? {}, "kept"))) checkValue(name, value, look(board.keeps ?? {}, name, "kept value"), knownPath(board));
    } else if (board.kind === "days") expectDays(board, want);
    else if (board.kind === "cover") expectCover(board, want);
    else if (board.kind === "pick") expectPick(board, want);
    else if (board.kind === "map") expectMap(board, want);
    else {
      for (const name of Object.keys(fields(want.limit ?? {}, "limit"))) look(board.containers, name, "container");
      for (const [name, owner] of Object.entries(fields(want.owner ?? {}, "owner"))) { look(board.containers, name, "container"); if (owner !== "") look(board.owners ?? {}, String(owner), "owner"); }
      for (const row of [...list(want.holds, "holds").map((h) => fields(h, "A line of holds", "thing in day label")), ...list(want.shown, "shown").map((s) => fields(s, "A line of shown", "in day say number"))]) {
        if ("thing" in row) look(board.things, String(row.thing), "thing");
        if (row.in !== undefined && row.in !== "") look(board.containers, String(row.in), "container");
        if (row.label !== undefined && row.label !== "") look(board.labels, String(row.label), "label");
        if (!(Number(row.day) >= 1 && Number(row.day) <= daysOf(board).last)) throw new Error(`There is no day ${row.day}`);
      }
    }
  });
}

const knownInputs = (inputs: Record<string, Input> = {}): Known =>
  Object.fromEntries(Object.entries(inputs).filter(([, { choices }]) => choices).map(([name, { choices }]) => [name, choices!]));

/** A value for something that is kept: the value itself, or one of these forms of a number. */
function readKept(name: string, value: unknown, have: Value, forms: string): void {
  if (!isFields(value)) return checkValue(name, value, have, {});
  const form = Object.keys(fields(value, name, forms));
  if (form.length !== 1) throw new Error(`${name} has ${form.length ? "more than one" : "none"} of ${forms.split(" ").join(" and ")}`);
  if (typeof have !== "number") throw new Error(`${name} is not a number`);
  whole(value[form[0]!], form[0]!, form[0] === "add" ? 1 : 0);
}

/** What the facts of a path board can be: its states, its people, and every text that a kept value ever gets. */
function knownPath(board: PathBoard): Known {
  const actions = Object.values(board.actions), people = actions.flatMap((a) => a.by), may = actions.map((a) => mayDo(a)), inputs = knownInputs(board.inputs);
  const sets = [...actions.flatMap((a) => (a.to ?? []).map(({ set }) => set)), ...Object.values(board.refusals ?? {}).map(({ leaves }) => leaves)];
  const kept = Object.entries(board.keeps ?? {}).filter(([, start]) => typeof start === "string")
    .map(([name, start]) => [name, [start, ...(inputs[name] ?? []), ...sets.flatMap((set) => (set && Object.hasOwn(set, name) ? [set[name] as Value] : []))]]);
  const only = Object.fromEntries(Object.entries(inputs).filter(([name]) => !Object.hasOwn(board.keeps ?? {}, name)));
  return { ...only, state: ["", ...board.states.map((s) => s.name)], by: people, may, ...Object.fromEntries(kept) };
}

function knownPlaces({ things, containers, labels, owners = {} }: PlacesBoard): Known {
  const ids = ["", ...Object.keys(containers)], names = ["", ...Object.values(containers).map((c) => c.name)];
  const who = ["", ...Object.keys(owners)];
  return { ...properties("thing", Object.values(things)), ...properties("in", Object.values(containers).map(({ is = {} }) => is)), ...properties("owner", Object.values(owners)), owner: who, "from owner": who, "new owner": who,
    thing: ["", ...Object.keys(things)], label: ["", ...Object.keys(labels)], to: ids, from: ids, "from day": ids, name: names, "from name": names };
}

function readInput(v: unknown, where: string): void {
  const one = fields(v, where, "say start choices min max step unit when");
  text(one, "say", where);
  list(one.choices, where);
  if (!isValue(one.start)) throw new Error(`${where} has no start`);
  if (typeof one.start === "number" && !one.choices && !(typeof one.min === "number" && typeof one.max === "number" && one.min < one.max))
    throw new Error(`${where} needs a min and a max`);
  if (typeof one.start === "number" && !one.choices && (one.start < Number(one.min) || one.start > Number(one.max))) throw new Error(`${where} does not start between its min and max`);
  if (typeof one.start === "string" && !list(one.choices, where).includes(one.start)) throw new Error(`${where} does not start with one of its choices`);
}

function readChecks(board: ChecksBoard, r: Reading): void {
  once(...Object.keys(board.inputs ?? {}), ...Object.keys(board.switches ?? {}));
  if (!Object.keys(board.inputs ?? {}).length) throw new Error("This board has no inputs");
  bothSides(board.button, "The button", r);
  const facts = startOf(board), known = knownInputs(board.inputs);
  for (const [name, { when }] of Object.entries(board.inputs)) if (when) within(`Input "${name}"`, () => checkWhen(when, facts, known));
  readAct(board, facts, known, "", r);
}

function readPath(board: PathBoard, r: Reading): void {
  truth(board as unknown as Fields, "own_steps", "This board");
  const states = needed(board.states, "states").map((s, i) => {
    const where = `State ${i + 1}`, one = fields(s, where, "name say aside");
    truth(one, "aside", where);
    text(one, "say", where);
    return text(one, "name", where);
  });
  const same = states.find((name, i) => states.indexOf(name) !== i);
  if (same !== undefined) throw new Error(`Two states are called "${same}"`);
  const state = (name: unknown) => { if (name !== "" && !states.includes(String(name))) throw new Error(`No state called "${name}"`); };
  state(board.start);
  const kept = fields(board.keeps ?? {}, "The part keeps"), days = fields(board.days_until ?? {}, "The part days_until");
  for (const [name, v] of Object.entries(board.show === undefined ? {} : fields(board.show, "The part show"))) {
    const where = `show "${name}"`, line = fields(v, where, "say of boxes good reached"), start = look(kept, name, "kept value") as Value;
    if ([line.of, line.boxes, line.good, line.reached].filter((way) => way !== undefined).length > 1) throw new Error(`${where}: only one of of, boxes, good and reached`);
    if (line.reached !== undefined) {
      text(line, "reached", where);
      if (!Object.values(days).includes(name)) throw new Error(`${where}: reached is only for a day of days_until`);
    }
    if (line.say !== undefined) fill(text(line, "say", where), kept as Facts);
    const dots = line.of as number;
    if (dots !== undefined && (typeof start !== "number" || !Number.isInteger(dots) || dots < 1 || dots > 20)) throw new Error(`${where}: of is a count of dots, from 1 to 20, for a number`);
    if (line.boxes !== undefined && (!Array.isArray(line.boxes) || !line.boxes.length)) throw new Error(`${where}: boxes is a list of values`);
    for (const value of (line.boxes as Value[] | undefined) ?? []) checkValue(name, value, start, knownPath(board));
    // Some cards never get their tick, and that is what they show. The value must be one that a card can get.
    if (line.good === undefined) continue;
    const gets = Object.entries(board.show as Record<string, { good?: Value }>).some(([other, its]) => {
      if (its?.good !== line.good) return false;
      try { checkValue(other, line.good as Value, look(kept, other, "kept value") as Value, knownPath(board)); return true; } catch { return false; }
    });
    if (!gets) checkValue(name, line.good as Value, start, knownPath(board));
  }
  once(...Object.keys(kept), ...Object.keys(board.inputs ?? {}).filter((name) => !Object.hasOwn(kept, name)), ...Object.keys(days), ...Object.keys(board.switches ?? {}), "state", "by", "may", "allowed", "today");
  for (const day of Object.values(days)) look(kept, String(day), "kept value");
  if (board.calendar !== undefined) {
    const { start, stops } = fields(board.calendar, "The part calendar", "start stops");
    whole(start, "calendar: start");
    if (!list(stops, "calendar: stops").length) throw new Error("The calendar has no stops");
    list(stops, "calendar: stops").reduce((before: number, v, i) => {
      const where = `Stop ${i + 1}`, one = fields(v, where, "day say");
      whole(one.day, `${where}: day`);
      if (Number(one.day) <= before) throw new Error(`${where} is not after day ${before}`);
      text(one, "say", where);
      return Number(one.day);
    }, Number(start));
  }
  const actions = Object.entries(fields(board.actions, "The part actions"));
  if (!actions.length) throw new Error("This board has no actions");
  for (const [name, v] of actions) {
    const where = `Action "${name}"`, act = fields(v, where, "by only asks_for days asks notes button src to");
    if (![act.by].flat().length || [act.by].flat().some((by) => typeof by !== "string" || !by.trim())) throw new Error(`${where} has no by`);
    if (act.days === "next stop") { if (!board.calendar) throw new Error(`${where}: there is no calendar`); }
    else if (act.days !== undefined) whole(act.days, `${where}: days`);
  }
  const known = knownPath(board);
  for (const [name, v] of actions) {
    const where = `Action "${name}"`, act = v as Fields;
    bothSides(act.button, where, r);
    for (const input of list(act.asks_for, where)) within(where, () => look(board.inputs ?? {}, String(input), "input"));
    const facts = path.facts(board, path.start(board), { do: name }, true);
    readAct(act as unknown as PathAction, facts, known, name, r);
    // A button is there or not before anybody taps it, so it can only ask for what is kept.
    const before = Object.fromEntries(["state", ...Object.keys(kept)].map((key) => [key, facts[key]!]));
    if (act.only !== undefined) within(where, () => checkWhen(fields(act.only, "only") as When, before, known));
    for (const t of list(act.to, where)) within(where, () => {
      const to = fields(t, "A line of to", "when flag state set src");
      readFlag(to.flag, r);
      checkWhen(fields(to.when, "when") as When, facts, known);
      if (to.state !== undefined) state(to.state);
      for (const [name, value] of Object.entries(fields(to.set === undefined ? {} : to.set, "set"))) {
        const have = look(kept, name, "kept value") as Value;
        readKept(name, value, have, "add in_days");
      }
    });
  }
}

function readPlaces(board: PlacesBoard, r: Reading): void {
  const called = fields(board.called, "The part called", "thing person owner owner_icon nobody");
  if (called.nobody !== undefined) text(called, "nobody", "The part called");
  text(called, "thing", "The part called");
  const owners = fields(board.owners ?? {}, "The part owners");
  for (const [name, v] of Object.entries(owners)) fields(v, `Owner "${name}"`);
  if (board.owners) text(called, "owner", "The part called");
  const { today, last } = fields(daysOf(board), "The part days", "today last");
  whole(last, "days: last", 1, MOST_DAYS);
  whole(today, "days: today", 1, MOST_DAYS);
  if (!(Number(today) >= 1 && Number(today) <= Number(last))) throw new Error("today is not between 1 and the last day");
  for (const [name, v] of Object.entries(fields(board.containers, "The part containers"))) {
    const where = `Container "${name}"`, one = fields(v, where, "name people limit owner is");
    text(one, "name", where);
    fields(one.is === undefined ? {} : one.is, where);
    if (one.owner !== undefined) within(where, () => look(owners, String(one.owner), "owner"));
    if (one.limit === undefined) { if (one.people !== undefined) throw new Error(`${where} has people and no limit`); continue; }
    for (const name of ["people", "limit"]) if (name === "limit" || one.people !== undefined) whole(one[name], `${where}: ${name}`);
    text(called, "person", "The part called");
  }
  if (board.label_first !== undefined && typeof board.label_first !== "boolean") throw new Error("label_first is not true or false");
  for (const [name, v] of Object.entries(fields(board.labels, "The part labels")))
    if (!ICONS.includes(fields(v, `Label "${name}"`, "icon").icon as IconName)) throw new Error(`Label "${name}": No icon called "${fields(v, name).icon}"`);
  const things = Object.values(fields(board.things, "The part things")).map((v) => fields(v, "A thing")), property = (name: string) => {
    if (!things.every((t) => Object.hasOwn(t, name))) throw new Error(`No property called "${name}" on every thing`);
  };
  const placed = new Set<string>();
  needed(board.start, "start").forEach((v, i) => within(`Start ${i + 1}`, () => {
    const one = fields(v, "It", "thing in label");
    if (placed.has(String(one.thing))) throw new Error(`"${one.thing}" already has a place`);
    placed.add(String(one.thing));
    look(board.things, String(one.thing), "thing");
    look(board.containers, String(one.in), "container");
    look(board.labels, String(one.label), "label");
  }));
  for (const [name, v] of Object.entries(fields(board.counts ?? {}, "The part counts"))) within(`Count "${name}"`, () => {
    const one = fields(v, "It", "of distinct");
    if (["all", "changed later"].includes(name)) throw new Error("this name is taken");
    for (const [p, value] of Object.entries(fields(one.of, "of"))) {
      if (p !== "label") property(p);
      const all = p === "label" ? Object.keys(board.labels) : things.map((t) => t[p] as Value);
      checkValue(p, value, all[0]!, { [p]: all });
    }
    if (one.distinct !== undefined) property(String(one.distinct));
  });
  if (board.group_by !== undefined) property(board.group_by);
  list(board.shows, "The part shows").forEach((v, i) => within(`Line ${i + 1} of shows`, () => {
    const one = fields(v, "It", "when flag say number src"), facts = { ...counted(board, []), "changed later": false };
    readFlag(one.flag, r);
    checkWhen(fields(one.when, "when") as When, facts);
    fill(text(one, "say", "It"), facts);
  }));
  const builtIn = Object.keys(places.facts({ ...board, switches: {}, actions: {} }, places.start(board), {}, true));
  for (const [name, v] of Object.entries(fields(board.actions, "The part actions"))) {
    const where = `Action "${name}"`, act = fields(v, where, "does counts words with_planned button asks notes src");
    if (!DOES.includes(act.does as never)) throw new Error(`${where} does "${act.does}", and that is not one of ${DOES.join(", ")}`);
    if (act.does === "limit" && !Object.values(board.containers).some((c) => c.limit !== undefined)) throw new Error(`${where} changes a limit, and no container has one`);
    if (act.does === "owner" && !board.owners) throw new Error(`${where} changes an owner, and there are none`);
    if (act.with_planned !== undefined && act.does !== "owner") throw new Error(`${where} has with_planned, and does not change an owner`);
    bothSides(act.with_planned, where, r);
    for (const flag of [true, false]) truth({ with_planned: side(act.with_planned as ByFlag<unknown>, flag) }, "with_planned", where);
    if (act.counts === "day" && !board.days) throw new Error(`${where} counts from a day, and there are no days`);
    if (act.counts !== undefined && !COUNTS.includes(act.counts as never)) throw new Error(`${where} counts from "${act.counts}", and that is not day or today`);
    bothSides(act.button, where, r);
    once(...builtIn, ...Object.keys(board.switches ?? {}), ...Object.keys(fields(act.words ?? {}, where)));
    const facts = places.facts(board, places.start(board), { do: name }, true);
    readAct(act as unknown as PlacesAction, facts, knownPlaces(board), name, r);
  }
}
