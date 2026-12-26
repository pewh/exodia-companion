// @vitest-environment happy-dom
import { beforeEach, expect, test } from "vitest";
import { type Action, type DaysBoard, readBoard } from "../src/blocks/board/data";
import { type DaysState, stayOn } from "../src/blocks/board/days";
import { play, runExamples } from "../src/blocks/board/examples";
import { drawBlock } from "../src/blocks/draw";
import { change, lent } from "./tea";

const board = readBoard(lent) as DaysBoard;
const run = (list: Action[], flag = true) => { const { answer, state } = play(board, list, flag); return { answer, state: state as DaysState }; };
const lend = (from: string, to: string, start: number, end: number, more = {}): Action => ({ do: "lend", from, to, start, end, ...more });
const nights = (days: number): Action => ({ do: "next day", days });
const on = (list: Action[], day: number, flag = true) => { const s = stayOn(run(list, flag).state, day); return s ? `${s.in} ${s.state}` : ""; };
const shorts = (list: Action[], flag = true) => run(list, flag).answer.problems.map((p) => p.short);

test("a later move waits, starts by itself and ends by itself", () => {
  const list = [lend("low", "high", 5, 8), nights(7)];
  expect([4, 5, 8, 9].map((day) => on(list.slice(0, 1), day))).toEqual(["low used", "high booked", "high booked", ""]);
  expect([4, 5, 8, 9, 10].map((day) => on(list, day))).toEqual(["low used", "high used", "high used", "", ""]);
  expect(run(list).state.stays.map((s) => [s.in, s.from, s.to, s.state])).toEqual([["low", 1, 4, "back"], ["high", 5, 8, "back"]]);
});
test("a move today counts at once", () => {
  const list = [lend("low", "high", 3, 12)];
  expect([2, 3].map((day) => on(list, day))).toEqual(["low used", "high used"]);
  expect(run(list).state.stays[0]).toMatchObject({ in: "low", to: 2, state: "back" });
});
test("a move that starts on the night at rest never starts", () => {
  const list = [lend("low", "high", 12, 12), nights(9)];
  expect(on(list, 12)).toBe("high booked");
  const { answer, state } = run([...list, nights(1)]);
  expect([answer.ok, state.today, stayOn(state, 12)?.state, stayOn(state, 13)]).toEqual([true, 13, "booked", undefined]);
});
test("a day that is over shows what it was, not what is planned now", () => {
  const list = [nights(2), lend("low", "bar", 5, 12)];
  expect([3, 4, 5].map((day) => on(list, day))).toEqual(["low used", "low used", "bar used"]);
  // The state of the row is another one now, and day 4 stays as it was.
  expect(run(list).state.stays[0]!.state).toBe("back");
});
test("a night at rest is not made up for", () => {
  const { state } = run([lend("low", "high", 5, 11), nights(10)]);
  expect(state.stays.find((s) => s.in === "high")!.state).toBe("used");
});
test("a booking that is moved before it starts leaves nothing behind", () => {
  const list = [lend("low", "high", 5, 8), lend("high", "bar", 5, 8)];
  expect(run(list).state.stays.map((s) => s.in)).toEqual(["low", "bar"]);
  expect([4, 5].map((day) => on(list, day))).toEqual(["low used", "bar booked"]);
  expect(shorts(list, false)).toEqual(["Already booked"]);
});
test("refusals see the stay that moves, and the others", () => {
  expect(shorts([lend("low", "low", 2, 1)])).toEqual(["Too late", "Already there", "Ends before it starts"]);
  expect(shorts([lend("low", "low", 2, 1)], false)).toEqual(["Too late"]);
  expect(shorts([lend("low", "high", 5, 8, { clean: false })], false)).toEqual(["Dirty"]);
  expect(shorts([lend("low", "high", 8, 9), lend("low", "bar", 5, 8)])).toEqual(["Two tables at once"]);
  expect(shorts([lend("low", "high", 8, 9), lend("low", "bar", 5, 7)])).toEqual([]);
  expect(shorts([lend("bar", "high", 5, 8)])).toEqual(["Not in this sample"]);
  expect(() => run([lend("lwo", "high", 5, 8)])).toThrow('No lane called "lwo"');
  expect(() => run([lend("low", "high", 5, 8, { strat: 1 })])).toThrow('No input called "strat"');
  expect(() => run([lend("low", "high", 5, 13)])).toThrow("There is no day 13");
});
test("the nights end with the day after the month", () => {
  expect(run([nights(9)]).answer.note).toBe("Nobody works tonight");
  expect(run([nights(10)]).state.today).toBe(13);
  expect(run([nights(10), nights(1)])).toMatchObject({ answer: { ok: false, unknown: true }, state: { today: 13 } });
  expect(() => run([nights(0)])).toThrow("days is not a whole number of 1 or more");
});
test("an action without a line for this case is not a yes", () => {
  const some = readBoard(change(lent, "actions.lend.to", [{ when: { start: 5 }, old: "end", state: "booked" }])) as DaysBoard;
  expect(play(some, [lend("low", "high", 6, 8)], true).answer.problems[0]!.short).toBe("Not in this sample");
});
test("examples of days", () => {
  expect(runExamples(board)).toEqual([]);
  expect(runExamples(readBoard(change(lent, "examples.0.then", { stays: [{ day: 5, in: "low" }] })))[0]).toBe('Example 1 (if-on): expected stays [{"day":5,"in":"low"}], got [{"day":5,"in":"high"}]');
});
test.each([
  ["start.0.in", "lwo", 'No lane called "lwo"'], ["start.0.state", "usde", 'No state called "usde"'], ["start.0.to", 14, "Start 1: to is not a whole number from 1 to 13"],
  ["start.0.from", 13, "Start 1 ends before it starts"], ["month.today", 13, "today is not a whole number from 1 to 12"], ["month.after", "", "The part month has no after"],
  ["who", "Ann", 'This board has an unknown field "who"'], ["actions.lend.to.0.state", "usde", 'Action "lend": No state called "usde"'], ["actions.lend.to.0.old", "stop", 'Action "lend": old is end or drop, not "stop"'],
  ["actions.lend.to.0.when", { strat: 1 }, 'No fact called "strat"'], ["actions.lend.to.0.when", { to: "lwo" }, 'to is never "lwo"'],
  ["night.to.1.when", { "since edn": 1 }, 'The night: No fact called "since edn"'], ["night.to.1.state", "usde", 'The night: No state called "usde"'], ["night.to.0", {}, "The night: when is not a list of fields"],
  ["examples.0.then", { stays: [{ day: 14, in: "low" }] }, "There is no day 14"], ["examples.0.then", { stays: [{ day: 4, in: "lwo" }] }, 'No lane called "lwo"'],
  ["actions", { "next day": lent.actions.lend }, 'An action cannot be called "next day"'], ["start", undefined, "This board has no start"],
])("a mistake in %s", (path, value, why) => { expect(() => readBoard(change(lent, path, value))).toThrow(why); });

