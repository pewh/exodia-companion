// @vitest-environment happy-dom
import { beforeEach, expect, test, vi } from "vitest";
import { draggable } from "../src/blocks/board/drag";
import { drawBlock } from "../src/blocks/draw";
import { change, keepers, shelves, tins as plain } from "./tea";

let page = 0;
beforeEach(() => { document.body.replaceChildren(); page++; });

/** A box at a fixed place, because nothing has a size here. */
function box(left: number, tag = "div") {
  const el = document.body.appendChild(document.createElement(tag));
  el.getBoundingClientRect = () => new DOMRect(left, 0, 100, 100);
  return el;
}
const pointer = (el: Element, type: string, x: number, y = 50, more = {}) => el.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, pointerId: 1, button: 0, bubbles: true, cancelable: true, ...more }));
function dragged() {
  const tin = box(0, "button"), low = box(0), high = box(200), drop = vi.fn(), click = vi.fn();
  tin.addEventListener("click", click);
  draggable(tin, () => [{ el: low, id: "low" }, { el: high, id: "high" }], drop);
  return { tin, high, drop, click };
}

test("a drag of less than 6 pixels is a tap", () => {
  const { tin, drop, click } = dragged();
  pointer(tin, "pointerdown", 50); pointer(tin, "pointermove", 55); pointer(tin, "pointerup", 55); tin.click();
  expect(drop).not.toHaveBeenCalled();
  expect(click).toHaveBeenCalledOnce();
});
test("a drag calls drop once with the container under the pointer", () => {
  const { tin, high, drop, click } = dragged();
  pointer(tin, "pointerdown", 50); pointer(tin, "pointermove", 150); pointer(tin, "pointermove", 250);
  expect(high.classList.contains("is-over")).toBe(true);
  expect(tin.style.transform).toContain("200px");
  pointer(tin, "pointerup", 250); tin.click(); pointer(tin, "pointermove", 280); pointer(tin, "pointerup", 280);
  expect(drop.mock.calls).toEqual([["high"]]);
  expect(click).not.toHaveBeenCalled();
  expect([high.classList.contains("is-over"), tin.style.transform]).toEqual([false, ""]);
});
test("outside every container, or a cancelled pointer, gives null", () => {
  const { tin, drop } = dragged();
  pointer(tin, "pointerdown", 50); pointer(tin, "pointermove", 150); pointer(tin, "pointerup", 150);
  pointer(tin, "pointerdown", 50); pointer(tin, "pointermove", 250); pointer(tin, "pointercancel", 250);
  pointer(tin, "pointerdown", 50); pointer(tin, "pointermove", 250); pointer(tin, "lostpointercapture", 250);
  expect(drop.mock.calls).toEqual([[null], [null], [null]]);
});
test("only the main button drags", () => {
  const { tin, drop } = dragged();
  pointer(tin, "pointerdown", 50, 50, { button: 2 }); pointer(tin, "pointermove", 250); pointer(tin, "pointerup", 250);
  expect(drop).not.toHaveBeenCalled();
});

const draw = (board: unknown) => drawBlock("repo-board", document.body.appendChild(document.createElement("div")), JSON.stringify(board), JSON.parse, `drag ${page}.md`);
const board = () => document.querySelector<HTMLElement>(".exr-board")!;
const nameOf = (el: Element) => el.getAttribute("aria-label") ?? el.textContent!.trim();
const shelf = (id: string) => board().querySelector<HTMLElement>(`[data-in="${id}"]`)!;
const tins = (id: string) => [...shelf(id).querySelectorAll("[data-thing]")].map((t) => (t as HTMLElement).dataset.thing).join("");
const names = (from: Element = board()) => [...from.querySelectorAll("button")].map(nameOf);
const button = (name: string, id?: string) => {
  const found = [...(id === undefined ? board() : shelf(id)).querySelectorAll("button")].find((b) => nameOf(b) === name);
  if (!found) throw new Error(`No button "${name}", only ${names().join("; ")}`);
  return found;
};
const tap = (name: string, id?: string) => button(name, id).click();
const answer = () => board().querySelector("[role=status]")!.textContent!;
const setDay = (day: number) => {
  const input = board().querySelector<HTMLInputElement>('input[aria-label="Day"]')!;
  input.value = String(day);
  input.dispatchEvent(new Event("input", { bubbles: true }));
};
const strips = () => [...board().querySelectorAll<HTMLElement>("[data-strip]")].map((s) => s.dataset.strip);
const strip = (name: string) => [...board().querySelectorAll<HTMLElement>(`[data-strip="${name}"] i`)].map((i) => i.dataset.at);
const seats = (id: string) => nameOf(shelf(id).querySelector(".exr-seats")!);

