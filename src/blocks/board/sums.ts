import { setOf, startOf } from "./checks";
import type { Sum, SumsBoard } from "./data";
import { answer, type Kind } from "./kind";
import { ask, type Facts, holds, look, type Problem, side, type Value } from "./rules";

/** The fact that says how much is left until the next rung. */
export const missing = (name: string) => `missing ${name}`;
export const needs = (board: SumsBoard): string[] => board.steps.flatMap((s) => Object.keys(s.ladder?.[0]?.at ?? {}).map(missing));

/** A number, or the name of a fact that has it. */
export const amount = (facts: Facts, value: string | number) => Number(typeof value === "number" ? value : look(facts, value, "fact"));

/** How many rungs are reached. It stops at the first one that is not. */
export function climbed(sum: Sum, facts: Facts): number {
  const first = sum.ladder!.findIndex((rung) => Object.entries(rung.at).some(([name, from]) => Number(facts[name]) < amount(facts, from)));
  return first < 0 ? sum.ladder!.length : first;
}

/** What one step adds to the facts. */
export function step(board: SumsBoard, sum: Sum, facts: Facts): Facts {
  if (sum.ladder) {
    const count = climbed(sum, facts), next = sum.ladder[count];
    return {
      [sum.name]: count ? sum.ladder[count - 1]!.name : sum.none ?? "none",
      ...Object.fromEntries(Object.keys(sum.ladder[0]!.at).map((name) => [missing(name), next ? Math.max(0, amount(facts, next.at[name]!) - Number(facts[name])) : 0])),
    };
  }
  const nums = (names: string[] = []) => names.map((name) => Number(facts[name]));
  const given = (from: [string, string]) => {
    const ladder = board.steps.find((s) => s.name === from[0])!;
    return ladder.ladder!.slice(0, climbed(ladder, facts)).map((rung) => rung.gives?.[from[1]] ?? 0);
  };
  let value: number;
  if (sum.plus) value = nums(sum.plus).reduce((a, b) => a + b, 0);
  else if (sum.minus) value = nums(sum.minus).reduce((a, b) => a - b);
  else if (sum.divide) value = Number(facts[sum.divide[0]]) / Number(facts[sum.divide[1]]);
  // Times before divided: 7 percent of 1,100,000 is then 77,000 and not a little more.
  else if (sum.percent) value = (Number(facts[sum.percent[0]]) * amount(facts, sum.percent[1])) / 100;
  else if (sum.first) {
    const line = sum.first.find((l) => holds(l.when, facts))!;
    if (line.text !== undefined) return { [sum.name]: line.text };
    value = amount(facts, line.is!);
  }
  else if (sum.adds) value = given(sum.adds).reduce((a, b) => a + b, 0);
  else value = Math.max(0, ...given(sum.highest!));
  // 1.1 percent of 3000 is a hair over 33, and would round up to 34.
  if (sum.round) value = Number(value.toPrecision(14));
  return { [sum.name]: sum.round === "up" ? Math.ceil(value) : sum.round === "down" ? Math.floor(value) : value };
}

/** The inputs, and every step. */
export const workOut = (board: SumsBoard, inputs: Facts): Facts => board.steps.reduce((facts, sum) => ({ ...facts, ...step(board, sum, facts) }), inputs);

/** False if one of these refusals tests no step: then the reader never gets to the sum. */
export function reached(board: SumsBoard, problems: Problem[], flag: boolean): boolean {
  const steps = new Set([...board.steps.map((s) => s.name), ...needs(board)]);
  return problems.every(({ name }) => Object.entries(side(board.refusals[name]!.when, flag) ?? {}).some(([fact, test]) =>
    steps.has(fact) || (typeof test === "object" && !Array.isArray(test) && [test.same, test.differs, test.below].some((other) => other !== undefined && steps.has(other)))));
}

/** Inputs, and a sum with its checks. The state is what the reader has set, as in `checks`. */
export const sums: Kind<SumsBoard, Facts> = {
  start: startOf,
  facts: (board, state, action) => workOut(board, setOf(state, action)),
  act(board, state, action, flag) {
    const set = setOf(state, action), facts = workOut(board, set);
    return answer(board.refusals, board, ask(board.refusals, board.asks, facts, flag, !!action.anyway), facts, flag, set, set);
  },
  got(board, state, want, flag) {
    const facts = workOut(board, state), there = reached(board, ask(board.refusals, board.asks, facts, flag, false), flag);
    const pick = (names: object, from: Facts, what: string) => Object.fromEntries(Object.keys(names).map((name) => [name, look<Value>(from, name, what)]));
    return { ...(want.set && { set: pick(want.set, state, "input") }), ...(want.gives && { gives: there ? pick(want.gives, facts, "step") : {} }) };
  },
};
