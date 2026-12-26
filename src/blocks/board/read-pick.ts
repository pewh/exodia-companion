import type { PickAction, PickBoard } from "./data";
import { factsOf, inputsOf, pick, rankOf } from "./pick";
import { type Fields, fields, isValue, list, needed, once, readAct, readFlag, type Reading, text, within } from "./read";
import { checkValue, checkWhen, type Facts, type Known, look, type Value, type When } from "./rules";

const OWN = ["rule", "state", "clash"];

export function readPick(board: PickBoard, r: Reading): void {
  const subject = fields(board.subject, "The part subject", "name shows"), all = fields(board.fields, "The part fields"), states = fields(board.states, "The part states");
  text(subject, "name", "The part subject");
  const shows = fields(subject.shows, "The part shows");
  for (const name of Object.keys(shows)) text(shows, name, "The part shows");
  for (const [name, v] of Object.entries(all)) text(fields(v, `Field "${name}"`, "say"), "say", `Field "${name}"`);
  for (const [name, v] of Object.entries(states)) {
    const where = `State "${name}"`, one = fields(v, where, "say wins holds");
    text(one, "say", where);
    for (const part of ["wins", "holds"]) if (typeof one[part] !== "boolean") throw new Error(`${where}: ${part} is not true or false`);
  }
  const state = (v: unknown) => look(states, String(v), "state"), field = (v: unknown) => look(all, String(v), "field");

  const rules = Object.entries(fields(board.rules, "The part rules"));
  if (!rules.length) throw new Error("This board has no rules");
  const names = [...new Set(rules.flatMap(([name, v]) => Object.keys(fields(fields(v, `Rule "${name}"`, "facts sets replace state").facts, `Rule "${name}"`))))];
  const fact = (name: string) => { if (!names.includes(name)) throw new Error(`No fact called "${name}"`); };
  for (const [name, v] of rules) {
    const where = `Rule "${name}"`, one = v as Fields, facts = one.facts as Fields, sets = fields(one.sets, where);
    const missing = names.find((n) => !Object.hasOwn(facts, n));
    if (missing) throw new Error(`${where} has no fact "${missing}"`);
    if (one.replace !== undefined && typeof one.replace !== "boolean") throw new Error(`${where}: replace is not true or false`);
    if (!Object.keys(sets).length) throw new Error(`${where} sets nothing`);
    within(where, () => { state(one.state); Object.keys(sets).forEach(field); });
    for (const value of [...Object.values(facts), ...Object.values(sets)]) if (!isValue(value)) throw new Error(`${where} has a fact or a field without a value`);
  }
  within("same", () => needed(board.same, "same").forEach((name) => fact(String(name))));

  const inputs = board.inputs ?? {}, actions = Object.entries(fields(board.actions, "The part actions")), adds = actions.some(([, v]) => (v as Fields | undefined)?.does === "add");
  if (adds && !(inputs.field && inputs.value)) throw new Error("A new rule needs the inputs field and value");
  for (const choice of inputs.field?.choices ?? []) field(choice);
  if (inputs.replace && typeof inputs.replace.start !== "boolean") throw new Error("The input replace is not true or false");
  for (const name of Object.keys(all)) if (!rules.some(([, v]) => Object.hasOwn((v as unknown as { sets: Facts }).sets, name)) && !inputs.field?.choices?.includes(name)) throw new Error(`Nothing sets the field "${name}"`);
  once(...OWN, "replace", ...names);
  once(...OWN, ...Object.keys(inputs), ...Object.keys(board.switches ?? {}));
  once(...names, "replace", ...Object.keys(board.switches ?? {}));

  // Every value that a fact of a rule ever gets: from the start, from the form or from an action.
  const values = (name: string): Value[] => [...Object.values(board.rules).map((one) => one.facts[name]!), ...(inputs[name]?.choices ?? []),
    ...Object.values(board.actions).flatMap((a) => (a.to ?? []).flatMap((t) => (t.set && Object.hasOwn(t.set, name) ? [t.set[name]!] : [])))];
  const known: Known = {
    ...Object.fromEntries(Object.entries(inputs).filter(([, i]) => i.choices).map(([name, i]) => [name, i.choices!])),
    ...Object.fromEntries(names.filter((name) => typeof board.rules[rules[0]![0]]!.facts[name] === "string").map((name) => [name, values(name)])), state: ["", ...Object.keys(states)],
  };
  const begin = pick.start(board);
  if (!needed(board.ranks, "ranks").length) throw new Error("This board has no ranks");
  board.ranks.forEach((v, i) => within(`Rank ${i + 1}`, () => {
    const one = fields(v, "It", "say when src");
    text(one, "say", "It");
    checkWhen(fields(one.when, "when") as When, factsOf(Object.values(begin.rules)[0]!), known);
  }));
  for (const [name, rule] of Object.entries(begin.rules)) if (rankOf(board, rule) < 0) throw new Error(`Rule "${name}" fits no rank`);

  for (const [name, v] of actions) {
    const where = `Action "${name}"`, act = fields(v, where, "does asks notes button src to"), add = act.does === "add";
    if (!add && act.does !== "state") throw new Error(`${where} does "${act.does}", and that is not add or state`);
    list(act.to, where).forEach((t) => within(where, () => {
      const to = fields(t, "A line of to", "when flag set state src");
      readFlag(to.flag, r);
      state(to.state);
      const set = fields(to.set ?? {}, "set");
      for (const [n, value] of Object.entries(set)) { if (add) fact(n); checkValue(n, value, Object.values(begin.rules)[0]!.facts[n] ?? (value as Value), {}); }
      const none = add && names.find((n) => !Object.hasOwn(set, n) && !inputs[n]);
      if (none) throw new Error(`A new rule gets no "${none}"`);
    }));
    if (!add && list(act.to, where).some((t) => (t as Fields).set !== undefined)) throw new Error(`${where} makes no rule, so it has no set`);
    const facts = pick.facts(board, begin, { do: name }, true);
    // A line of `to` decides what the new rule says, so it can only ask for what the form and the switches say.
    const early = add ? { ...inputsOf(board, {}), ...Object.fromEntries(Object.entries(board.switches ?? {}).map(([n, s]) => [n, s.start])) } : facts;
    for (const t of list(act.to, where)) within(where, () => checkWhen(fields((t as Fields).when, "when") as When, early, known));
    readAct(act as unknown as PickAction, facts, known, name, r);
  }
}

export function expectPick(board: PickBoard, want: Fields): void {
  for (const name of Object.keys(fields(want.wins ?? {}, "wins"))) look(board.fields, name, "field");
  for (const state of Object.values(fields(want.rule ?? {}, "rule"))) if (state !== "") look(board.states, String(state), "state");
}