let page = 0;
beforeEach(() => { document.body.replaceChildren(); page++; });
const draw = (data: unknown = lent) => drawBlock("repo-board", document.body.appendChild(document.createElement("div")), JSON.stringify(data), JSON.parse, `days ${page}.md`);
const root = () => document.querySelector<HTMLElement>(".exr-board")!;
const nameOf = (el: Element) => el.getAttribute("aria-label") ?? el.textContent!.trim();
const tap = (name: string) => {
  const all = [...root().querySelectorAll("button")], found = all.find((b) => nameOf(b) === name);
  if (!found) throw new Error(`No button "${name}", only ${all.map(nameOf).join("; ")}`);
  found.click();
};
const slide = (name: string, value: number) => { const input = root().querySelector<HTMLInputElement>(`input[aria-label="${name}"]`)!; input.value = String(value); input.dispatchEvent(new Event("input", { bubbles: true })); };
const lanes = () => [...root().querySelectorAll("[data-lane]")].map(nameOf);
const answer = () => root().querySelector("[role=status]")!.textContent!;

test("the picture: a lane for each place, and words for each state", () => {
  draw();
  expect(lanes()).toEqual(["Low table: In use from day 1 to 12", "High table: free", "Bar: free"]);
  tap("To, High table"); slide("From day", 5); slide("To day", 8);
  expect(root().querySelector('[data-lane="high"] .exr-ghost')).not.toBeNull();
  tap("lend");
  expect(lanes()).toEqual(["Low table: In use from day 1 to 4", "High table: Booked from day 5 to 8", "Bar: free"]);
  expect(root().querySelector(".exr-ghost")).toBeNull();
  tap("to day 5");
  expect(lanes()[1]).toBe("High table: In use from day 5 to 8");
  expect(root().textContent).toContain("Day 5");
  tap("next day"); tap("Undo");
  expect(root().textContent).toContain("Day 5");
});
test("the picture: to the end of the month, step by step", () => {
  draw();
  tap("To, High table"); slide("From day", 12); tap("lend");
  tap("to day 12");
  expect(lanes()[1]).toBe("High table: Booked from day 12 to 12");
  expect(answer()).toContain("Nobody works tonight");
  tap("next day");
  expect(root().textContent).toContain("New month");
  expect([...root().querySelectorAll<HTMLButtonElement>(".exr-clock button")].map((b) => b.disabled || b.hidden)).toEqual([true, true]);
});
test("the picture: which stay moves", () => {
  draw();
  tap("To, High table"); slide("From day", 5); tap("lend");
  tap("Move, High table, day 5 to 12"); tap("To, Bar"); slide("From day", 6); tap("lend");
  expect(lanes()).toEqual(["Low table: In use from day 1 to 4", "High table: Booked from day 5 to 5", "Bar: Booked from day 6 to 12"]);
});
test("a plan for the month after is not a move that waits", () => {
  const two = readBoard(change(change(lent, "start", [...lent.start, { in: "bar", from: 13, to: 13, state: "booked" }]), "switches.clean.start", true)) as DaysBoard;
  expect(play(two, [lend("low", "high", 5, 8)], false).answer.ok).toBe(true);
  expect(play(two, [lend("low", "high", 5, 8), lend("high", "bar", 5, 8)], false).answer.problems.map((p) => p.short)).toEqual(["Already booked"]);
});
test("a night says what it changed, unless the board has its own words for it", () => {
  const board = readBoard(lent) as DaysBoard, days = (n: number) => play(board, [lend("low", "high", 5, 8), { do: "next day", days: n }], true).answer.note;
  expect([days(1), days(2), days(6), days(9)]).toEqual(["", "Low table: Given back. High table: In use", "Low table: Given back. High table: Given back", "Nobody works tonight"]);
});
test("the picture: after the last stay the plan for the month after is not picked by itself, also not after Start again", () => {
  draw(change(lent, "start", [...lent.start, { in: "bar", from: 13, to: 13, state: "booked" }]));
  tap("To, High table"); slide("From day", 5); slide("To day", 6); tap("lend");
  for (let i = 0; i < 5; i++) tap("next day");
  expect([...root().querySelectorAll("button")].find((b) => nameOf(b) === "lend")!.disabled).toBe(true);
  tap("Start again"); slide("From day", 5); slide("To day", 8); tap("lend");
  expect(answer()).toContain("Accepted");
  expect(lanes()[1]).toBe("High table: Booked from day 5 to 8");
});
test("the picture: the days of a plan stay in order when days pass", () => {
  draw();
  slide("From day", 3); slide("To day", 4);
  tap("next day"); tap("next day"); tap("next day");
  expect(["From day", "To day"].map((n) => root().querySelector<HTMLInputElement>(`input[aria-label="${n}"]`)!.value)).toEqual(["6", "6"]);
});
test("the picture: the keyboard stays on the board at the end of the month", () => {
  draw();
  slide("From day", 12); tap("To, High table"); tap("lend");
  const press = (name: string) => { [...root().querySelectorAll("button")].find((b) => nameOf(b) === name)!.focus(); tap(name); };
  const usable = () => { const el = document.activeElement as HTMLButtonElement; return root().contains(el) && !el.disabled && !el.hidden; };
  press("to day 12");
  expect(usable()).toBe(true);
  press("next day");
  expect(usable()).toBe(true);
  tap("Start again"); tap("next day"); press("Undo");
  expect(usable()).toBe(true);
});
test("the picture: the plan for the day after the month has its own sign", () => {
  const plan = change(change(lent, "states.planned", { say: "Plan", waits: true, after: true }), "start", [...lent.start, { in: "bar", from: 13, to: 13, state: "planned" }]);
  draw(plan);
  expect([...root().querySelectorAll(".exr-swatch")].map((s) => s.className)).toEqual(["exr-swatch is-on", "exr-swatch is-wait", "exr-swatch is-after"]);
  expect(root().querySelector('[data-lane="bar"] .exr-stay')!.classList.contains("is-after")).toBe(true);
});
test("the picture: a night is done, not accepted", () => {
  draw();
  tap("next day");
  expect(answer()).toBe("Done");
  tap("To, High table"); tap("lend");
  expect(answer()).toContain("Accepted");
});
test("the night can say that it is nowhere today, or that a booking never started", () => {
  const noted = change(lent, "night.notes", [{ when: { "never started": true }, say: "It never started" }, { when: { in: "" }, say: "Nowhere today" }]);
  const said = (list: Action[]) => play(readBoard(noted) as DaysBoard, list, true).answer.note;
  expect(said([lend("low", "high", 12, 12), nights(10)])).toBe("It never started");
  expect(said([lend("low", "high", 5, 8), nights(6)])).toBe("Nowhere today");
});
test("with nothing left to move, the move button is off", () => {
  draw();
  tap("To, High table");
  const lendButton = () => [...root().querySelectorAll("button")].find((b) => nameOf(b) === "lend")!;
  expect(lendButton().disabled).toBe(false);
  for (let i = 0; i < 10; i++) tap("next day");
  expect(lendButton().disabled).toBe(true);
});
