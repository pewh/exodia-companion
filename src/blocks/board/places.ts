import type { Counter, PlacesAction, PlacesBoard } from "./data";
import { answer, type Kind, noRule, onlyKnown, pick, switches } from "./kind";
import { ask, type Facts, fill, type Known, look, side, type Value } from "./rules";

/** One thing in one container, from one day to another. */
export interface Row { thing: string; in: string; label: string; from: number; to: number }
export interface PlacesState { rows: Row[]; limits: Record<string, { from: number; n: number }[]>; owners: Record<string, string> }

/** A board without days has one day. */
export const daysOf = (board: PlacesBoard) => board.days ?? { today: 1, last: 1 };
const on = (row: Row, day: number) => row.from <= day && day <= row.to;

/** The container a thing is in on a day, "" for nowhere. */
export const where = (state: PlacesState, thing: string, day: number): string => state.rows.find((r) => r.thing === thing && on(r, day))?.in ?? "";
export const limitOn = (state: PlacesState, container: string, day: number): number => state.limits[container]!.filter((l) => l.from <= day).at(-1)!.n;

function count(board: PlacesBoard, { of, distinct }: Counter, rows: Row[]): number {
  const found = rows.filter((r) => Object.entries(of).every(([name, want]) => (name === "label" ? r.label : board.things[r.thing]![name]) === want));
  return distinct ? new Set(found.map((r) => board.things[r.thing]![distinct])).size : found.length;
}
/** `all`, and each counter of the board, for these rows. */
export const counted = (board: PlacesBoard, rows: Row[], before = ""): Facts => Object.fromEntries(
  [[`${before}all`, rows.length], ...Object.entries(board.counts ?? {}).map(([name, counter]) => [before + name, count(board, counter, rows)])]);

/** Whether a change that was planned for after today has reached this container by that day. */
const changedLater = (board: PlacesBoard, state: PlacesState, container: string, day: number, today = daysOf(board).today) =>
  state.rows.some((r) => r.in === container && ((r.from > today && r.from <= day) || (r.to >= today && r.to < day)));

/** What a container shows on a day, such as its opening hours. */
export function shown(board: PlacesBoard, state: PlacesState, container: string, day: number, flag: boolean): { say: string; number: number } | undefined {
  const facts = { ...counted(board, state.rows.filter((r) => r.in === container && on(r, day))), "changed later": changedLater(board, state, container, day) };
  const line = pick(board.shows, facts, flag);
  return line && { say: fill(line.say, facts), number: line.number ?? 0 };
}

/** The properties that all of these have, under a name like "thing.colour", with the values each one can have. For nothing at all it is empty, 0 or false. */
export function known(what: string, all: Facts[]): Known {
  const blank = (v: Value): Value => (typeof v === "string" ? "" : typeof v === "number" ? 0 : false);
  return Object.fromEntries(Object.keys(all[0] ?? {}).filter((name) => all.every((one) => typeof one[name] === typeof all[0]![name]))
    .map((name) => [`${what}.${name}`, [blank(all[0]![name]!), ...all.map((one) => one[name]!)]]));
}
const properties = (what: string, all: Facts[], one: Facts = {}): Facts =>
  Object.fromEntries(Object.entries(known(what, all)).map(([name, [blank]]) => [name, one[name.slice(what.length + 1)] ?? blank!]));

/** The containers whose owner changes with that of this one: with `with_planned`, each one that ever has a thing that this one has today or later. */
function together(board: PlacesBoard, state: PlacesState, act: PlacesAction | undefined, container: string, flag: boolean): string[] {
  if (act?.does !== "owner" || !side(act.with_planned, flag)) return [container];
  const { today } = daysOf(board), things = state.rows.filter((r) => r.in === container && r.to >= today).map((r) => r.thing);
  return Object.keys(board.containers).filter((id) => id === container || state.rows.some((r) => r.in === id && things.includes(r.thing)));
}

const text = (value: Value | undefined) => (value === undefined ? "" : String(value));

