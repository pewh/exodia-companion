import { checks } from "./checks";
import { cover } from "./cover";
import type { Action, Board, Expect } from "./data";
import { days } from "./days";
import { type Answer, type Kind, settled } from "./kind";
import { map } from "./map";
import { path } from "./path";
import { pick } from "./pick";
import { places } from "./places";
import { sums } from "./sums";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const KINDS: Record<Board["kind"], Kind<any, any>> = { checks, sums, path, places, days, cover, pick, map };
export const kindOf = (board: Board) => KINDS[board.kind];

/** Plays a list of actions from the start. A refused one changes nothing, except what its refusal `leaves`, and the next one goes on from there. */
export function play(board: Board, list: Action[], flag: boolean): { answer: Answer<unknown>; state: unknown } {
  const kind = kindOf(board);
  let state = kind.start(board);
  let answer: Answer<unknown> = { ok: true, unknown: false, nothing: false, problems: [], button: "", note: "", state };
  // A board with inputs always has an answer: what it shows before the first tap is a question too.
  for (const action of list.length || !settled(board) ? list : [{}]) state = (answer = kind.act(board, state, action, flag)).state;
  return { answer, state };
}

const show = (value: unknown) => (typeof value === "string" ? value : JSON.stringify(value));

/** What is not as expected, one line for each. */
export function misses(board: Board, { answer, state }: ReturnType<typeof play>, want: Expect, flag: boolean): string[] {
  const got: Expect = { ok: answer.ok, nothing: answer.nothing, button: answer.button, shorts: answer.problems.map((p) => p.short), ...kindOf(board).got(board, state, want, flag) };
  return (Object.keys(want) as (keyof Expect)[]).filter((name) => JSON.stringify(got[name]) !== JSON.stringify(want[name]))
    .map((name) => `expected ${name} ${show(want[name])}, got ${show(got[name])}`);
}

/** One line for each example that fails. */
export function runExamples(board: Board): string[] {
  return board.examples.flatMap(({ flag: only, do: list, then }, i) => [true, false].flatMap((flag) => {
    const name = flag ? "if-on" : "if-off";
    if (only && only !== name) return [];
    try {
      return misses(board, play(board, list, flag), then, flag).map((why) => `Example ${i + 1} (${name}): ${why}`);
    } catch (e) {
      return [`Example ${i + 1} (${name}): ${e instanceof Error ? e.message : e}`];
    }
  }));
}
