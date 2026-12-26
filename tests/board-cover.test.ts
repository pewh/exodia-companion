// @vitest-environment happy-dom
import { beforeEach, expect, test } from "vitest";
import type { CoverState } from "../src/blocks/board/cover";
import { type Action, type CoverBoard, readBoard } from "../src/blocks/board/data";
import { play, runExamples } from "../src/blocks/board/examples";
import { drawBlock } from "../src/blocks/draw";
import { change, rooms } from "./tea";

const board = readBoard(rooms) as CoverBoard;
const run = (list: Action[], flag = true, on: CoverBoard = board) => { const { answer, state } = play(on, list, flag); return { answer, state: state as CoverState }; };
const put = (cover: string, spot: string): Action => ({ do: "put", cover, spot }), take = (cover: string, spot: string): Action => ({ do: "take", cover, spot }), give = (thing: string, cover: string): Action => ({ do: "give", thing, cover });
const guest = (list: Action[], name: string) => { const { cover, state } = run(list).state.things[name]!; return `${cover} ${state}`; };
const short = (list: Action[], flag = true) => run(list, flag).answer.problems.map((p) => p.short).join();

test("a guest keeps the waiter while that one still serves the room", () => {
  expect(guest([put("B", "attic"), take("B", "garden"), put("B", "garden")], "g2")).toBe("A served");
});
test("one waiter: every guest of the room without one gets that one", () => {
  expect(guest([put("B", "attic")], "g4")).toBe("B served");
  expect(guest([put("B", "attic"), take("B", "garden")], "g3")).toBe("A served");
});
test("a choice of several: the reason says how it came", () => {
  const start: Action[] = [put("B", "attic")];
  expect(guest([...start, put("A", "attic"), take("B", "attic")], "g4")).toBe("A served");
  // Ann goes, and two others stay: nobody chooses for the guest.
  const three = readBoard(change(rooms, "start.garden", ["A", "B", "C"])) as CoverBoard;
  expect(run([take("A", "garden")], true, three).state.things).toMatchObject({ g2: { cover: "", state: "left" }, g3: { cover: "", state: "fresh" } });
  // A guest whom nobody served gets a reason of their own.
  const two = readBoard(change(rooms, "start.attic", ["B"])) as CoverBoard;
  expect(run([put("A", "attic")], true, two).state.things.g4).toEqual({ cover: "", state: "choose" });
});
test("the last waiter of all gets the empty rooms, and their guests follow", () => {
  const { state, answer } = run([take("B", "garden")]);
  expect(state.on).toEqual({ hall: ["A"], garden: ["A"], attic: ["A"] });
  expect(state.things.g4).toEqual({ cover: "A", state: "served" });
  expect(answer.note).toBe("Ann is alone, and also gets Attic. g3 gets Ann. g4 gets Ann");
});
test("only the guests of rooms that changed are looked at", () => {
  const wrong = readBoard(change(rooms, "things.g1", { at: "hall", cover: "", state: "choose" })) as CoverBoard;
  expect(run([put("B", "attic")], true, wrong).state.things.g1).toEqual({ cover: "", state: "choose" });
});
test("refusals", () => {
  expect(short([put("B", "hall")])).toBe("The same rooms as Ann");
  expect(run([put("B", "hall")]).answer.problems[0]!.text).toBe("Ben and Ann (ours) would have the same rooms.");
  expect(short([put("C", "attic")])).toBe("Not our waiter");
  expect(short([take("B", "garden"), take("A", "attic")])).toBe("The only waiter");
  expect(short([put("B", "attic")], false)).toBe("Closed");
  expect(short([take("B", "hall")])).toBe("Not in this sample");
  // Without any room there is nothing to compare.
  expect(short([put("B", "attic"), take("B", "attic"), take("B", "garden")])).toBe("");
});
test("the same waiter again: accepted, nothing changed", () => {
  const { answer, state } = run([put("A", "hall")]);
  expect([answer.ok, answer.nothing, answer.note]).toEqual([true, true, "Already here"]);
  expect(state).toEqual(run([]).state);
});
test("a guest can choose where two serve", () => {
  expect(guest([give("g3", "B")], "g3")).toBe("B served");
  expect(short([give("g1", "B")])).toBe("No choice here");
  expect(short([give("g3", "C")])).toBe("Does not serve this room");
  expect(guest([give("g3", "B"), take("B", "garden")], "g3")).toBe("A served");
});
test("examples of cover, and names that do not exist", () => {
  expect(runExamples(board)).toEqual([]);
  expect(runExamples(readBoard(change(rooms, "examples.0.then", { has: { g3: { cover: "B" } } })))[0]).toBe('Example 1 (if-on): expected has {"g3":{"cover":"B"}}, got {"g3":{"cover":"A"}}');
  expect(() => run([put("Z", "hall")])).toThrow('No cover called "Z"');
  expect(() => run([put("A", "hal")])).toThrow('No spot called "hal"');
  expect(() => run([give("g9", "A")])).toThrow('No thing called "g9"');
});
test.each([
  ["start.hall", ["Z"], 'No cover called "Z"'], ["start", { hal: ["A"] }, 'No spot called "hal"'], ["start.hall", ["A", "A"], 'Start "hall" names "A" twice'], ["things.g1.at", "hal", 'Thing "g1": No spot called "hal"'],
  ["things.g1.state", "srved", 'Thing "g1": No state called "srved"'], ["things.g1.cover", "C", 'Thing "g1": "C" does not cover "hall"'], ["called", { cover: "Waiter" }, "The part called has no thing"],
  ["follow.1.state", "srved", 'Line 2 of follow: No state called "srved"'], ["follow.1.cover", "one", 'Line 2 of follow: cover is keep, only or none, not "one"'], ["follow.0.when", { stil: true }, 'Line 1 of follow: No fact called "stil"'],
  ["follow.5.when", { covers: 3 }, "The last line of follow must hold always"], ["follow.5.flag", "if-on", "The last line of follow must hold always"], ["one_left.say", "{who}", 'one_left: No fact called "who"'], ["covers.B", { name: "Ben" }, 'No property called "team" on every cover'],
  ["actions.give.state", undefined, 'Action "give" has no state'], ["actions.put.does", "push", 'Action "put" does "push"'], ["actions.put.state", "served", 'Action "put" gives nothing, so it has no state'],
  ["refusals.far.when", { reches: false }, 'No fact called "reches"'], ["examples.0.then", { covers: { hal: [] } }, 'No spot called "hal"'], ["examples.0.then", { has: { g9: { cover: "A" } } }, 'No thing called "g9"'], ["examples.0.then", { has: { g1: { state: "x" } } }, 'No state called "x"'],
])("a mistake in %s", (path, value, why) => { expect(() => readBoard(change(rooms, path, value))).toThrow(why); });

