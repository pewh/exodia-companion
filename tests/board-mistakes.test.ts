import { expect, test } from "vitest";
import { readBoard } from "../src/blocks/board/data";
import { runExamples } from "../src/blocks/board/examples";
import { badges, change, guest, house, keepers, lent, order, outage, payday, post, prices, rooms, shelves, tins } from "./tea";

const WRONG = [undefined, null, 5, "x", true, [], {}], RAW = /is not a function|Cannot (read|set|convert|use)|not iterable/;
const paths = (v: unknown, at: string[] = []): string[][] => (v && typeof v === "object" ? Object.entries(v).flatMap(([name, one]) => [[...at, name], ...paths(one, [...at, name])]) : []);
/** What the author of a board reads after this mistake. */
function said(board: object, path: string[], value: unknown): string {
  const copy = structuredClone(board), last = path.at(-1)!;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  path.slice(0, -1).reduce((at, name) => at[name], copy as any)[last] = value;
  try { return runExamples(readBoard(copy)).join("; "); } catch (e) { return (e as Error).message; }
}

test.each(Object.entries({ order, guest, shelves, keepers, post, tins, lent, rooms, prices, house, payday, badges, outage }))("a mistake anywhere in %s is told in words", (_, board) => {
  const raw = paths(board).flatMap((path) => WRONG.map((value) => `${path.join(".")} = ${JSON.stringify(value)}: ${said(board, path, value)}`)).filter((line) => RAW.test(line));
  expect(raw).toEqual([]);
});
test.each([
  ["days", lent, "states.used.active", "no", 'State "used": active is not true or false'], ["days", lent, "states.booked.waits", 1, 'State "booked": waits is not true or false'],
  ["days", lent, "actions.lend.to", undefined, 'Action "lend" has no to'], ["days", lent, "actions.lend.to", [], 'Action "lend" has no to'], ["pick", prices, "actions.save.to", undefined, 'Action "save" has no to'], ["pick", prices, "actions.approve.to", [], 'Action "approve" has no to'],
  ["path", order, "states.0.aside", "no", "State 1: aside is not true or false"], ["places", shelves, "refusals.wet.skip", "no", 'Refusal "wet": skip is not true or false'], ["places", shelves, "refusals.wet.unknown", "no", 'Refusal "wet": unknown is not true or false'],
  ["places", shelves, "actions.max.notes.1.nothing", "no", 'Note 2 of "max": nothing is not true or false'], ["days", lent, "night", { to: [] }, "The night has no to"],
])("%s: a part that could never work is refused", (_, board, path, value, why) => { expect(() => readBoard(change(board, path, value))).toThrow(why); });

const ALL = "plus, minus, divide, percent, first, ladder, adds, highest";
test.each([
  [payday, "steps.0.divide", ["left", "days"], 'Step "average": No fact called "left"'],
  [payday, "steps.2.plus", ["cups"], `Step "fee" has more than one of ${ALL}`],
  [payday, "steps.2.percent", undefined, `Step "fee" has none of ${ALL}`],
  [payday, "steps.0.name", "cups", 'There are two things called "cups"'],
  [payday, "inputs.days.choices", [0, 1, 2], 'Step "average" can divide by 0'],
  [payday, "steps.1.first", [{ when: { card: true }, is: 3 }], 'Step "rate" has no line for everything else'],
  [badges, "steps.0.ladder.1.at", { cups: 50 }, 'Step "badge": every rung needs the same facts'],
  [badges, "steps.2.highest", ["badge", "tea"], 'Step "best": no rung gives "tea"'],
  [payday, "button", "Go on anyway", "A sums board has no button that passes a refusal"],
  [payday, "refusals.little.skip", true, "A sums board has no button that passes a refusal"],
  [outage, "examples.0.then.gives", { cake: "Stop" }, 'cake is never "Stop"'],
  [outage, "goals.0.reach.gives", { tea: "Cold" }, 'tea is never "Cold"'],
  [outage, "steps.0.first.0", { when: { oven: false }, is: 0 }, 'Step "cake": every line has is, or every line has text'],
  [outage, "steps.0.first.0", { when: { oven: false }, is: 0, text: "Stops" }, 'Step "cake": every line has is, or every line has text'],
  [outage, "steps.0.first.1.text", 3, 'Step "cake": a text is not a word'],
  [outage, "steps.0.round", "up", 'Step "cake": words cannot be rounded'],
  [order, "show", { milk: {} }, 'No kept value called "milk"'],
  [order, "actions.ring.only", { milk: 1 }, 'No fact called "milk"'],
  [order, "actions.ring.only", { by: "guest" }, 'No fact called "by"'],
  [order, "actions.ring.only", { open: true }, 'No fact called "open"'],
  [order, "show", { cup: { reached: "now" } }, 'show "cup": reached is only for a day of days_until'],
  [order, "show", { ready: { of: 5, reached: "now" } }, 'show "ready": only one of of, boxes, good and reached'],
  [order, "show", { cup: { of: 5 } }, 'show "cup": of is a count of dots, from 1 to 20, for a number'],
  [order, "show", { ready: { of: 5, good: 1 } }, 'show "ready": only one of of, boxes, good and reached'],
  [order, "show", { cup: { boxes: ["cold"] } }, 'cup is never "cold"'],
  [order, "show", { cup: { say: "The {milk}" } }, 'No fact called "milk"'],
  [outage, "steps.0.first.0.bad", "yes", 'Step "cake": bad is not true or false'],
  [outage, "notes.0.title", "All {good}", 'No fact called "good"'],
  [outage, "steps.1", { name: "tea", plus: ["cake"] }, 'Step "tea": cake is not a number'],
  [payday, "examples.0.then.gives", { x: 1 }, 'No step called "x"'],
  [badges, "examples.0.then.gives", { badge: "Blue" }, 'badge is never "Blue"'],
])("sums: %#, %s", (board, path, value, why) => { expect(() => readBoard(change(board as object, path as string, value))).toThrow(why as string); });
