// @vitest-environment happy-dom
import { beforeEach, expect, test } from "vitest";
import { pageOf } from "../src/blocks/board/page";
import { readChange } from "../src/blocks/change";
import { drawBlock } from "../src/blocks/draw";
import { change, moved, shelves } from "./tea";

let page = 0;
beforeEach(() => { document.body.replaceChildren(); page++; });

const draw = (data: unknown = moved, path = `change ${page}`, kind: "repo-change" | "repo-board" = "repo-change") => {
  const el = document.body.appendChild(document.createElement("div"));
  return { el, stop: drawBlock(kind, el, JSON.stringify(data), JSON.parse, path) };
};
const button = (name: string, el: ParentNode = document) => [...el.querySelectorAll("button")].find((b) => (b.getAttribute("aria-label") ?? b.textContent) === name)!;
const boxes = (el: ParentNode = document) => [...el.querySelectorAll<HTMLElement>("[data-box]")].map((b) => b.dataset.box);
const day = (el: ParentNode = document) => el.querySelector("[role=status]")!.textContent;

test("one box today, two tomorrow, and back", () => {
  draw();
  expect([boxes(), day()]).toEqual([["low"], "Today"]);
  button("Tomorrow").click();
  expect([boxes(), day()]).toEqual([["left", "right"], "Tomorrow"]);
  expect(button("Tomorrow")).toBeUndefined();
  button("Back to today").click();
  expect([boxes(), day()]).toEqual([["low"], "Today"]);
});
test("a box shows its places and its things", () => {
  draw();
  const low = document.querySelector("[data-box=low]")!;
  expect(low.querySelector("[role=img]")!.getAttribute("aria-label")).toBe("3 of 4 places taken");
  expect([...low.querySelectorAll(".exr-thing")].map((t) => t.textContent)).toEqual(["A", "B"]);
  expect(low.querySelectorAll("button")).toHaveLength(0);
});
test("the case buttons switch, and start at today", () => {
  draw();
  button("Tomorrow").click(); button("Merge").click();
  expect([boxes(), day()]).toEqual([["left", "right"], "Today"]);
  expect(document.body.textContent).toContain("2 + 3 = 5 places");
  expect([button("Merge"), button("Split")].map((b) => b.getAttribute("aria-pressed"))).toEqual(["true", "false"]);
});
test("one case needs no case button", () => {
  draw({ ...moved, cases: moved.cases.slice(0, 1) });
  expect(button("Split")).toBeUndefined();
});
test("the flag is the one of the note, and shows the other side", () => {
  const path = `change ${page}`;
  draw(); draw(shelves, path, "repo-board");
  const block = document.querySelector(".exr-change")!, board = document.querySelector(".exr-board:not(.exr-change)")!;
  button("Merge").click();
  board.querySelector<HTMLElement>("[role=switch]")!.click();
  expect(boxes(block)).toEqual(["left", "right", "low"]);
  expect(block.querySelector("[role=switch]")!.getAttribute("aria-checked")).toBe("false");
  block.querySelector<HTMLElement>("[role=switch]")!.click();
  expect(boxes(block)).toEqual(["left", "right"]);
  expect(pageOf(path).flags).toEqual({ NEW_KITCHEN: true });
});
test("the flag switch hides where the flag changes nothing", () => {
  draw();
  const flag = document.querySelector<HTMLElement>("[role=switch]")!;
  expect(flag.hidden).toBe(true);
  button("Merge").click();
  expect(flag.hidden).toBe(false);
});
test("a box keeps its colour from today to tomorrow, and the keyboard stays on the button", () => {
  draw({ ...moved, cases: [{ ...moved.cases[0], tomorrow: [{ name: "new", people: 0, places: 1, things: [] }, { name: "low", people: 1, places: 1, things: [] }] }] });
  const hue = () => document.querySelector("[data-box=low]")!.className;
  const before = hue();
  button("Tomorrow").focus(); button("Tomorrow").click();
  expect(hue()).toBe(before);
  expect(document.activeElement).toBe(button("Back to today"));
});
test("drawn again, it still shows what was chosen", () => {
  const { el, stop } = draw();
  button("Merge").click(); button("Tomorrow").click();
  stop(); el.remove(); draw();
  expect([boxes(), day()]).toEqual([["low"], "Tomorrow"]);
  expect(button("Merge").getAttribute("aria-pressed")).toBe("true");
});
test("two blocks with other titles do not share what was chosen, and a removed one stops", () => {
  const path = `change ${page}`, { el, stop } = draw(), other = draw({ ...moved, title: "Other shelves" }).el;
  button("Tomorrow", el).click();
  expect([day(el), day(other)]).toEqual(["Tomorrow", "Today"]);
  stop();
  pageOf(path).changed(); button("Tomorrow", other).click();
  expect(day(el)).toBe("Tomorrow");
});
test("a note that lost a case still draws", () => {
  const { stop, el } = draw();
  button("Merge").click(); stop(); el.remove();
  draw({ ...moved, cases: moved.cases.slice(0, 1) });
  expect(boxes()).toEqual(["low"]);
});
test("keys stay in the block in the editing view, shortcuts do not", () => {
  const { el } = draw(), seen: string[] = [];
  el.addEventListener("keydown", (e) => seen.push(e.key));
  const press = (key: string, more = {}) => button("Tomorrow").dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, ...more }));
  press("Enter"); press(" "); press("p", { metaKey: true });
  expect(seen).toEqual(["p"]);
});
test("texts stay text", () => {
  draw(change(moved, "cases.0.say", "<b>Tea</b> {"));
  expect(document.querySelector("b")).toBeNull();
  expect(document.body.textContent).toContain("<b>Tea</b> {");
});