test("tap, then Put here, does what a drag does", () => {
  draw(shelves); setDay(15);
  tap("Tin B, Sealed"); tap("Put B here", "high");
  expect([tins("low"), tins("high")]).toEqual(["AC", "BD"]);
  expect(answer()).toContain("Accepted");
  tap("Undo");
  const tin = button("Tin B, Sealed");
  for (const [i, id] of ["low", "high", ""].entries()) shelf(id).getBoundingClientRect = () => new DOMRect(200 * i, 0, 100, 100);
  pointer(tin, "pointerdown", 50); pointer(tin, "pointermove", 250); pointer(tin, "pointerup", 250);
  expect([tins("low"), tins("high")]).toEqual(["AC", "BD"]);
});
test("a drop where it already is, or outside, does nothing", () => {
  draw(shelves);
  const tin = button("Tin B, Sealed");
  for (const [i, id] of ["low", "high", ""].entries()) shelf(id).getBoundingClientRect = () => new DOMRect(200 * i, 0, 100, 100);
  for (const x of [90, 150]) { pointer(tin, "pointerdown", 50); pointer(tin, "pointermove", x); pointer(tin, "pointerup", x); }
  expect(answer()).toContain("Try something");
  tap("Tin B, Sealed");
  expect(names(shelf("low"))).not.toContain("Put B here");
});
test("a tin from the tray is added with the chosen label, and can go back", () => {
  draw(shelves);
  expect(tins("")).toBe("E");
  tap("Tin E, Open"); tap("Sealed"); tap("Put E here", "high");
  expect(answer()).toContain("Accepted");
  tap("Tin E, Sealed");
  expect(button("Sealed").getAttribute("aria-pressed")).toBe("true");
  tap("Remove E", "");
  expect(tins("")).toBe("E");
});
test("a label of a placed tin is an action", () => {
  draw(shelves);
  tap("Tin A, Open"); tap("Open");
  expect(answer()).toContain("Try something");
  tap("Sealed");
  expect(answer()).toContain("Accepted");
  expect(names()).toContain("Tin A, Sealed");
});
test("a second tap puts the tin down", () => {
  draw(shelves);
  tap("Tin B, Sealed"); expect(names()).toContain("Put B here");
  tap("Tin B, Sealed"); expect(names()).not.toContain("Put B here");
});
test("places can be fewer and more", () => {
  draw(shelves);
  expect(seats("low")).toBe("3 of 5 places taken");
  tap("One place less in Low shelf");
  expect(seats("low")).toBe("3 of 4 places taken");
  expect(answer()).toContain("1 fewer");
  tap("One place less in Low shelf"); tap("One place less in Low shelf");
  expect(answer()).toContain("3 people");
  expect(seats("low")).toBe("3 of 3 places taken");
});
test("what a shelf shows follows the day", () => {
  draw(shelves);
  tap("Tin B, Sealed"); tap("Open");
  expect(shelf("low").textContent).toContain("2 open");
  setDay(9);
  expect(shelf("low").textContent).toContain("One open");
});
test("the strip has one row, and two when the flag makes a difference", () => {
  draw(shelves);
  expect(strips()).toEqual([]);
  setDay(15); tap("Tin B, Sealed"); tap("Put B here", "high");
  expect(strips()).toEqual(["both"]);
  expect(strip("both").slice(12, 16)).toEqual(["low", "low", "high", "high"]);
  tap("Start again"); setDay(8); tap("Tin B, Sealed"); tap("Put B here", "high");
  expect(strips()).toEqual(["flag on", "flag off"]);
  expect(strip("flag off").slice(6, 8)).toEqual(["low", "high"]);
  expect([...board().querySelectorAll(".exr-strip-name")].map((n) => n.textContent)).toEqual(["B, flag on", "B, flag off"]);
});
test("tins are grouped, and a board without a group works too", () => {
  draw(shelves);
  expect([...shelf("low").querySelectorAll(".exr-group")].map((g) => g.textContent)).toEqual(["ABred", "Cblue"]);
  document.body.replaceChildren(); page++;
  const { group_by: _, ...plain } = shelves;
  draw(plain);
  expect(tins("low")).toBe("ABC");
});
test("the keyboard stays where it was", () => {
  draw(shelves);
  button("Tin B, Sealed").focus();
  tap("Tin B, Sealed");
  expect(nameOf(document.activeElement!)).toBe("Tin B, Sealed");
  button("Put B here", "high").focus(); setDay(15); tap("Put B here", "high");
  expect(nameOf(document.activeElement!)).toBe("Tin B, Sealed");
  tap("Tin E, Open"); button("Sealed").focus(); tap("Sealed");
  expect(nameOf(document.activeElement!)).toBe("Sealed");
});
test("a board can leave out actions", () => {
  const { add: _a, remove: _r, max: _m, type: _t, ...actions } = shelves.actions, { here: _h, full: _f, ...refusals } = shelves.refusals;
  draw({ ...shelves, actions, refusals });
  expect(names()).not.toContain("One place less in Low shelf");
  tap("Tin B, Sealed");
  expect(names()).not.toContain("Remove B");
  expect(names()).not.toContain("Open");
  tap("Tin E, Open");
  expect(names()).not.toContain("Put E here");
});
test("a tin that is gone from the note is forgotten", () => {
  draw(shelves); tap("Tin E, Open"); document.body.replaceChildren();
  const { E: _, ...things } = shelves.things;
  draw({ ...change(shelves, "days.last", 12), things, goals: [], examples: [{ do: [], then: { limit: { low: 5 } } }] });
  expect(names()).not.toContain("Put E here");
});
test("removing or relabelling a tin that is somewhere else by then is not a yes", () => {
  draw(shelves);
  const day = (n: number) => { const s = board().querySelector<HTMLInputElement>('input[aria-label="Day"]')!; s.value = String(n); s.dispatchEvent(new Event("input", { bubbles: true })); };
  const verdict = () => board().querySelector("[role=status]")!.textContent!;
  day(15); button("Tin B, Sealed").click(); button("Put B here", "high").click();
  day(20); button("Tin B, Sealed").click(); button("Remove B").click();
  expect(verdict()).toContain("Not in this sample");
  expect(tins("high")).toContain("B");
  button("Tin B, Sealed").click(); button("Open").click();
  expect(verdict()).toContain("Not in this sample");
  day(10);
  expect(tins("low")).toContain("B");
});
test("a change from today is shown today, not on a day that is over", () => {
  draw(shelves);
  const slider = board().querySelector<HTMLInputElement>('input[aria-label="Day"]')!;
  slider.value = "5"; slider.dispatchEvent(new Event("input", { bubbles: true }));
  button("Tin B, Sealed").click(); button("Open").click();
  expect(slider.value).toBe("10");
  expect(names()).toContain("Tin B, Open");
});
test("a label that is gone from the note is forgotten", () => {
  draw(shelves);
  button("Tin E, Open").click(); button("Sealed").click();
  expect(names()).toContain("Tin E, Sealed");
  document.body.replaceChildren();
  draw(JSON.parse(JSON.stringify(shelves).replaceAll('"Sealed"', '"Closed"')));
  expect(names()).toContain("Tin E, Open");
});
test("without days and limits there is no slider, no strip, no seat and no bar", () => {
  draw(plain);
  tap("Tin C, Plain"); tap("Put C here", "high");
  expect(tins("high")).toBe("C");
  expect(board().querySelectorAll("input, [data-strip], .exr-seats, .exr-bar, .exr-row").length).toBe(0);
  expect(board().textContent).not.toMatch(/undefined|Free place/);
});
test("with label_first false a label needs a place, and is gone after it", () => {
  draw(plain);
  tap("Tin C, Plain"); tap("Gift");
  expect(answer()).toContain("No shelf yet");
  tap("Tin B, Plain"); tap("Gift");
  tap("Tin B, Gift"); tap("Remove B", "");
  expect(tins("")).toBe("BC");
  tap("Tin B, Plain"); tap("Put B here", "low");
  expect(button("Tin B, Plain")).toBeTruthy();
});
test("a move that is always refused changes nothing", () => {
  draw(plain);
  tap("Tin B, Plain"); tap("Put B here", "high");
  expect(answer()).toContain("Already on a shelf");
  expect(tins("low")).toBe("B");
});

