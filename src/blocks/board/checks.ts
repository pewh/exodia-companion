import type { Action, ChecksBoard, SumsBoard } from "./data";
import { answer, type Kind, onlyKnown } from "./kind";
import { ask, askName, type Facts, holds, look, side } from "./rules";

/** What the reader can set, as the board starts. */
export const startOf = (board: ChecksBoard | SumsBoard): Facts => Object.fromEntries(Object.entries({ ...board.inputs, ...board.switches }).map(([name, { start }]) => [name, start]));

/** What is set after this action. */
export function setOf(state: Facts, { do: _do, by: _by, anyway: _anyway, ...set }: Action): Facts {
  onlyKnown(set, Object.keys(state));
  return { ...state, ...set };
}

/** Inputs, and checks in order. The state is what the reader has set, so it stays after a refusal. */
export const checks: Kind<ChecksBoard, Facts> = {
  start: startOf,
  facts: (_, state, action) => setOf(state, action),
  act(board, state, action, flag) {
    const facts = this.facts(board, state, action, flag);
    return answer(board.refusals, board, ask(board.refusals, board.asks, facts, flag, !!action.anyway), facts, flag, facts, facts);
  },
  got: (_, state, want) => (want.set ? { set: Object.fromEntries(Object.keys(want.set).map((name) => [name, look(state, name, "input")])) } : {}),
};

export interface Lamp { say: string; is: "passed" | "failed" | "not reached" }

/** Every check that is there, in order, and how far the present inputs get. */
export function lamps(board: ChecksBoard | SumsBoard, facts: Facts, flag: boolean): Lamp[] {
  const { first, all } = side(board.asks, flag) ?? {}, failed = new Map(ask(board.refusals, board.asks, facts, flag, false).map((p) => [p.name, p.short]));
  let over = false;
  return (first ?? all ?? []).filter((line) => { const { when, only } = board.refusals[askName(line)]!; return side(when, flag) && (!only || holds(only, facts)); }).map((line): Lamp => {
    const name = askName(line), pass = board.refusals[name]!.pass!;
    if (over) return { say: pass, is: "not reached" };
    if (!failed.has(name)) return { say: pass, is: "passed" };
    over = !!first || (typeof line === "object" && !!line.stop);
    return { say: failed.get(name)!, is: "failed" };
  });
}
