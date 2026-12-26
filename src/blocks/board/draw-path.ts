import { add, addButton } from "../dom";
import type { PathBoard } from "./data";
import { control, type Frame } from "./frame";
import { icon } from "./icons";
import type { PathState } from "./path";
import { fill, holds, spell, type Value } from "./rules";

type Shown = NonNullable<PathBoard["show"]>[string];
const inDays = (n: number) => (n === 0 ? "today" : n === 1 ? "tomorrow" : n === -1 ? "yesterday" : n > 0 ? `in ${n} days` : `${-n} days ago`);

/** The states as boxes with the thing in one of them, and below it who can do what. */
export function drawPath({ body, next, send, aside, state, steps, onDraw }: Frame, board: PathBoard): void {
  const now = () => state() as PathState, dates = Object.values(board.days_until ?? {});
  const boxes = [false, true].flatMap((aside) => {
    const states = board.states.filter((s) => !!s.aside === aside), row = states.length ? add(body, "div", `exr-states${aside ? " is-aside" : ""}`) : body;
    return states.map(({ name, say }) => {
      const box = add(row, "div", "exr-state");
      add(box, "span", "exr-state-say", say);
      // A long name may break after an underscore, and not inside a word.
      if (name.toLowerCase() !== say.toLowerCase()) {
        const small = add(box, "span", "exr-small");
        name.split("_").forEach((word, i, all) => { small.append(word + (i < all.length - 1 ? "_" : "")); if (i < all.length - 1) add(small, "wbr"); });
      }
      return { box, name, mark: add(box, "span", "exr-mark") };
    });
  });
  const kept = add(body, "div", `exr-kept${board.show ? " is-shown" : ""}`);

  const people = [...new Set(Object.values(board.actions).filter((a) => a.days === undefined).flatMap((a) => a.by))];
  const doing = add(body, "div", "exr-doing");
  next.by ??= people[0] ?? "";
  if (people.length > 1) {
    const who = add(doing, "div", "exr-who");
    who.setAttribute("role", "group");
    who.setAttribute("aria-label", "You are");
    add(who, "span", "exr-say", "You are");
    const buttons = people.map((person) => {
      const button = addButton(who, "exr-choice", "", () => { next.by = person; aside(); });
      icon(button, "person");
      add(button, "span", "", person);
      return { button, person };
    });
    onDraw(() => buttons.forEach(({ button, person }) => button.setAttribute("aria-pressed", String(next.by === person))));
  }
  for (const [name, input] of Object.entries(board.inputs ?? {})) {
    next[name] ??= input.start;
    // A day is chosen as days from today.
    const place = add(doing, "div", "exr-asked");
    onDraw(control(place, input, () => next[name]!, (v) => { next[name] = v; aside(); }, dates.includes(name) ? inDays : undefined));
    // With own steps, what only somebody else's buttons ask for is not there.
    // A passing day is nobody's own step, so what it asks for is always there.
    const askers = Object.values(board.actions).filter((a) => a.asks_for?.includes(name));
    if (board.own_steps) onDraw(() => { place.hidden = !askers.some((a) => a.days !== undefined || [a.by].flat().includes(String(next.by))); });
  }
  const row = add(doing, "div", "exr-acts"), clock = add(body, "div", "exr-clock");
  const today = add(clock, "span", "exr-value");
  for (const [name, act] of Object.entries(board.actions)) {
    const alone = act.days !== undefined, button = addButton(alone ? clock : row, alone ? "exr-act is-clock" : "exr-act", "", () => send({
      do: name, by: alone ? [act.by].flat()[0]! : next.by!,
      ...Object.fromEntries((act.asks_for ?? []).map((key) => [key, dates.includes(key) ? now().today + Number(next[key]) : next[key]!])),
    }));
    const mine = () => !board.own_steps || alone || [act.by].flat().includes(String(next.by));
    if (board.own_steps || act.only) onDraw(() => { button.hidden = !mine() || (!!act.only && !holds(act.only, { ...now().kept, state: now().at })); });
    if (act.days) icon(button, "clock");
    add(button, "span", "", name);
  }
  clock.hidden = clock.childElementCount < 2;

  onDraw(() => {
    const { at, today: day, kept: facts } = now(), been = new Set((steps() as PathState[]).map((s) => s.at));
    for (const { box, name, mark } of boxes) {
      const here = name === at;
      box.classList.toggle("is-here", here);
      box.classList.toggle("is-past", !here && been.has(name));
      if (here) box.setAttribute("aria-current", "step"); else box.removeAttribute("aria-current");
      mark.replaceChildren();
      if (here) icon(mark, "person"); else if (been.has(name)) icon(mark, "yes", "was here");
    }
    kept.replaceChildren();
    const word = (name: string, value: Value) => (dates.includes(name) ? inDays(Number(value) - day) : spell(value));
    const moved = at !== board.start || Object.entries(facts).some(([name, value]) => value !== board.keeps?.[name]);
    const shown: Record<string, Shown> = board.show ?? (moved ? Object.fromEntries(Object.keys(facts).map((name) => [name, {}])) : {});
    for (const [name, { say, of, boxes, good, reached }] of Object.entries(shown)) {
      const chip = add(kept, "span", "exr-fact"), value = facts[name]!;
      if (good !== undefined) {
        chip.classList.add("is-card");
        chip.classList.toggle("is-good", value === good);
        icon(chip, value === good ? "yes" : "no");
      }
      add(chip, "span", "exr-small", say ? fill(say, facts) : name);
      if (boxes) for (const one of boxes) {
        const slot = add(chip, "span", "exr-slot", word(name, one));
        if (one === value) slot.setAttribute("aria-current", "true");
      } else if (of) {
        const pips = add(chip, "span", "exr-pips");
        for (let i = 0; i < of; i++) add(pips, "span", `exr-pip${i < Number(value) ? " is-on" : ""}`);
        add(chip, "strong", "", `${value} of ${of}`);
      } else add(chip, "strong", "", reached !== undefined && Number(value) <= day ? reached : word(name, value));
    }
    today.textContent = board.calendar ? board.calendar.stops.find((s) => s.day === day)?.say ?? `Day ${day}` : `Day ${day + 1}`;
  });
}
