// @vitest-environment happy-dom
import { beforeEach, expect, test } from "vitest";
import { type Action, type MapBoard, readBoard } from "../src/blocks/board/data";
import { play, runExamples } from "../src/blocks/board/examples";
import { hidden, lit } from "../src/blocks/board/map";
import { drawBlock } from "../src/blocks/draw";
import { change, house } from "./tea";

const map = readBoard(house) as MapBoard, sorted = (names: Set<string>) => [...names].sort();
const look = (box: string): Action => ({ do: "look", box }), as = (person: string): Action => ({ do: "as", person });

test("a table lights up in both ways, with everything above it", () => { expect(sorted(lit(map, "t2"))).toEqual(["ann", "chief", "first", "hall", "house", "t2"]); });
test("a box lights up what is inside it", () => { expect(sorted(lit(map, "ground"))).toEqual(["garden", "ground", "house", "t3", "t9"]); });
test("a line lights up its other end, and not what is above that", () => {
  expect(sorted(lit(map, "ann"))).toEqual(["ann", "chief", "hall", "house", "t1", "t2"]);
  expect(lit(map, "hall").has("ann")).toBe(true);
  expect(lit(map, "hall").has("chief")).toBe(false);
});
test("a table without a waiter lights up one way only", () => { expect(sorted(lit(map, "t9"))).toEqual(["garden", "ground", "house", "t9"]); });
test("nothing is chosen, so nothing is lit", () => { expect(lit(map, "").size).toBe(0); });
test("a person sees their own boxes, what is inside and what is above", () => { expect(sorted(hidden(map, "ann"))).toEqual(["ben", "garden", "ground", "t3", "t9"]); });
test("nobody chosen, or somebody who sees all: nothing is hidden", () => { expect([hidden(map, "").size, hidden(map, "owner").size]).toEqual([0, 0]); });
test("the answer: what the box is, whose it is, and its lines", () => {
  expect(play(map, [look("ann")], true).answer).toMatchObject({ ok: true, title: "Blue tables", note: "Tables of one waiter, Ann", lines: ["Ann serves the hall"] });
  expect(play(map, [look("t9")], true).answer).toMatchObject({ title: "Table 9", note: "Table", lines: ["Nobody serves it."] });
  expect(play(map, [as("owner")], true).answer).toMatchObject({ title: "The owner", note: "Changes who serves where", lines: [] });
  expect(play(map, [as("ann"), as("")], true).answer).toMatchObject({ title: "Everybody", lines: [] });
});
test("a chosen box that this person cannot see stays chosen, and says so", () => {
  const { answer, state } = play(map, [look("t3"), as("ann")], true);
  expect(state).toEqual({ at: "t3", as: "ann" });
  expect(answer.lines).toEqual(["Ann cannot see Table 3"]);
  expect(play(map, [as("ann"), look("t3")], true).answer.lines).toEqual(["Ann cannot see this"]);
});
test("examples of a map, and names that are not there", () => {
  expect(runExamples(map)).toEqual([]);
  expect(() => play(map, [look("t8")], true)).toThrow('No box called "t8"');
  expect(() => play(map, [as("bob")], true)).toThrow('No person called "bob"');
  expect(() => play(map, [{ do: "move" }], true)).toThrow('No action called "move"');
  expect(() => play(map, [{ do: "look", box: "t1", day: 3 }], true)).toThrow('No input called "day"');
});
test.each([
  ["top", "hose", 'No box called "hose"'], ["boxes.first.way", "plce", 'Box "first": No way called "plce"'], ["boxes.first.way", undefined, 'Box "first" is in nothing, and names no way'], ["boxes.hall.in", "frst", 'Box "hall": No box called "frst"'],
  ["boxes.hall.way", "people", 'Box "hall" gets its way from the box it is in'], ["boxes.house.way", "place", "The top box is in nothing, and has no way"], ["boxes.first", { name: "First floor", what: "Floor", in: "t1" }, 'is inside itself'],
  ["boxes.t2.name", "Table 1", 'Two boxes in "hall" are called "Table 1"'], ["boxes.ground.name", "First floor", 'Two boxes in "house" are called "First floor"'], ["boxes.t1.what", undefined, 'Box "t1" has no what'], ["boxes.t1.in", [], 'Box "t1" is in nothing, and names no way'],
  ["boxes.first", { name: "First floor", what: "Floor", in: "house" }, 'Box "first": the top box is not in a way, so name a way and leave out in'], ["boxes.hall.in", ["house", "first"], 'Box "hall": the top box is not in a way'],
  ["boxes.hall.in", 12, 'Box "hall": 12 is not text, so put it in quotes'], ["people.ann.sees", [12], 'Person "ann": 12 is not text'], ["lines.0.from", 12, "Line 1: 12 is not text"], ["top", 12, "12 is not text"],
  ["ways.roof", { say: "By roof" }, 'Way "roof" has no boxes'], ["lines.0.to", "hal", 'Line 1: No box called "hal"'], ["lines.0.say", "", "Line 1 has no say"], ["people.ann.sees", ["an"], 'Person "ann": No box called "an"'], ["people.ann.sees", "some", 'Person "ann" sees "some", and that is not all or a list'],
  ["people.ann.can", undefined, 'Person "ann" has no can'], ["goals.0.reach", { at: "t8" }, 'Goal 1: No box called "t8"'], ["goals.0.reach", { hidden: { t9: "yes" } }, "Goal 1: t9 is not true or false"], ["examples.0.then", { as: "bob" }, 'Example 1: No person called "bob"'],
  ["refusals", {}, 'This board has an unknown field "refusals"'], ["actions", {}, 'This board has an unknown field "actions"'],
])("mistakes on a map: %s = %j", (path, value, why) => { expect(() => readBoard(change(house, path, value))).toThrow(why); });