test("the owner is a button, a tap shows the others, and the keyboard stays there", () => {
  draw(keepers);
  const main = button("Low shelf, Keeper: Ann");
  expect([main.getAttribute("aria-expanded"), names(shelf("low")).filter((n) => n.includes("Keeper"))]).toEqual(["false", ["Low shelf, Keeper: Ann"]]);
  main.focus(); main.click();
  expect(names(shelf("low")).filter((n) => n.startsWith("Give"))).toEqual(["Give Low shelf to Ben", "Give Low shelf to Cid", "Give Low shelf to nobody"]);
  expect(nameOf(document.activeElement!)).toBe("Low shelf, Keeper: Ann");
  button("Give Low shelf to Cid").focus(); tap("Give Low shelf to Cid");
  expect(nameOf(document.activeElement!)).toBe("Low shelf, Keeper: Cid");
  expect(answer()).toContain("Accepted");
  tap("Cold shelf, Keeper: nobody"); tap("Give Cold shelf to Ann");
  expect(answer()).toContain("Not for the night");
});
test("undo takes back both owners", () => {
  draw(keepers); tap("NEW_KITCHEN on"); setDay(15); tap("Tin A, Tin"); tap("Put A here", "high"); tap("Low shelf, Keeper: Ann"); tap("Give Low shelf to Cid"); setDay(12);
  expect([tins("high"), names().filter((n) => n.includes("Keeper: Cid")).length]).toEqual(["B", 2]);
  tap("Undo");
  expect([tins("low"), names().filter((n) => n.includes("Keeper"))]).toEqual(["A", ["Low shelf, Keeper: Ann", "High shelf, Keeper: Ben", "Cold shelf, Keeper: nobody"]]);
});
test("no tray if every tin has a shelf and stays on one", () => {
  const board = change(change(keepers, "things", { A: { sort: "dry" }, B: { sort: "fresh" } }), "actions", { move: keepers.actions.move, keeper: keepers.actions.keeper });
  draw({ ...board, refusals: { dry: board.refusals.dry, full: board.refusals.full, night: board.refusals.night, used: board.refusals.used } });
  expect(document.querySelector(".is-tray")).toBeNull();
  draw(keepers);
  expect(document.querySelector(".is-tray")).not.toBeNull();
});
test("shelves with the same name are called by their id", () => {
  draw(change(keepers, "containers.high.name", "Low shelf"));
  expect(names().filter((n) => n.includes("Keeper"))).toEqual(["low, Keeper: Ann", "high, Keeper: Ben", "cold, Keeper: nobody"]);
});
test("one label needs no legend", () => {
  draw(keepers);
  expect(document.querySelector(".exr-legend")!.textContent).toBe("TinFree place");
});
test("called.nobody: the word for no owner", () => {
  draw({ ...keepers, called: { ...keepers.called, nobody: "no keeper" } });
  tap("Low shelf, Keeper: Ann");
  expect(names().filter((n) => n.includes("no keeper"))).toEqual(["Give Low shelf to no keeper", "Cold shelf, Keeper: no keeper"]);
});
test("the seats of a container without people show its things", () => {
  draw(keepers);
  expect([seats("low"), seats("high"), seats("cold")]).toEqual(["1 of 2 places taken", "1 of 3 places taken", "0 of 1 places taken"]);
  tap("Tin A, Tin"); tap("Put A here", "high");
  expect([seats("low"), seats("high")]).toEqual(["0 of 2 places taken", "2 of 3 places taken"]);
});

