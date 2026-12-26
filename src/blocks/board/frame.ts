import { add, addButton } from "../dom";
import type { Action, Board, Input } from "./data";
import { NEXT } from "./days";
import { misses, play } from "./examples";
import { icon } from "./icons";
import { settled } from "./kind";
import { named, type Page, pageOf } from "./page";
import { type Facts, spell, type Value } from "./rules";

/** What every board has: the flag, undo, the answer, switches and goals. The picture goes into `body`. */
export interface Frame {
  body: HTMLElement;
  /** What the next action gets, and what the picture remembers. */
  next: Facts;
  /** `again`: this replaces the last action if it set the same things, so one slide is one step to undo. */
  send(action: Action, again?: boolean): void;
  /** Draws every board of the note again, after a change of `next`. */
  redraw(): void;
  /** Draws again after a choice that the last answer did not have. */
  aside(): void;
  /** What was done so far. */
  list(): Action[];
  state(): unknown;
  /** The state at the start and after every action. */
  steps(): unknown[];
  flag(): boolean;
  /** Runs now and after every change. */
  onDraw(run: () => void): void;
}

/** Whether this just happens, such as a day that passes. Nobody asked for it, so there is no yes to it. */
const happens = (board: Board, action?: Action) =>
  board.kind === "days" ? action?.do === NEXT : board.kind === "path" && board.actions[String(action?.do)]?.days !== undefined;

const same = (a: Action | undefined, b: Action) => !!a && Object.keys(a).join() === Object.keys(b).join();

/** What is remembered belongs to these names. With other ones, what the reader did before may mean nothing or something else. */
function memory(board: Board): string {
  const keys = (v?: object) => Object.keys(v ?? {}), has = board.kind === "places" ? [board.days, keys(board.owners), keys(board.containers), keys(board.things), keys(board.labels), keys(board.actions)]
    : board.kind === "path" ? [board.calendar, board.inputs, board.states.map((s) => s.name), Object.entries(board.actions).map(([name, { by, asks_for }]) => [name, by, asks_for])] : board.kind === "days" ? [board.month, board.start, keys(board.lanes), keys(board.states), keys(board.actions)]
    : board.kind === "cover" ? [keys(board.spots), keys(board.covers), board.things, keys(board.actions)]
    : board.kind === "pick" ? [board.rules, board.inputs, keys(board.fields), keys(board.states), keys(board.actions)] : board.kind === "map" ? [keys(board.boxes), keys(board.people)] : [board.inputs];
  // With another start of a switch, "Start again" must not go back to the old one.
  return JSON.stringify([board.kind, board.title, Object.entries(board.switches ?? {}).map(([name, { start }]) => [name, start]), has]);
}

