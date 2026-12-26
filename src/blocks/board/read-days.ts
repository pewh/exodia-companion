import type { DaysAction, DaysBoard } from "./data";
import { days, NEXT, nightFacts } from "./days";
import { type Fields, fields, list, needed, once, readAct, readFlag, readNotes, type Reading, text, truth, whole, within } from "./read";
import { checkWhen, look, type Value, type When } from "./rules";

export function readDays(board: DaysBoard, r: Reading): void {
  const month = fields(board.month, "The part month", "today last after"), all = { ...board.switches };
  whole(month.last, "month: last", 1, 31);
  whole(month.today, "month: today", 1, Number(month.last));
  text(month, "after", "The part month");
  const lanes = fields(board.lanes, "The part lanes"), states = fields(board.states, "The part states");
  for (const [name, v] of Object.entries(lanes)) text(fields(v, `Lane "${name}"`, "name"), "name", `Lane "${name}"`);
  for (const [name, v] of Object.entries(states)) {
    const where = `State "${name}"`, one = fields(v, where, "say active waits after");
    text(one, "say", where);
    for (const part of ["active", "waits", "after"]) truth(one, part, where);
  }
  const state = (v: unknown) => look(states, String(v), "state");
  needed(board.start, "start").forEach((v, i) => {
    const where = `Start ${i + 1}`, one = fields(v, where, "in from to state");
    within(where, () => { look(lanes, String(one.in), "lane"); state(one.state); });
    for (const day of ["from", "to"]) whole(one[day], `${where}: ${day}`, 1, Number(month.last) + 1);
    if (Number(one.from) > Number(one.to)) throw new Error(`${where} ends before it starts`);
  });
  const begin = days.start(board), ids = ["", ...Object.keys(lanes)], names = ["", ...Object.values(board.lanes).map((l) => l.name)];
  const known: Record<string, Value[]> = { from: ids, to: ids, in: ids, "from name": names, "to name": names, state: ["", ...Object.keys(states)] };
  const builtIn = Object.keys(days.facts({ ...board, switches: {} }, begin, {}, true));
  once(...builtIn, "day", "since start", "since end", "in", ...Object.keys(all));

  const night = fields(board.night, "The part night", "notes to src"), dusk = nightFacts(board, begin, {}, 1);
  readNotes(night.notes as never, { ...dusk, in: "", "never started": false }, known, "The night", r);
  if (!list(night.to, "to").length) throw new Error("The night has no to");
  within("The night", () => list(night.to, "to").forEach((v) => {
    const one = fields(v, "A line of to", "when flag state src");
    readFlag(one.flag, r);
    checkWhen(fields(one.when, "when") as When, { ...dusk, ...nightFacts(board, begin, {}, 1, board.start[0]!) }, known);
    if (one.state !== undefined) state(one.state);
  }));
  for (const [name, v] of Object.entries(fields(board.actions, "The part actions"))) {
    const where = `Action "${name}"`, act = fields(v, where, "asks notes button src to");
    if (name === NEXT) throw new Error(`An action cannot be called "${NEXT}"`);
    const facts = days.facts(board, begin, { do: name }, true);
    readAct(act as unknown as DaysAction, facts, known, name, r);
    list(act.to, where).forEach((t) => within(where, () => {
      const to = fields(t, "A line of to", "when flag old old_state state src");
      readFlag(to.flag, r);
      checkWhen(fields(to.when, "when") as When, facts, known);
      if (to.old !== "end" && to.old !== "drop") throw new Error(`old is end or drop, not "${to.old}"`);
      state(to.state);
      if (to.old_state !== undefined) state(to.old_state);
    }));
  }
}

export function expectDays(board: DaysBoard, want: Fields): void {
  for (const v of list(want.stays, "stays")) {
    const one = fields(v, "A line of stays", "day in state");
    if (one.in !== undefined && one.in !== "") look(board.lanes, String(one.in), "lane");
    if (one.state !== undefined && one.state !== "") look(board.states, String(one.state), "state");
    if (!(Number(one.day) >= 1 && Number(one.day) <= board.month.last + 1)) throw new Error(`There is no day ${one.day}`);
  }
}