let page = 0;
beforeEach(() => { document.body.replaceChildren(); page++; });
const draw = () => drawBlock("repo-board", document.body.appendChild(document.createElement("div")), JSON.stringify(rooms), JSON.parse, `cover ${page}.md`);
const root = () => document.querySelector<HTMLElement>(".exr-board")!;
const nameOf = (el: Element) => el.getAttribute("aria-label") ?? el.textContent!.trim();
const spot = (id: string) => root().querySelector<HTMLElement>(`[data-in="${id}"]`)!;
const button = (name: string) => {
  const all = [...root().querySelectorAll("button")], found = all.find((b) => nameOf(b) === name);
  if (!found) throw new Error(`No button "${name}", only ${all.map(nameOf).join("; ")}`);
  return found;
};
const tap = (name: string) => button(name).click();
const has = (id: string) => [...spot(id).querySelectorAll<HTMLElement>("[data-cover]")].map((b) => b.dataset.cover).join("");
const answer = () => root().querySelector("[role=status]")!.textContent!;
const pointer = (el: Element, type: string, x: number) => el.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: 50, pointerId: 1, button: 0, bubbles: true, cancelable: true }));
function drag(name: string, to: number) {
  for (const [i, id] of ["hall", "garden", "attic", ""].entries()) spot(id).getBoundingClientRect = () => new DOMRect(200 * i, 0, 100, 100);
  const el = button(name);
  pointer(el, "pointerdown", 950); pointer(el, "pointermove", 200 * to + 50); pointer(el, "pointerup", 200 * to + 50);
}

