/** The checker behind every board: tests, texts with facts in them, and an ordered list of refusals. It knows no kind of board. */
export type Value = string | number | boolean;
export type Facts = Record<string, Value>;
export interface Tests { under?: number; over?: number; not?: Value; same?: string; differs?: string; below?: string }
export type Test = Value | Value[] | Tests;
/** All tests must hold. `{}` always holds. */
export type When = Record<string, Test>;
/** One value for both sides of a flag, or one for each. A side that is left out has nothing. */
export type ByFlag<T> = T | { "if-on"?: T; "if-off"?: T };

/** On a path board: a kept number goes up by this. */
export interface Add { add: number }

/** `pass`: what is true when it does not refuse. `skip`: a button can pass it. `unknown`: the board has no rule here, so it says neither yes nor no. `leaves`: on a path board, what the no leaves behind. `only`: it is only asked if this holds. */
export interface Refusal {
  when: ByFlag<When>; short: ByFlag<string>; text: ByFlag<string>; quote?: ByFlag<string>;
  pass?: string; skip?: boolean; unknown?: boolean; leaves?: Record<string, Value | Add>; only?: When; src?: ByFlag<string>;
}
export type Line = string | { ask: string; stop?: boolean };
/** `first` stops at the first refusal, `all` shows every one. */
export interface Asks { first?: Line[]; all?: Line[] }
export interface Problem { name: string; short: string; text: string; quote: string }

export function look<T>(from: Record<string, T>, name: string, what: string): T {
  if (!Object.hasOwn(from, name)) throw new Error(`No ${what} called "${name}"`);
  return from[name]!;
}

/** The two that take a name compare with another fact. */
const TESTS: Record<keyof Tests, (have: Value, want: Value, facts: Facts) => boolean> = {
  under: (have, want) => have < want,
  over: (have, want) => have > want,
  not: (have, want) => have !== want,
  same: (have, want, facts) => have === look(facts, String(want), "fact"),
  differs: (have, want, facts) => have !== look(facts, String(want), "fact"),
  below: (have, want, facts) => have < look(facts, String(want), "fact"),
};

/** The part of a value that counts with the flag on or off. */
export function side<T>(value: ByFlag<T> | undefined, flag: boolean): T | undefined {
  if (value && typeof value === "object" && !Array.isArray(value) && ("if-on" in value || "if-off" in value))
    return (value as { "if-on"?: T; "if-off"?: T })[flag ? "if-on" : "if-off"];
  return value as T | undefined;
}

export function holds(when: When, facts: Facts): boolean {
  return Object.entries(when).every(([name, want]) => {
    const have = look(facts, name, "fact");
    if (Array.isArray(want)) return want.includes(have);
    if (typeof want !== "object") return have === want;
    return Object.entries(want).every(([test, other]) => look(TESTS, test, "test")(have, other as Value, facts));
  });
}

export const fill = (text: string, facts: Facts): string =>
  text.replace(/\{([^{}]+)\}/g, (_, name: string) => spell(look(facts, name, "fact")));

/** A value as the reader sees it: a number from 10,000 on gets commas. */
export const spell = (value: Value): string => (typeof value === "number" && Math.abs(value) >= 10_000 ? value.toLocaleString("en-US") : String(value));

export const askName = (line: Line): string => (typeof line === "string" ? line : line.ask);

/** What is wrong, in order. `passed`: the reader used the button that skips. */
export function ask(refusals: Record<string, Refusal>, asks: ByFlag<Asks> | undefined, facts: Facts, flag: boolean, passed: boolean): Problem[] {
  const { first, all } = side(asks, flag) ?? {}, found: Problem[] = [];
  for (const line of first ?? all ?? []) {
    const name = askName(line), refusal = look(refusals, name, "refusal"), when = side(refusal.when, flag);
    if (!when || (refusal.skip && passed) || (refusal.only && !holds(refusal.only, facts)) || !holds(when, facts)) continue;
    const say = (text?: ByFlag<string>) => fill(side(text, flag) ?? "", facts);
    found.push({ name, short: say(refusal.short), text: say(refusal.text), quote: say(refusal.quote) });
    if (first || (typeof line === "object" && line.stop)) break;
  }
  return found;
}

/** The only values a fact can have, for the facts where that is known. */
export type Known = Record<string, Value[]>;

/** Whether a fact can have this value at all. */
export function checkValue(name: string, value: unknown, have: Value, known: Known): void {
  if (typeof value !== typeof have) throw new Error(`${name} is a ${typeof have}, and ${JSON.stringify(value)} is not`);
  if (Object.hasOwn(known, name) && !known[name]!.includes(value as Value)) throw new Error(`${name} is never ${JSON.stringify(value)}`);
}

/** Every name in a `when` must exist, and every value must be possible. Unlike `holds` it does not stop at the first test that fails. */
export function checkWhen(when: When, facts: Facts, known: Known = {}): void {
  for (const name of Object.keys(when)) look(facts, name, "fact");
  for (const [name, want] of Object.entries(when)) {
    const have = facts[name]!;
    if (want === null || (typeof want === "object" && !Object.keys(want).length)) throw new Error(`${name} has an empty test`);
    if (typeof want !== "object" || Array.isArray(want)) {
      for (const value of [want].flat()) checkValue(name, value, have, known);
      continue;
    }
    for (const [test, other] of Object.entries(want)) {
      look(TESTS, test, "test");
      if ((test === "under" || test === "over") && typeof other !== "number") throw new Error(`${test} needs a number`);
      if (test === "not" && typeof other === "object") throw new Error("not needs one value");
      if (["under", "over", "below"].includes(test) && typeof have !== "number") throw new Error(`${name} is not a number`);
      if (test === "not") checkValue(name, other, have, known);
      if (test === "same" || test === "differs" || test === "below") checkValue(name, look(facts, String(other), "fact"), have, {});
    }
  }
}