export const places: Kind<PlacesBoard, PlacesState> = {
  start: (board) => ({
    rows: board.start.map((r) => ({ ...r, from: 1, to: daysOf(board).last })),
    limits: Object.fromEntries(Object.entries(board.containers).map(([name, { limit = 0 }]) => [name, [{ from: 1, n: limit }]])),
    owners: board.owners ? Object.fromEntries(Object.entries(board.containers).map(([name, { owner = "" }]) => [name, owner])) : {},
  }),

  facts(board, state, action, flag) {
    onlyKnown(action, ["do", "by", "anyway", "thing", "in", "label", "day", "n", ...(board.owners ? ["owner"] : []), ...Object.keys(board.switches ?? {})]);
    const { today, last } = daysOf(board), thing = text(action.thing), to = text(action.in), act = Object.hasOwn(board.actions, text(action.do)) ? board.actions[text(action.do)] : undefined;
    // What counts from today is judged by today, also when the reader looks at another day.
    const day = (act?.counts ?? "today") === "today" ? today : Number(action.day ?? today);
    if (to) look(board.containers, to, "container");
    if (action.owner) look(board.owners!, text(action.owner), "owner");
    if (action.label !== undefined) look(board.labels, text(action.label), "label");
    const mine = state.rows.filter((r) => r.thing === thing), now = mine.find((r) => on(r, today)), from = now?.in ?? "";
    // Everything else in the container it leaves, today or later.
    const others = now ? state.rows.filter((r) => r.in === from && r !== now) : [], left = others.filter((r) => r.to >= today);
    const box = board.containers[to || from], limit = to ? limitOn(state, to, last) : 0, number = Number(action.n ?? 0);
    const here = new Set(state.rows.filter((r) => r.in === (to || from) && r.to >= today).map((r) => r.thing)).size, owned = (container: string) => state.owners[container] ?? "";
    return {
      ...act?.words, ...switches(board, action), thing, to, from, day, today, number, limit,
      name: box?.name ?? "", people: box?.people ?? 0, "from name": board.containers[from]?.name ?? "",
      label: action.label ?? now?.label ?? "", "day before": day - 1, more: number - limit, fewer: limit - number,
      planned: mine.some((r) => r.from > today), "from day": mine.find((r) => r.to >= day)?.in ?? "",
      "left.planned": others.filter((r) => r.from > today).length, "left.leaving": left.filter((r) => r.to < last).length,
      ...counted(board, left, "left."),
      here, free: limit - (box?.people ?? here),
      ...properties("thing", Object.values(board.things), board.things[thing]), ...properties("in", Object.values(board.containers).map(({ is = {} }) => is), box?.is),
      ...(board.owners && {
        owner: owned(to || from), "from owner": owned(from), "new owner": text(action.owner), ...properties("owner", Object.values(board.owners), board.owners[text(action.owner)]),
        also: to ? together(board, state, act, to, flag).filter((id) => id !== to).join(", ") : "",
      }),
    };
  },

  act(board, state, action, flag) {
    const facts = this.facts(board, state, action, flag), act = Object.hasOwn(board.actions, text(action.do)) ? board.actions[text(action.do)]! : undefined;
    // Without a name it would be judged as nobody.
    if (act?.does === "owner" && action.owner === undefined) return noRule(state);
    const problems = act ? ask(board.refusals, act.asks, facts, flag, !!action.anyway) : [];
    const known = act && (act.does === "limit" || act.does === "owner" ? facts.to : Object.hasOwn(board.things, text(facts.thing)) && (act.does === "add" || facts.from) && (facts.to || act.does === "remove" || act.does === "label"));
    // Removing and relabelling change the place of today. If the reader looks at another one, a yes would be about the wrong place.
    const seen = act && act.counts !== "day" && action.day !== undefined ? state.rows.find((r) => r.thing === facts.thing && on(r, Number(action.day))) : undefined;
    const other = !!seen && !on(seen, daysOf(board).today);
    if ((!problems.length && !known) || (other && !problems.some((p) => board.refusals[p.name]?.unknown))) return noRule(state);
    return answer(board.refusals, act!, problems, facts, flag, state, problems.length ? state : change(board, state, action, facts, flag));
  },

  got: (board, state, want, flag) => ({
    ...(want.holds && { holds: want.holds.map((h) => {
      const row = state.rows.find((r) => r.thing === h.thing && on(r, h.day));
      return Object.fromEntries(Object.keys(h).map((name) => [name, { thing: h.thing, day: h.day, in: row?.in ?? "", label: row?.label ?? "" }[name]])) as unknown as typeof h;
    }) }),
    ...(want.limit && { limit: Object.fromEntries(Object.keys(want.limit).map((name) => [look(board.containers, name, "container") && name, limitOn(state, name, daysOf(board).last)])) }),
    ...(want.owner && { owner: Object.fromEntries(Object.keys(want.owner).map((name) => [name, look(state.owners, name, "container")])) }),
    ...(want.shown && { shown: want.shown.map((s) => {
      const real = { in: s.in, day: s.day, say: "", number: 0, ...shown(board, state, s.in, s.day, flag) };
      return Object.fromEntries(Object.keys(s).map((name) => [name, real[name as keyof typeof real]])) as unknown as typeof s;
    }) }),
  }),
};

/** The state after an accepted action. */
function change(board: PlacesBoard, state: PlacesState, action: Record<string, Value>, facts: Facts, flag: boolean): PlacesState {
  const act = board.actions[String(action.do)]!, { does, counts } = act, { today, last } = daysOf(board), from = counts === "day" ? Number(facts.day) : today;
  if (does === "limit") {
    const to = String(facts.to);
    return { ...state, limits: { ...state.limits, [to]: [...state.limits[to]!.filter((l) => l.from < from), { from, n: Number(facts.number) }] } };
  }
  if (does === "owner") return { ...state, owners: { ...state.owners, ...Object.fromEntries(together(board, state, act, String(facts.to), flag).map((id) => [id, String(action.owner)])) } };
  const thing = String(facts.thing), now = state.rows.find((r) => r.thing === thing && on(r, today));
  if (does === "remove") return { ...state, rows: state.rows.filter((r) => r !== now) };
  const row: Row = { thing, in: String(does === "label" ? facts.from : facts.to), label: String(facts.label), from, to: does === "label" ? now!.to : last };
  // The new place replaces whatever the thing had on those days, so it is never in two places at once.
  const rest = state.rows.flatMap((r) => (r.thing !== thing ? [r] : [{ ...r, to: Math.min(r.to, from - 1) }, { ...r, from: Math.max(r.from, row.to + 1) }].filter((p) => p.from <= p.to)));
  return { ...state, rows: [...rest, row] };
}