test.each([
  ["cases.0.today.0.people", 5, 'Box "low" has 5 people and 4 places'],
  ["cases.1.today.if-off.2.people", 3, 'Box "low" has 3 people and 2 places'],
  ["cases.0.today.0.places", "4", 'Box "low": places is not a whole number'],
  ["cases.0.today.0.people", -1, 'Box "low": people is not a whole number'],
  ["cases.0.today.0.things.0.icon", "shopp", 'Box "low": No icon called "shopp"'],
  ["cases.0.today", [], 'Case "Split" has no boxes for today'],
  ["cases.0.today", { true: [], false: [] }, "Use if-on and if-off"],
  ["cases.1.today", { "if-on": [{ name: "low", people: 0, places: 1, things: [] }] }, 'Case "Merge" has no boxes for today, if-off'],
  ["cases.0.tomorow", [], 'Case "Split" has an unknown field "tomorow"'],
  ["cases.0.today.0.seats", 1, 'has an unknown field "seats"'],
  ["cases.1.name", "Split", 'Two cases are called "Split"'],
  ["cases.0.tomorrow.1.name", "left", 'Two boxes are called "left"'],
  ["flag", undefined, "This block has no flag, so if-on and if-off mean nothing"],
  ["title", "", "This block has no title"],
  ["cases", [], "This block has no cases"],
])("a mistake in %s", (path, value, says) => {
  expect(() => readChange(change(moved, path as string, value))).toThrow(says as string);
});
test("a broken block shows its text and the reason", () => {
  draw(change(moved, "cases.0.today.0.people", 5));
  expect(document.querySelector(".exr-why")!.textContent).toBe('Box "low" has 5 people and 4 places');
});
test("the boxes of one case all have another colour", () => {
  const box = (name: string) => ({ name, people: 0, places: 1, things: [] });
  draw({ title: "Shelves", cases: [
    { name: "First", say: "One", today: ["a", "b"].map(box), tomorrow: [box("c")] },
    { name: "Second", say: "Two", today: [box("a")], tomorrow: ["d", "e"].map(box) },
  ] });
  const hues = () => [...document.querySelectorAll("[data-box]")].map((b) => b.className);
  button("Second").click();
  const today = hues();
  button("Tomorrow").click();
  expect(new Set([...today, ...hues()]).size).toBe(3);
});