export function frame(parent: HTMLElement, board: Board, path: string, fail: (why: unknown) => void): Frame & { start(): () => void } {
  const page: Page = pageOf(path), name = memory(board);
  const switches = Object.entries(board.switches ?? {});
  if (!page.boards.has(name)) page.boards.set(name, { list: [], done: [], next: named() });
  const played = page.boards.get(name)!;
  for (const [key, { start }] of switches) played.next[key] ??= start;
  if (board.flag) page.flags[board.flag] ??= true;
  const flag = () => (board.flag ? page.flags[board.flag]! : true);
  // The note may have changed since these actions were made.
  try { play(board, played.list, flag()); } catch { played.list = []; }

  const root = add(parent, "div", "exr exr-board"), top = add(root, "div", "exr-top");
  add(top, "div", "exr-title", board.title);
  const tool = (label: string, picture: "undo" | "again", run: () => void) => {
    const button = addButton(top, "exr-tool", "", () => { run(); why = false; played.aside = false; page.changed(); });
    button.setAttribute("aria-label", label);
    button.title = label;
    icon(button, picture);
    return button;
  };
  const undo = tool("Undo", "undo", () => { played.list = played.list.slice(0, -1); });
  // Choices, sliders and switches go back too. Only the flag stays, which is one for the whole note.
  const again = tool("Start again", "again", () => {
    played.list = [];
    for (const key of Object.keys(played.next)) delete played.next[key];
    Object.assign(played.next, played.fresh);
  });
  // Nothing chosen is "" after a choice was taken back, and missing before the first one.
  const touched = () => Object.entries(played.next).some(([key, value]) => (played.fresh?.[key] ?? "") !== value);
  const paintFlag = board.flag && toggle(top, (on) => `${board.flag} ${on ? "on" : "off"}`, flag, (on) => { page.flags[board.flag!] = on; page.changed(); });

  const says = add(root, "div", "exr-answer"), verdict = add(says, "div", "exr-verdict"), more = add(says, "div", "exr-more-row"), reasons = add(says, "div", "exr-reasons");
  verdict.setAttribute("role", "status");
  // On a map the sentences come by themselves. Elsewhere they come after "Why?".
  if (board.kind === "map") reasons.setAttribute("role", "status");
  const body = add(root, "div", "exr-picture"), under = add(root, "div", "exr-switches");
  const paintSwitches = switches.map(([key, { say }]) => toggle(under, () => say, () => played.next[key] === true, (v) => {
    played.next[key] = v;
    // Nothing else is sent on a board with inputs, so there a switch is an input.
    if (settled(board)) send({}); else aside();
  }));
  const goals = add(root, "div", "exr-goals");
  if (board.note) add(root, "div", "exr-small", board.note);

  let why = false, now: ReturnType<typeof play>;
  const draws: (() => void)[] = [];
  const steps = () => [[], ...played.list].map((_, i) => play(board, played.list.slice(0, i), flag()).state);

  /** The answer on top was for other choices than the ones now. */
  function aside(): void {
    played.aside = true;
    why = false;
    page.changed();
  }

  function send(action: Action, repeat = false): void {
    const full = { ...action, ...Object.fromEntries(switches.map(([key]) => [key, played.next[key]!])) };
    played.list = [...(repeat && same(played.list.at(-1), full) ? played.list.slice(0, -1) : played.list), full];
    why = false;
    played.aside = false;
    page.changed();
  }

  function paint(): void {
    now = play(board, played.list, flag());
    // There a switch is an input, so undo takes it back too.
    if (settled(board)) for (const [key] of switches) played.next[key] = (now.state as Facts)[key]!;
    const { answer } = now, tapped = document.activeElement, began = played.list.length > 0 || settled(board), old = !!played.aside && began && !settled(board);
    if (paintFlag) paintFlag();
    undo.disabled = !played.list.length;
    again.disabled = !played.list.length && !touched();
    says.className = `exr-answer ${!began || old ? "" : answer.title || answer.unknown ? "is-open" : answer.ok ? "is-ok" : "is-no"}`;
    verdict.replaceChildren();
    if (!began) add(verdict, "span", "exr-small", board.kind === "map" ? "Tap a box" : "Try something");
    else if (old) add(verdict, "span", "exr-small", "Changed. Now tap an action.");
    else if (answer.title) {
      add(verdict, "strong", "", answer.title);
      if (answer.note) add(verdict, "span", "exr-small", answer.note);
    } else if (answer.ok) {
      icon(verdict, "yes");
      add(verdict, "strong", "", `${happens(board, played.list.at(-1)) ? "Done" : "Accepted"}${answer.nothing ? ", nothing changed" : ""}`);
      if (answer.note) add(verdict, "span", "exr-small", answer.note);
    } else {
      icon(verdict, answer.unknown ? "wait" : "no");
      answer.problems.forEach((p) => add(verdict, "strong", "", p.short));
    }
    more.replaceChildren();
    if (!answer.ok && !old) {
      const ask = addButton(more, "exr-ask", "Why?", () => { why = !why; paint(); more.querySelector("button")?.focus(); });
      ask.setAttribute("aria-expanded", String(why));
      if (answer.button) addButton(more, "exr-go", answer.button, () => {
        const last = played.list.at(-1)!;
        played.list = [...played.list, { ...last, anyway: true }];
        page.changed();
      });
    }
    reasons.replaceChildren();
    if (began) answer.lines?.forEach((line) => add(reasons, "div", "", line));
    // Another board of this note may have changed a choice, and then these reasons are old.
    if (why && !old) for (const p of answer.problems) {
      add(reasons, "div", "", p.text);
      if (p.quote) add(reasons, "div", "exr-small", `The answer says: ${p.quote}`);
    }
    paintSwitches.forEach((run) => run());
    if (played.list.length) for (const goal of board.goals ?? [])
      if (!played.done.includes(goal.say) && !misses(board, now, goal.reach, flag()).length) played.done.push(goal.say);
    goals.replaceChildren();
    if (board.goals?.length) {
      const done = board.goals.filter((g) => played.done.includes(g.say)).length;
      add(goals, "strong", "", `Can you? ${done}/${board.goals.length}`);
      for (const { say } of board.goals) {
        const reached = played.done.includes(say), chip = add(goals, "span", `exr-goal${reached ? " is-done" : ""}`);
        icon(chip, reached ? "yes" : "wait", reached ? "Done" : "Not yet");
        add(chip, "span", "", say);
      }
    }
    draws.forEach((run) => run());
    // A button may turn off or go away under the keyboard, which would then be nowhere.
    const held = tapped === document.activeElement || document.activeElement === document.body;
    if (held && tapped instanceof HTMLButtonElement && (tapped === undo || tapped === again || body.contains(tapped)) && (tapped.disabled || tapped.closest("[hidden]")))
      [...body.querySelectorAll<HTMLElement>("button:not(:disabled)")].find((b) => !b.closest("[hidden]"))?.focus({ preventScroll: true });
  }

  ownKeys(root);

  return {
    body, next: played.next, send, redraw: page.changed, aside, list: () => played.list, state: () => now.state, steps, flag, onDraw: (run) => { draws.push(run); },
    start() {
      const forget = () => { page.boards.delete(name); };
      // Drawn once, `next` holds how everything starts.
      played.fresh ??= Object.assign(named(), played.next) as Facts;
      try { paint(); } catch (why) { forget(); throw why; }
      return page.watch(paint, (why) => { forget(); fail(why); });
    },
  };
}