test("nobody is offered only if an example or a goal leaves a shelf without a keeper", () => {
  draw({ ...keepers, goals: [] }); tap("Low shelf, Keeper: Ann");
  expect(names().filter((n) => n.startsWith("Give"))).toEqual(["Give Low shelf to Ben", "Give Low shelf to Cid"]);
});
test("a new owner counts from today, so the slider goes there", () => {
  draw(keepers); setDay(5); tap("Low shelf, Keeper: Ann"); tap("Give Low shelf to Cid");
  expect(board().querySelector<HTMLInputElement>("input[type=range]")!.value).toBe("10");
});
test("a board with other owners or shelves starts again", () => {
  const same = (value: unknown) => { document.body.replaceChildren(); draw(value); return names().find((n) => n.startsWith("Low shelf, Keeper")); };
  draw(keepers); tap("Low shelf, Keeper: Ann"); tap("Give Low shelf to Cid");
  expect(same(keepers)).toBe("Low shelf, Keeper: Cid");
  expect(same(change(keepers, "owners.Dot", { shift: "day" }))).toBe("Low shelf, Keeper: Ann");
  draw(keepers); tap("Low shelf, Keeper: Ann"); tap("Give Low shelf to Cid");
  expect(same(change(keepers, "containers.top", { name: "Top shelf", limit: 1, is: { sort: "plain" } }))).toBe("Low shelf, Keeper: Ann");
});
test("one label is nothing to choose, and a board can show a team for an owner", () => {
  draw(change(keepers, "called.owner_icon", "team"));
  button("Tin C, Tin").click();
  expect(board().querySelector(".exr-legend")!.textContent).toBe("Tin C");
  expect(names()).not.toContain("Tin");
  expect(board().querySelector("[data-owned] .exr-icon")!.getAttribute("data-icon")).toBe("team");
});
