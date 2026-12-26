import type { Action, CoverBoard } from "./data";
import { answer, type Kind, noRule, onlyKnown, pick, switches } from "./kind";
import { ask, type Facts, fill, look, type Value } from "./rules";

/** `on`: the covers of each spot. `chain`: what else the last action set off. */
export interface CoverState { on: Record<string, string[]>; things: Record<string, { cover: string; state: string }>; chain: string[] }

const blank = (v: Value): Value => (typeof v === "string" ? "" : typeof v === "number" ? 0 : false);
/** What the board says about a cover, or nothing of the same type. */
function about(board: CoverBoard, id: string, before: string): Facts {
  const of = board.covers[id], any = Object.values(board.covers)[0]!;
  return Object.fromEntries(Object.keys(any).filter((name) => name !== "name").map((name) => [`${before}.${name}`, of ? of[name]! : blank(any[name]!)]));
}

const put = (on: string[], cover: string) => (on.includes(cover) ? on : [...on, cover]);
/** The covers of the spot after the action. */
function after(on: string[], does: string | undefined, cover: string): string[] {
  return does === "put" ? put(on, cover) : does === "take" ? on.filter((c) => c !== cover) : on;
}
const everywhere = (on: Record<string, string[]>) => [...new Set(Object.values(on).flat())];
const spotsOf = (on: Record<string, string[]>, cover: string) => Object.keys(on).filter((spot) => on[spot]!.includes(cover)).sort().join("\n");

/** What `follow` can name, for one thing on a spot with these covers. */
export const followFacts = (board: CoverBoard, action: Action, on: string[], thing: { cover: string; state: string }): Facts =>
  ({ ...switches(board, action), still: on.includes(thing.cover), had: !!thing.cover, covers: on.length, state: thing.state });

/** Covers that serve spots, and things that follow the covers of their spot. */
export const cover: Kind<CoverBoard, CoverState> = {
  start: (board) => ({
    on: Object.fromEntries(Object.keys(board.spots).map((id) => [id, [...(board.start[id] ?? [])]])),
    things: Object.fromEntries(Object.entries(board.things).map(([id, { cover, state }]) => [id, { cover, state }])), chain: [],
  }),

  facts(board, state, action) {
    onlyKnown(action, ["do", "by", "anyway", "cover", "spot", "thing", ...Object.keys(board.switches ?? {})]);
    const does = Object.hasOwn(board.actions, String(action.do)) ? board.actions[String(action.do)]!.does : undefined;
    const id = String(action.cover ?? ""), thing = String(action.thing ?? "");
    if (id) look(board.covers, id, "cover");
    const spot = thing ? look(board.things, thing, "thing").at : String(action.spot ?? "");
    if (spot) look(board.spots, spot, "spot");
    const on = state.on[spot] ?? [], then = { ...state.on, ...(spot && { [spot]: after(on, does, id) }) }, mine = spotsOf(then, id);
    const twin = mine ? Object.keys(board.covers).find((other) => other !== id && spotsOf(then, other) === mine) ?? "" : "";
    return {
      ...switches(board, action), spot, cover: id, thing, "spot name": board.spots[spot]?.name ?? "", "cover name": String(board.covers[id]?.name ?? ""), ...about(board, id, "cover"),
      already: does === "give" ? !!id && state.things[thing]?.cover === id : on.includes(id), reaches: on.includes(id), covers: on.length, left: after(on, does, id).length, "in all": everywhere(state.on).length,
      twin: String(board.covers[twin]?.name ?? ""), ...about(board, twin, "twin"), state: state.things[thing]?.state ?? "",
    };
  },

  act(board, state, action, flag) {
    const act = look(board.actions, String(action.do), "action"), facts = this.facts(board, state, action, flag);
    const id = String(facts.cover), spot = String(facts.spot), thing = String(facts.thing);
    const problems = ask(board.refusals, act.asks, facts, flag, !!action.anyway);
    if (!problems.length && (!id || !spot || (act.does === "give" && !thing) || (act.does === "take" && !facts.reaches))) return noRule(state);
    const next = problems.length ? state : act.does === "give" ? { ...state, things: { ...state.things, [thing]: { cover: id, state: act.state! } }, chain: [] } : change(board, state, action, flag, spot, after(state.on[spot]!, act.does, id));
    const said = answer(board.refusals, act, problems, facts, flag, state, next);
    return said.ok && !said.nothing ? { ...said, note: [said.note, ...next.chain].filter(Boolean).join(". ") } : said;
  },

  got: (board, state, want) => ({
    ...(want.covers && { covers: Object.fromEntries(Object.keys(want.covers).map((spot) => {
      const real = look(state.on, spot, "spot"), asked = want.covers![spot]!;
      return [spot, real.length === asked.length && asked.every((id) => real.includes(id)) ? asked : real];
    })) }),
    ...(want.has && { has: Object.fromEntries(Object.entries(want.has).map(([id, asked]) => {
      const real = look(state.things, id, "thing");
      return [id, Object.fromEntries(Object.keys(asked).map((name) => [name, real[name as keyof typeof real]]))];
    })) }),
  }),
};

/** One spot gets other covers. Then the last cover of all may get the empty spots, and the things of every spot that changed follow. */
function change(board: CoverBoard, state: CoverState, action: Action, flag: boolean, spot: string, covers: string[]): CoverState {
  const on = { ...state.on, [spot]: covers }, all = everywhere(on), chain: string[] = [];
  const empty = Object.keys(on).filter((id) => !on[id]!.length);
  if (board.one_left && all.length === 1 && empty.length) {
    for (const id of empty) on[id] = [...all];
    chain.push(fill(board.one_left.say, { "cover name": String(board.covers[all[0]!]!.name), spots: empty.map((id) => board.spots[id]!.name).join(", ") }));
  }
  const things = Object.fromEntries(Object.entries(state.things).map(([id, was]) => {
    const here = on[board.things[id]!.at]!;
    if (here.join("\n") === state.on[board.things[id]!.at]!.join("\n")) return [id, was];
    const line = pick(board.follow, followFacts(board, action, here, was), flag)!;
    const now = { cover: line.cover === "keep" ? was.cover : line.cover === "only" ? here[0] ?? "" : "", state: line.state ?? was.state };
    if (now.cover && now.cover !== was.cover) chain.push(`${id} gets ${board.covers[now.cover]!.name}`);
    else if (now.cover !== was.cover || now.state !== was.state) chain.push(`${id}: ${board.states[now.state]!.say}`);
    return [id, now];
  }));
  return { on, things, chain };
}
