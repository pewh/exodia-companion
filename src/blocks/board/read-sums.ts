import { startOf } from "./checks";
import type { Expect, Sum, SumsBoard } from "./data";
import { fields, list, needed, once, readAct, type Reading, text, within } from "./read";
import { checkValue, checkWhen, type Facts, type Known, look, type When } from "./rules";
import { missing, needs, step, workOut } from "./sums";

const OPS = ["plus", "minus", "divide", "percent", "first", "ladder", "adds", "highest"] as const;

/** The names of the steps and of what is missing on their ladders may not hide an input or each other. */
function unique(names: string[]): void {
  const twice = names.find((name, i) => names.indexOf(name) !== i);
  if (twice) throw new Error(`There are two things called "${twice}"`);
}

export function readSums(board: SumsBoard, r: Reading, known: Known): void {
  once(...Object.keys(board.inputs ?? {}), ...Object.keys(board.switches ?? {}));
  if (!Object.keys(board.inputs ?? {}).length) throw new Error("This board has no inputs");
  // The sum is not told that a refusal was passed, so it would stay away under an "Accepted".
  if (board.button !== undefined || Object.values(board.refusals).some((refusal) => refusal.skip)) throw new Error("A sums board has no button that passes a refusal");
  let facts: Facts = startOf(board);
  const inputs = Object.keys(facts), names = [...inputs];
  needed(board.steps, "steps").forEach((v, i) => {
    const one = fields(v, `Step ${i + 1}`, `name say unit when round none src ${OPS.join(" ")}`), name = text(one, "name", `Step ${i + 1}`), where = `Step "${name}"`;
    names.push(name);
    unique(names);
    const ops = OPS.filter((op) => one[op] !== undefined);
    if (ops.length !== 1) throw new Error(`${where} has ${ops.length ? "more than one" : "none"} of ${OPS.join(", ")}`);
    for (const part of ["say", "unit", "none"]) if (one[part] !== undefined) text(one, part, where);
    if (one.round !== undefined && !["up", "down"].includes(String(one.round))) throw new Error(`${where}: round is not up or down`);
    const sum = one as unknown as Sum;
    let never: string | undefined;
    within(where, () => { never = readStep(board, sum, facts, inputs, known); });
    if (never) throw new Error(`${where} ${never}`);
    if (sum.ladder) {
      known[name] = [sum.none ?? "none", ...sum.ladder.map((rung) => rung.name)];
      names.push(...Object.keys(sum.ladder[0]!.at).map(missing));
      unique(names);
    }
    if (wordsOf(sum)) known[name] = wordsOf(sum)!;
    facts = { ...facts, ...step(board, sum, facts) };
  });
  for (const s of board.steps) if (s.when !== undefined) within(`Step "${s.name}"`, () => checkWhen(fields(s.when, "when") as When, facts, known));
  for (const [name, { when }] of Object.entries(board.inputs)) if (when) within(`Input "${name}"`, () => checkWhen(when, facts, known));
  readAct(board, facts, known, "", r);
}

/** One step, against the facts that are there before it. It returns what is said of the step itself, without a colon. */
function readStep(board: SumsBoard, sum: Sum, facts: Facts, inputs: string[], known: Known): string | undefined {
  const number = (name: unknown) => {
    if (typeof look(facts, String(name), "fact") !== "number") throw new Error(`${name} is not a number`);
    return String(name);
  };
  const amount = (value: unknown) => { if (typeof value !== "number") number(value); };
  const pair = (value: unknown, what: string) => {
    const two = list(value, what);
    if (two.length !== 2) throw new Error(`${what} needs two names`);
    return two;
  };
  for (const op of ["plus", "minus"] as const) if (sum[op] !== undefined) {
    if (!list(sum[op], op).map(number).length) throw new Error(`${op} is empty`);
  }
  if (sum.divide !== undefined) {
    const [top, bottom] = pair(sum.divide, "divide").map(number) as [string, string], input = inputs.includes(bottom) ? board.inputs[bottom] : undefined;
    const zero = !input || (input.choices ? input.choices.includes(0) : !(Number(input.min) > 0 || Number(input.max) < 0));
    if (zero && top !== undefined) return "can divide by 0";
  }
  if (sum.percent !== undefined) { const [of, rate] = pair(sum.percent, "percent"); number(of); amount(rate); }
  if (sum.first !== undefined) {
    const lines = list(sum.first, "first").map((v) => fields(v, "A line of first", "when is text bad")), words = lines.filter((line) => line.text !== undefined).length;
    if (words && (words !== lines.length || lines.some((line) => line.is !== undefined))) throw new Error("every line has is, or every line has text");
    if (words && sum.round !== undefined) throw new Error("words cannot be rounded");
    for (const line of lines) {
      checkWhen(fields(line.when, "when") as When, facts, known);
      if (!words) amount(line.is);
      else if (typeof line.text !== "string" || !line.text) throw new Error("a text is not a word");
      if (line.bad !== undefined && (!words || typeof line.bad !== "boolean")) throw new Error("bad is not true or false");
    }
    const last = lines.at(-1);
    if (!last || Object.keys(last.when as object).length) return "has no line for everything else";
  }
  if (sum.ladder !== undefined) {
    const rungs = list(sum.ladder, "ladder").map((v) => fields(v, "A rung", "name at gives"));
    if (!rungs.length) throw new Error("ladder is empty");
    const wanted = (rung: Record<string, unknown>) => Object.keys(fields(rung.at, "at")).sort().join();
    unique(rungs.map((rung) => text(rung, "name", "A rung")));
    for (const rung of rungs) {
      if (!wanted(rung) || wanted(rung) !== wanted(rungs[0]!)) throw new Error("every rung needs the same facts");
      for (const [name, from] of Object.entries(rung.at as object)) { number(name); amount(from); }
      for (const value of Object.values(fields(rung.gives ?? {}, "gives"))) if (typeof value !== "number") throw new Error("gives holds numbers only");
    }
  }
  for (const op of ["adds", "highest"] as const) if (sum[op] !== undefined) {
    const [from, what] = pair(sum[op], op), ladder = board.steps.slice(0, board.steps.indexOf(sum)).find((s) => s.name === from)?.ladder;
    if (!ladder) throw new Error(`"${from}" is no ladder before this step`);
    if (!ladder.some((rung) => Object.hasOwn(rung.gives ?? {}, String(what)))) throw new Error(`no rung gives "${what}"`);
  }
  return undefined;
}

/** The words that a step can give. A step that gives numbers has none. */
const wordsOf = (sum: Sum): string[] | undefined => (sum.first?.[0]?.text === undefined ? undefined : sum.first.map((line) => line.text!));

/** The names of an expected `gives` are steps, or what is missing on a ladder. */
export function expectSums(board: SumsBoard, want: Record<string, unknown>, known: Known): void {
  const start = startOf(board), facts = workOut(board, start), steps = [...board.steps.map((s) => s.name), ...needs(board)];
  for (const [name, value] of Object.entries(fields((want as Expect).set ?? {}, "set"))) checkValue(name, value, look(start, name, "input"), known);
  const ladders = Object.fromEntries(board.steps.flatMap((s) => {
    const names = s.ladder ? [s.none ?? "none", ...s.ladder.map((rung) => rung.name)] : wordsOf(s);
    return names ? [[s.name, names]] : [];
  }));
  for (const [name, value] of Object.entries(fields((want as Expect).gives ?? {}, "gives"))) {
    if (!steps.includes(name)) throw new Error(`No step called "${name}"`);
    checkValue(name, value, facts[name]!, ladders);
  }
}