/** In editing view these keys would also move Obsidian's cursor. */
export function ownKeys(root: HTMLElement): void {
  root.onkeydown = (e) => {
    if (!e.metaKey && !e.ctrlKey && !e.altKey && /^(Arrow|Home|End|Enter| )/.test(e.key)) e.stopPropagation();
  };
}

/** Something that is on or off. Returns what shows the present state. */
export function toggle(parent: HTMLElement, say: (on: boolean) => string, get: () => boolean, set: (on: boolean) => void): () => void {
  const button = addButton(parent, "exr-switch", "", () => set(!get()));
  button.setAttribute("role", "switch");
  add(button, "span", "exr-knob");
  const text = add(button, "span");
  return () => {
    button.setAttribute("aria-checked", String(get()));
    text.textContent = say(get());
  };
}

/** A question with a button for each answer. Returns what shows the present one. */
export function choice(parent: HTMLElement, say: string, values: Value[], get: () => Value, set: (v: Value) => void, show = (v: Value) => (v === true ? "yes" : v === false ? "no" : spell(v))): () => void {
  const row = add(parent, "div", "exr-input");
  add(row, "span", "exr-say", say);
  const group = add(row, "div", "exr-choices");
  group.setAttribute("role", "group");
  group.setAttribute("aria-label", say);
  const buttons = values.map((value) => {
    const word = show(value), button = addButton(group, "exr-choice", word, () => set(value));
    button.setAttribute("aria-label", `${say}, ${word}`);
    return { button, value };
  });
  return () => buttons.forEach(({ button, value }) => button.setAttribute("aria-pressed", String(get() === value)));
}

/** What an input of a board needs: a slider for a number, or else a button for each choice. `slid`: more of these may follow at once. */
export function control(parent: HTMLElement, input: Input, get: () => Value, set: (v: Value, slid: boolean) => void, show = (v: number) => `${spell(v)} ${input.unit ?? ""}`.trim()): () => void {
  return typeof input.start === "number" && !input.choices ? slider(parent, input.say, input, () => Number(get()), (v) => set(v, true), show)
    : choice(parent, input.say, input.choices ?? [true, false], get, (v) => set(v, false));
}

/** Runs `paint`, which draws these parts anew, and puts the keyboard back: on the button with the same name, or else on the `other` one. */
export function keepFocus(parts: HTMLElement[], paint: () => void, other?: (had: HTMLElement, buttons: HTMLElement[]) => HTMLElement | undefined): void {
  const had = document.activeElement as HTMLElement | null, inside = !!had && parts.some((part) => part.contains(had));
  paint();
  if (!inside) return;
  const nameOf = (el: HTMLElement) => el.getAttribute("aria-label") ?? el.textContent, buttons = parts.flatMap((part) => [...part.querySelectorAll<HTMLElement>("button")]);
  (buttons.find((b) => nameOf(b) === nameOf(had)) ?? other?.(had, buttons))?.focus({ preventScroll: true });
}

/** A slider with its value next to it. */
export function slider(parent: HTMLElement, say: string, { min = 0, max = 0, step = 1 }: { min?: number; max?: number; step?: number }, get: () => number, set: (v: number) => void, show: (v: number) => string = spell): () => void {
  const row = add(parent, "label", "exr-input");
  add(row, "span", "exr-say", say);
  const input = add(row, "input", "exr-slider"), value = add(row, "span", "exr-value");
  Object.assign(input, { type: "range", min: String(min), max: String(max), step: String(step) });
  input.setAttribute("aria-label", say);
  input.oninput = () => set(Number(input.value));
  return () => {
    input.value = String(get());
    value.textContent = show(get());
    input.setAttribute("aria-valuetext", show(get()));
  };
}