test("the picture: rooms with their waiters and guests, and a tray that never gets empty", () => {
  draw();
  expect(["hall", "garden", "attic", ""].map(has)).toEqual(["A", "AB", "", "ABC"]);
  expect(nameOf(spot("garden").querySelector("[data-thing=g3]")!)).toBe("Guest g3, no waiter: Just came in");
  tap("Waiter B, Ben"); tap("Put B here, Attic");
  expect(["attic", ""].map(has)).toEqual(["B", "ABC"]);
  expect(nameOf(spot("attic").querySelector("[data-thing=g4]")!)).toBe("Guest g4, Ben");
  tap("Undo");
  expect(has("attic")).toBe("");
});
test("the picture: a drag adds, a drag to the tray takes away from one room only", () => {
  draw();
  drag("Waiter B, Ben", 2);
  expect(["garden", "attic"].map(has)).toEqual(["AB", "B"]);
  drag("Waiter B, Ben, Garden", 3);
  expect(["garden", "attic"].map(has)).toEqual(["A", "B"]);
  drag("Waiter A, Ann, Garden", 1);
  expect(["garden", "attic"].map(has)).toEqual(["A", "B"]);
});
test("the picture: one change sets off others, and undo takes back all of it", () => {
  draw();
  tap("Waiter B, Ben, Garden"); tap("Take B away, Garden");
  expect(answer()).toContain("Ann is alone, and also gets Attic");
  expect(["hall", "garden", "attic"].map(has)).toEqual(["A", "A", "A"]);
  tap("Undo");
  expect(["hall", "garden", "attic"].map(has)).toEqual(["A", "AB", ""]);
});
test("the picture: choose a waiter for a guest", () => {
  draw();
  tap("Guest g3, no waiter: Just came in"); tap("Give g3 to Ben");
  expect(answer()).toContain("Accepted");
  expect(button("Guest g3, Ben")).toBeTruthy();
});
test("the order of the covers of a spot does not matter", () => {
  const list = [{ do: "put", cover: "B", spot: "attic" }, { do: "put", cover: "A", spot: "attic" }], twice = readBoard(change(rooms, "examples.0", { flag: "if-on", do: list, then: { covers: { attic: ["A", "B"] } } }));
  expect(runExamples(twice)).toEqual([]);
  expect(runExamples(readBoard(change(rooms, "examples.0", { flag: "if-on", do: list, then: { covers: { attic: ["A"] } } })))[0]).toBe('Example 1 (if-on): expected covers {"attic":["A"]}, got {"attic":["B","A"]}');
});
test("the picture: the keyboard goes back to the guest after a choice", () => {
  draw();
  tap("Guest g3, no waiter: Just came in");
  button("Give g3 to Ben").focus(); tap("Give g3 to Ben");
  expect((document.activeElement as HTMLElement).dataset.thing).toBe("g3");
});
test("the picture: a cover that is called by its own name says it once", () => {
  const { A: _, ...others } = rooms.covers, ann = JSON.parse(JSON.stringify({ ...rooms, covers: { Ann: { name: "Ann", team: "ours" }, ...others } }).replaceAll('"A"', '"Ann"'));
  drawBlock("repo-board", document.body.appendChild(document.createElement("div")), JSON.stringify(ann), JSON.parse, `cover ${page}.md`);
  expect(button("Waiter Ann").textContent).toBe("Ann");
  expect(button("Waiter Ann, Hall").textContent).toBe("Ann");
});
test("a guest who already has this waiter", () => {
  const kind = change(rooms, "actions.give.notes", [{ when: { already: true }, say: "Nothing new", nothing: true }]), list: Action[] = [give("g3", "B")];
  const again = readBoard(kind) as CoverBoard;
  expect(run(list, true, again).answer).toMatchObject({ ok: true, nothing: false });
  expect(run([...list, give("g3", "B")], true, again).answer).toMatchObject({ ok: true, nothing: true, note: "Nothing new" });
  expect(run([...list, give("g3", "A")], true, again).answer).toMatchObject({ ok: true, nothing: false });
});