let page = 0;
beforeEach(() => { document.body.replaceChildren(); page++; });
const draw = () => drawBlock("repo-board", document.body.appendChild(document.createElement("div")), JSON.stringify(house), JSON.parse, `map ${page}.md`);
const board = () => document.querySelector<HTMLElement>(".exr-board")!;
const nameOf = (el: Element) => el.getAttribute("aria-label") ?? el.textContent!.trim();
const names = () => [...board().querySelectorAll(".exr-map button")].map(nameOf);
const button = (name: string) => { const found = [...board().querySelectorAll("button")].find((b) => nameOf(b) === name); if (!found) throw new Error(`No button "${name}", only ${names().join("; ")}`); return found; };
const tap = (name: string) => { button(name).focus(); button(name).click(); };
const answer = () => board().querySelector(".exr-answer")!.textContent!;

test("the picture: a column for each way, with only the first level open", () => {
  draw();
  expect([...board().querySelectorAll(".exr-way")].map((w) => w.querySelector(".exr-say")!.textContent)).toEqual(["By place", "By people"]);
  expect(names()).toEqual(["Tea house", "First floor in Tea house", "Ground floor in Tea house", "All tables in Tea house"]);
  expect(button("First floor in Tea house").getAttribute("aria-expanded")).toBe("false");
  expect(answer()).toContain("Tap a box");
});
test("a tap opens the box, chooses it, and opens the way to its other copy", () => {
  draw(); tap("First floor in Tea house"); tap("Hall in First floor, lit"); tap("Table 2 in Hall, lit");
  expect(names()).toEqual(["Tea house, lit", "First floor in Tea house, lit", "Hall in First floor, lit", "Table 1 in Hall", "Table 2 in Hall, lit", "Ground floor in Tea house",
    "All tables in Tea house, lit", "Blue tables in All tables, lit", "Table 1 in Blue tables", "Table 2 in Blue tables, lit", "Red tables in All tables"]);
  expect([...board().querySelectorAll('.exr-map [aria-pressed="true"]')].map(nameOf)).toEqual(["Table 2 in Hall, lit", "Table 2 in Blue tables, lit"]);
});
test("the keyboard stays on the copy that was tapped", () => {
  draw(); tap("All tables in Tea house"); tap("Blue tables in All tables, lit"); tap("Table 2 in Blue tables, lit");
  expect(nameOf(document.activeElement!)).toBe("Table 2 in Blue tables, lit");
});
test("a second tap closes the box, and undo does not open or close anything", () => {
  draw(); tap("First floor in Tea house"); tap("First floor in Tea house, lit");
  expect(names()).not.toContain("Hall in First floor, lit");
  tap("First floor in Tea house, lit"); tap("Hall in First floor, lit"); tap("Undo");
  expect(names()).toContain("Table 1 in Hall, lit");
  expect(button("First floor in Tea house, lit").getAttribute("aria-pressed")).toBe("true");
});
test("as a waiter, a hidden box says so in its label, and can still be tapped", () => {
  draw(); tap("I am, Ann"); tap("Ground floor in Tea house, cannot see");
  expect(answer()).toContain("Ann cannot see this");
  expect(names()).toContain("Garden in Ground floor, lit, cannot see");
  tap("I am, Everybody");
  expect(names().join()).not.toContain("cannot see");
});
test("the answer names the box, and never says Accepted", () => {
  draw(); tap("All tables in Tea house"); tap("Blue tables in All tables, lit");
  expect(answer()).toBe("Blue tablesTables of one waiter, AnnAnn serves the hall");
});
test("a goal is reached by finding the box", () => {
  draw(); tap("Ground floor in Tea house"); tap("Garden in Ground floor, lit");
  expect(board().querySelector(".exr-goals")!.textContent).toContain("0/1");
  tap("Table 9 in Garden, lit");
  expect(board().querySelector(".exr-goals")!.textContent).toContain("1/1");
});
test("a look is not a yes, so the answer has no colour of a yes", () => {
  draw(); tap("First floor in Tea house");
  expect(board().querySelector(".exr-answer")!.className).toBe("exr-answer is-open");
});
test("a box says what sort of box it is", () => {
  draw();
  expect(["Tea house", "First floor in Tea house", "All tables in Tea house"].map((name) => button(name).textContent)).toEqual(["Tea houseThe whole house", "First floorFloor", "All tablesEverybody who serves, Cleo"]);
});

