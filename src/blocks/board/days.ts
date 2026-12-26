import type { Action, DaysBoard, Stay } from "./data";
import { type Answer, answer, type Kind, noRule, onlyKnown, pick, switches } from "./kind";
import { whole } from "./read";
import { ask, type Facts, look } from "./rules";

/** `lived`: how each day that is over really was. A plan may change later, and these do not. */
export interface DaysState { today: number; stays: Stay[]; lived: Record<number, Stay[]> }

export const NEXT = "next day";
const covers = (day: number) => (s: Stay) => s.from <= day && day <= s.to;

/** The stays on a day: as they were, or as they are planned now. */
export const staysOn = (state: DaysState, day: number): Stay[] => (day < state.today ? state.lived[day] ?? [] : state.stays.filter(covers(day)));
export const stayOn = (state: DaysState, day: number): Stay | undefined => staysOn(state, day)[0];
/** What has not ended yet, in the order of the days. */
export const ahead = (state: DaysState): Stay[] => state.stays.filter((s) => s.to >= state.today).sort((a, b) => a.from - b.from);

const clock = (board: DaysBoard, state: DaysState, day: number): Facts => ({ day, today: state.today, last: board.month.last });
export const nightFacts = (board: DaysBoard, state: DaysState, action: Action, day: number, stay?: Stay): Facts =>
  ({ ...switches(board, action), ...clock(board, state, day), ...(stay && { state: stay.state, in: stay.in, "since start": day - stay.from, "since end": day - stay.to }) });

/** One thing or person in one place after another, while the days of a month pass. */
export const days: Kind<DaysBoard, DaysState> = {
  start(board) {
    const { today } = board.month, stays = board.start.map((s) => ({ ...s }));
    return { today, stays, lived: Object.fromEntries(Array.from({ length: today - 1 }, (_, i) => [i + 1, stays.filter(covers(i + 1))])) };
  },

  facts(board, state, action) {
    onlyKnown(action, ["do", "by", "anyway", "from", "to", "start", "end", "days", ...Object.keys(board.switches ?? {})]);
    const { last } = board.month, from = String(action.from ?? ""), to = String(action.to ?? ""), start = Number(action.start ?? state.today), end = Number(action.end ?? last);
    for (const lane of [from, to]) if (lane) look(board.lanes, lane, "lane");
    for (const day of [start, end]) if (!Number.isInteger(day) || day < 1 || day > last) throw new Error(`There is no day ${day}`);
    const live = ahead(state), mine = live.find((s) => s.in === from);
    return {
      ...switches(board, action), today: state.today, last, from, to, start, end, "from name": board.lanes[from]?.name ?? "", "to name": board.lanes[to]?.name ?? "",
      state: mine?.state ?? "", "stay from": mine?.from ?? 0, "stay to": mine?.to ?? 0, "day before": start - 1,
      waits: live.some((s) => s.from <= last && !!board.states[s.state]?.waits), overlaps: live.some((s) => s !== mine && s.from <= end && s.to >= start),
    };
  },

  act(board, state, action, flag) {
    if (action.do === NEXT) return night(board, state, action, flag);
    const act = look(board.actions, String(action.do), "action"), facts = this.facts(board, state, action, flag);
    const mine = ahead(state).find((s) => s.in === facts.from);
    if (!mine || !facts.to) return noRule(state);
    const problems = ask(board.refusals, act.asks, facts, flag, !!action.anyway), line = pick(act.to, facts, flag);
    if (!problems.length && !line) return noRule(state);
    const start = Number(facts.start), rest = state.stays.filter((s) => s !== mine);
    const old = line?.old === "end" ? [{ ...mine, to: Math.min(mine.to, start - 1), state: line.old_state ?? mine.state }].filter((s) => s.from <= s.to) : [];
    const stays = line ? [...rest, ...old, { in: String(facts.to), from: start, to: Number(facts.end), state: line.state }].sort((a, b) => a.from - b.from) : state.stays;
    return answer(board.refusals, act, problems, facts, flag, state, { ...state, stays });
  },

  got: (_, state, want) => ({
    ...(want.today !== undefined && { today: state.today }),
    ...(want.stays && { stays: want.stays.map((o) => {
      const stay = stayOn(state, o.day);
      return Object.fromEntries(Object.keys(o).map((name) => [name, { day: o.day, in: stay?.in ?? "", state: stay?.state ?? "" }[name]])) as unknown as typeof o;
    }) }),
  }),
};

/** What happens in the night before each of these days. */
function night(board: DaysBoard, state: DaysState, action: Action, flag: boolean): Answer<DaysState> {
  onlyKnown(action, ["do", "by", "days", ...Object.keys(board.switches ?? {})]);
  whole(action.days ?? 1, "days", 1);
  let now = state;
  const until = state.today + Number(action.days ?? 1);
  if (until > board.month.last + 1) return noRule(state);
  while (now.today < until) {
    const day = now.today + 1, lived = { ...now.lived, [now.today]: now.stays.filter(covers(now.today)) }, before = now;
    const stays = now.stays.map((s) => ({ ...s, state: pick(board.night.to, nightFacts(board, before, action, day, s), flag)?.state ?? s.state }));
    now = { today: day, stays, lived };
  }
  // A booking that is over now, and was on no day in use.
  const active = (s: Stay) => Object.values(now.lived).some((d) => d.some((o) => o.in === s.in && o.from === s.from && !!board.states[o.state]?.active));
  const facts = { ...nightFacts(board, now, action, until), in: stayOn(now, until)?.in ?? "", "never started": now.stays.some((s) => s.to >= state.today && s.to < until && !active(s)) };
  const done = answer(board.refusals, { notes: board.night.notes }, [], facts, flag, state, now);
  const changed = now.stays.filter((s, i) => s.state !== state.stays[i]!.state).map((s) => `${board.lanes[s.in]!.name}: ${board.states[s.state]!.say}`);
  return { ...done, note: done.note || changed.join(". ") };
}
