import type { InDays, PathAction, PathBoard } from "./data";
import { answer, type Kind, noRule, onlyKnown, pick, switches } from "./kind";
import { type Add, ask, type Facts, look, spell, type Value } from "./rules";

export interface PathState { at: string; today: number; kept: Facts }

/** Everybody who may do it, in words. */
export const mayDo = ({ by }: PathAction): string => [by].flat().join(" or ");

/** What stays known about the thing: what it had, and what this action asks for, if the board keeps that. */
function keep(board: PathBoard, state: PathState, action: Record<string, unknown>): Facts {
  const asked = look(board.actions, String(action.do), "action").asks_for ?? [];
  return { ...state.kept, ...Object.fromEntries(asked.filter((name) => name in action && name in state.kept).map((name) => [name, action[name]])) } as Facts;
}

/** What this action asks for and nobody keeps: what the action says, or else how the input starts. */
const askedNow = (board: PathBoard, { asks_for = [] }: PathAction, action: Record<string, unknown>): Facts =>
  Object.fromEntries(asks_for.filter((name) => !Object.hasOwn(board.keeps ?? {}, name)).map((name) => [name, (action[name] ?? board.inputs![name]!.start) as Value]));

/** The day after this action. None if the calendar has no stop left. */
const dayAfter = (board: PathBoard, state: PathState, { days = 0 }: PathAction): number | undefined =>
  (days === "next stop" ? board.calendar?.stops.find((s) => s.day > state.today)?.day : state.today + days);

/** What is kept after a line that sets something: a day is counted from today, and a number that goes up from what it was. */
const after = (kept: Facts, set: Record<string, Value | InDays | Add> = {}, today = 0): Facts => ({
  ...kept, ...Object.fromEntries(Object.entries(set).map(([name, value]) => [name, typeof value !== "object" ? value : "add" in value ? Number(kept[name]) + value.add : today + value.in_days])),
});

/** One thing that goes from state to state, by actions of different people, while days pass. */
export const path: Kind<PathBoard, PathState> = {
  start: (board) => ({ at: board.start, today: board.calendar?.start ?? 0, kept: { ...board.keeps } }),
  facts(board, state, action) {
    const act = look(board.actions, String(action.do), "action"), kept = keep(board, state, action), today = dayAfter(board, state, act) ?? state.today;
    const people = [act.by].flat(), by = action.by ?? people[0]!;
    onlyKnown(action, ["do", "by", "anyway", ...(act.asks_for ?? []), ...Object.keys(board.switches ?? {})]);
    return {
      ...switches(board, action), ...askedNow(board, act, action), ...kept, state: state.at, by, may: mayDo(act), allowed: people.includes(String(by)), today,
      ...Object.fromEntries(Object.entries(board.days_until ?? {}).map(([name, day]) => [name, Number(kept[day]) - today])),
    };
  },
  act(board, state, action, flag) {
    const facts = this.facts(board, state, action, flag), act = board.actions[String(action.do)]!, to = pick(act.to, facts, flag);
    if (dayAfter(board, state, act) === undefined || (board.own_steps && act.days === undefined && !facts.allowed)) return noRule(state);
    const next = { at: to?.state ?? state.at, today: Number(facts.today), kept: after(keep(board, state, action), to?.set, Number(facts.today)) };
    const said = answer(board.refusals, act, ask(board.refusals, act.asks, facts, flag, !!action.anyway), facts, flag, state, next);
    if (!said.ok) return { ...said, state: { ...state, kept: said.problems.reduce((kept, { name }) => after(kept, board.refusals[name]!.leaves), state.kept) } };
    if (said.nothing || said.note) return said;
    if (!to && !act.days) return noRule(state);
    const now = next.at === state.at ? [] : [`Now: ${board.states.find((s) => s.name === next.at)?.say ?? next.at}`], dates = Object.values(board.days_until ?? {});
    const news = Object.entries(next.kept).filter(([name, value]) => value !== state.kept[name] && !dates.includes(name)).map(([name, value]) => `${name[0]!.toUpperCase()}${name.slice(1)}: ${spell(value)}`);
    return { ...said, note: [...now, ...news].join(". ") };
  },
  got: (_, state, want) => ({
    ...(want.at !== undefined && { at: state.at }),
    ...(want.today !== undefined && { today: state.today }),
    ...(want.kept && { kept: Object.fromEntries(Object.keys(want.kept).map((name) => [name, look(state.kept, name, "kept value")])) }),
  }),
};