test("a screen reader hears the whole answer", () => {
  draw(); tap("All tables in Tea house"); tap("Blue tables in All tables, lit");
  expect([...board().querySelectorAll('[role="status"]')].map((one) => one.textContent).join(" ")).toBe("Blue tablesTables of one waiter, Ann Ann serves the hall");
});
test("a line opens the way to its other end, and not that box itself", () => {
  draw(); tap("All tables in Tea house"); tap("Blue tables in All tables, lit");
  expect(names()).toContain("Hall in First floor, lit");
  expect(names()).not.toContain("Table 1 in Hall, lit");
});
test("a hidden box can also be lit, and shows both", () => {
  draw(); tap("I am, Ann"); tap("Ground floor in Tea house, cannot see");
  const hiddenOnly = (name: string) => [!!button(name).querySelector(".exr-icon"), !!button(name).querySelector(".exr-dot")];
  expect(hiddenOnly("Garden in Ground floor, lit, cannot see")).toEqual([true, true]);
});
test("a second tap on the same person is no step", () => {
  draw(); tap("I am, Ann"); tap("I am, Ann"); tap("Undo");
  expect(button("Undo")).toHaveProperty("disabled", true);
});
test("a map with other boxes or people starts again", () => {
  draw(); tap("First floor in Tea house");
  const other = (path: string, value: unknown) => { document.body.replaceChildren(); drawBlock("repo-board", document.body.appendChild(document.createElement("div")), JSON.stringify(change(house, path, value)), JSON.parse, `map ${page}.md`); return answer(); };
  expect(other("title", house.title)).toContain("First floor");
  expect(other("boxes.t8", { name: "Table 8", what: "Table", in: "hall" })).toContain("Tap a box");
  draw(); tap("First floor in Tea house");
  expect(other("people.zed", { say: "Zed", sees: "all", can: "Looks" })).toContain("Tap a box");
});
