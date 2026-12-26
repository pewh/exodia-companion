import type { Action, AnyBoard, Expect, Note } from "./data";
import { type ByFlag, type Facts, fill, holds, type Problem, type Refusal, side } from "./rules";

/** `nothing`: accepted, but it changed nothing. `button`: the text of the button that passes the only problem. `title`: what the answer is about, where nobody asked for a yes. `lines`: more about it. */
export interface Answer<S> { ok: boolean; unknown: boolean; nothing: boolean; problems: Problem[]; button: string; note: string; state: S; title?: string; lines?: string[] }

/** What each kind of board has to say. Nothing here draws. */
export interface Kind<B extends AnyBoard, S> {
  start(board: B): S;
  /** Everything a test or a text can name for this action. */
  facts(board: B, state: S, action: Action, flag: boolean): Facts;
  act(board: B, state: S, action: Action, flag: boolean): Answer<S>;
  /** The real value of each thing that `want` asks for. */
  got(board: B, state: S, want: Expect, flag: boolean): Expect;
}

/** Inputs that the reader sets, and an answer that is there before the first tap. There a switch is an input. */
export const settled = ({ kind }: { kind: string }): boolean => kind === "checks" || kind === "sums";

/** The board has no rule for this, so it says neither yes nor no. */
export const noRule = <S>(state: S): Answer<S> => ({
  ok: false, unknown: true, nothing: false, button: "", note: "", state,
  problems: [{ name: "", short: "Not in this sample", text: "Undo a step, or start again.", quote: "" }],
});

/** The answer to an action, from its problems and notes. `next` is the state if it is accepted. */
export function answer<S>(refusals: Record<string, Refusal>, act: { button?: ByFlag<string>; notes?: Note[] }, problems: Problem[], facts: Facts, flag: boolean, now: S, next: S): Answer<S> {
  const ok = !problems.length, only = problems.length === 1 ? refusals[problems[0]!.name] : undefined;
  const note = ok ? pick(act.notes, facts, flag) : undefined;
  return {
    ok, problems, unknown: problems.some((p) => refusals[p.name]?.unknown), nothing: !!note?.nothing,
    button: only?.skip ? side(act.button, flag) ?? "" : "", note: note ? fill(note.say, facts) : "",
    ...(note?.title && { title: fill(note.title, facts) }),
    state: ok && !note?.nothing ? next : now,
  };
}

/** The first line that holds. */
export const pick = <T extends { when: Note["when"]; flag?: string }>(lines: T[] | undefined, facts: Facts, flag: boolean): T | undefined =>
  lines?.find((l) => (!l.flag || l.flag === (flag ? "if-on" : "if-off")) && holds(l.when, facts));

/** The switches of an action: what it says, or else how the board starts. */
export const switches = (board: AnyBoard, action: Action): Facts =>
  Object.fromEntries(Object.entries(board.switches ?? {}).map(([name, { start }]) => [name, action[name] ?? start]));

/** An action may only hold names that mean something. */
export function onlyKnown(action: Action, names: string[]): void {
  for (const name of Object.keys(action)) if (!names.includes(name)) throw new Error(`No input called "${name}"`);
}
