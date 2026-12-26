import { ICONS, type IconName } from "./board/data";
import { ownKeys, toggle } from "./board/frame";
import { icon, seats } from "./board/icons";
import { named, pageOf } from "./board/page";
import { fields, isFields, list, text } from "./board/read";
import { type ByFlag, side } from "./board/rules";
import { add, addButton } from "./dom";

export interface Box { name: string; people: number; places: number; things: { name: string; icon: IconName }[] }
export interface Case { name: string; say: string; today: ByFlag<Box[]>; tomorrow: ByFlag<Box[]> }
export interface Change { title: string; flag?: string; cases: Case[] }

const HUES = 4;
const hasSides = (v: unknown) => isFields(v) && ("if-on" in v || "if-off" in v);

/** Turns the data of a block into cases, or says what is wrong with it. */
export function readChange(data: unknown): Change {
  const from = fields(data, "This block", "title flag cases"), title = text(from, "title", "This block");
  const flag = from.flag === undefined ? undefined : text(from, "flag", "This block"), names = new Set<string>();
  const cases = list(from.cases, "The cases").map((v, i): Case => {
    const name = text(fields(v, `Case ${i + 1}`), "name", `Case ${i + 1}`), where = `Case "${name}"`, one = fields(v, where, "name say today tomorrow");
    if (names.has(name)) throw new Error(`Two cases are called "${name}"`);
    names.add(name);
    const day = (when: "today" | "tomorrow"): ByFlag<Box[]> => {
      const boxes = one[when];
      if (!isFields(boxes)) return readBoxes(boxes, `${where} has no boxes for ${when}`);
      // Python reads a bare `on` as true, so both forms are caught.
      if (Object.keys(boxes).some((n) => ["true", "false", "on", "off"].includes(n))) throw new Error(`${where}: Use if-on and if-off`);
      fields(boxes, `${where}, ${when}`, "if-on if-off");
      if (!flag) throw new Error("This block has no flag, so if-on and if-off mean nothing");
      const half = (which: "if-on" | "if-off") => readBoxes(boxes[which], `${where} has no boxes for ${when}, ${which}`);
      return { "if-on": half("if-on"), "if-off": half("if-off") };
    };
    return { name, say: text(one, "say", where), today: day("today"), tomorrow: day("tomorrow") };
  });
  if (!cases.length) throw new Error("This block has no cases");
  return { title, ...(flag && { flag }), cases };
}

function readBoxes(v: unknown, none: string): Box[] {
  const boxes = list(v, "The boxes"), names = new Set<string>();
  if (!boxes.length) throw new Error(none);
  return boxes.map((b, i): Box => {
    const name = text(fields(b, `Box ${i + 1}`), "name", `Box ${i + 1}`), where = `Box "${name}"`, box = fields(b, where, "name people places things");
    if (names.has(name)) throw new Error(`Two boxes are called "${name}"`);
    names.add(name);
    const count = (field: "people" | "places") => {
      const n = box[field];
      if (typeof n !== "number" || !Number.isInteger(n) || n < 0) throw new Error(`${where}: ${field} is not a whole number`);
      return n;
    };
    const people = count("people"), places = count("places");
    if (people > places) throw new Error(`${where} has ${people} people and ${places} places`);
    const things = list(box.things, `${where}: things`).map((t, j) => {
      const at = `${where}, thing ${j + 1}`, thing = fields(t, at, "name icon"), picture = ICONS.find((known) => known === thing.icon);
      if (!picture) throw new Error(`${where}: No icon called "${thing.icon}"`);
      return { name: text(thing, "name", at), icon: picture };
    });
    return { name, people, places, things };
  });
}

/** The boxes of today, and with one tap those of tomorrow. The returned function stops it from following the note. */
export function drawChange(parent: HTMLElement, data: unknown, path: string, fail: (why: unknown) => void): () => void {
  const { title, flag, cases } = readChange(data), page = pageOf(path), key = `change: ${title}`;
  if (!page.boards.has(key)) page.boards.set(key, { list: [], done: [], next: named() });
  const { next } = page.boards.get(key)!;
  if (flag) page.flags[flag] ??= true;
  const on = () => (flag ? page.flags[flag]! : true);
  const now = () => cases.find((c) => c.name === next.case) ?? cases[0]!;
  // One colour for one name, so the reader can follow a box from today to tomorrow.
  const namesOf = ({ today, tomorrow }: Case) => [...new Set([today, tomorrow].flatMap((d) => [true, false].flatMap((s) => side(d, s)!.map((b) => b.name))))];

  const root = add(parent, "div", "exr exr-board exr-change"), top = add(root, "div", "exr-top");
  ownKeys(root);
  add(top, "div", "exr-title", title);
  const paintFlag = flag && toggle(top, (v) => `${flag} ${v ? "on" : "off"}`, on, (v) => { page.flags[flag] = v; page.changed(); });
  const flagButton = top.querySelector<HTMLElement>("[role=switch]");
  const bar = add(root, "div", "exr-change-bar"), choices = add(bar, "div", "exr-choices");
  const picks = cases.length < 2 ? [] : cases.map(({ name }) => ({ name, button: addButton(choices, "exr-choice", name, () => { next.case = name; next.tomorrow = false; page.changed(); }) }));
  const go = addButton(bar, "exr-go", "", () => { next.tomorrow = !next.tomorrow; page.changed(); });
  const line = add(root, "div", "exr-answer"), day = add(line, "strong"), say = add(line, "span");
  day.setAttribute("role", "status");
  const boxes = add(root, "div", "exr-places");

  function paint(): void {
    const at = now(), later = next.tomorrow === true, names = namesOf(at);
    if (paintFlag) paintFlag();
    if (flagButton) flagButton.hidden = !hasSides(at.today) && !hasSides(at.tomorrow);
    for (const { name, button } of picks) button.setAttribute("aria-pressed", String(name === at.name));
    go.textContent = later ? "Back to today" : "Tomorrow";
    day.textContent = later ? "Tomorrow" : "Today";
    say.textContent = at.say;
    boxes.replaceChildren();
    for (const { name, people, places, things } of side(later ? at.tomorrow : at.today, on())!) {
      const box = add(boxes, "div", `exr-box is-hue${names.indexOf(name) % HUES}`);
      box.dataset.box = name;
      add(box, "div", "exr-id", name);
      seats(box, people, places);
      const floor = add(box, "div", "exr-things");
      for (const thing of things) {
        const one = add(floor, "div", "exr-thing");
        icon(one, thing.icon);
        add(one, "span", "", thing.name);
      }
    }
  }
  paint();
  return page.watch(paint, fail);
}
