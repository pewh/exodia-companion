// @vitest-environment happy-dom
import { beforeEach, expect, test } from "vitest";
import { pageOf } from "../src/blocks/board/page";
import { drawBlock } from "../src/blocks/draw";
import ExodiaCompanion from "../src/main";
import { badges, big, change, guest, keepers, lent, order, outage, payday, post, prices, shelves } from "./tea";
import { emptyApp } from "./helpers";

let page = 0;
beforeEach(() => { document.body.replaceChildren(); page++; });

const nameOf = (el: Element) => el.getAttribute("aria-label") ?? el.textContent!.trim();
const boards = () => [...document.querySelectorAll<HTMLElement>(".exr-board")];
const draw = (board: unknown, note = "") => drawBlock("repo-board", document.body.appendChild(document.createElement("div")), JSON.stringify(board), JSON.parse, note || `note ${page}.md`);
const button = (name: string, i = 0, board = boards()[i]!) => {
  const all = [...board.querySelectorAll("button")], found = all.find((b) => nameOf(b) === name);
  if (!found) throw new Error(`No button "${name}", only ${all.map(nameOf).join(", ")}`);
  return found;
};
/** "guest: ask" chooses the role first. */
const tap = (name: string, i = 0, board = boards()[i]!) => name.split(": ").forEach((part) => button(part, i, board).click());
const answer = (i = 0) => boards()[i]!.querySelector("[role=status]")!.textContent!;
const at = (i = 0) => boards()[i]!.querySelector("[aria-current]")?.textContent ?? "";
const lamps = () => [...boards()[0]!.querySelectorAll("li[aria-label]")].map((l) => nameOf(l).split(": ")[1]);
const flagSwitch = (i: number) => boards()[i]!.querySelector<HTMLElement>("[role=switch]")!;
const slide = (name: string, value: number) => {
  const input = boards()[0]!.querySelector<HTMLInputElement>(`input[aria-label="${name}"]`)!;
  input.value = String(value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
};
const text = () => boards()[0]!.textContent!;

test("path: a tap by the wrong role is refused with the reason", () => {
  draw(order);
  expect(answer()).toContain("Try something");
  tap("guest: ask");
  expect(answer()).toContain("Accepted");
  tap("guest: brew");
  expect(answer()).toContain("Only the cook");
  expect(at()).toContain("Asked");
  expect(text()).not.toContain("This step belongs to the cook.");
  tap("Why?");
  expect(text()).toContain("This step belongs to the cook.");
});
test("path: the date counts from today, and days pass", () => {
  draw(order);
  tap("next day");
  slide("Ready", 1);
  expect(text()).toContain("tomorrow");
  tap("guest: ask"); tap("cook: brew"); tap("cook: serve");
  expect(answer()).toContain("Not ready");
  tap("Why?");
  expect(text()).toContain("The answer says: WAIT");
  tap("next day"); tap("cook: serve");
  expect(at()).toContain("Served");
  expect(text()).toContain("Day 3");
  expect(text()).toContain("full");
});
test("path: accepted, but nothing changed", () => {
  draw(order);
  tap("guest: ask"); tap("ring");
  expect(answer()).toContain("Accepted, nothing changed");
  expect(answer()).toContain("The cook heard you.");
});
test("checks: lamps show passed, failed and not reached", () => {
  draw(guest);
  expect(lamps()).toEqual(["passed", "passed"]);
  tap("The door is open, no");
  expect(lamps()).toEqual(["failed", "not reached"]);
  expect(answer()).toContain("Closed");
});
test("checks: one slide is one step to undo", () => {
  draw(guest);
  tap("Seat, bar");
  for (const age of [20, 15, 11]) slide("Age", age);
  expect(answer()).toContain("Too young");
  tap("Undo");
  expect(boards()[0]!.querySelector("input")!.value).toBe("30");
  expect(answer()).toContain("Accepted");
  expect(button("Seat, bar").getAttribute("aria-pressed")).toBe("true");
});
test("checks: a number is shown with its unit, and a switch counts at once", () => {
  draw({ ...change(guest, "inputs.age.unit", "years old"), switches: { host: { say: "The host is in", start: true } },
    refusals: { ...guest.refusals, alone: { when: { host: false }, short: "Nobody in", pass: "Host in", text: "Nobody is in." } }, asks: { first: ["alone", "door", "young"] } });
  expect(text()).toContain("30 years old");
  tap("The host is in");
  expect(answer()).toContain("Nobody in");
});
test("checks: an input that does not matter is hidden", () => {
  draw(change(guest, "inputs.age.when", { seat: "bar" }));
  const row = () => boards()[0]!.querySelector("input")!.closest("[hidden]");
  expect(row()).not.toBeNull();
  tap("Seat, bar");
  expect(row()).toBeNull();
});
test("a switch counts for the next action", () => {
  draw(order);
  tap("guest: ask"); tap("The kitchen is open");
  expect(button("The kitchen is open").getAttribute("aria-checked")).toBe("false");
  tap("cook: brew");
  expect(answer()).toContain("Closed");
  tap("The kitchen is open"); tap("cook: brew");
  expect(at()).toContain("Brewing");
});
test("the button that passes a problem", () => {
  draw(change(change(order, "refusals.early.skip", true), "actions.serve.button", "Serve anyway"));
  tap("guest: ask"); tap("cook: brew"); tap("serve"); tap("Serve anyway");
  expect(at()).toContain("Served");
  tap("Undo");
  expect(answer()).toContain("Not ready");
});
test("undo and start again", () => {
  draw(order);
  tap("guest: ask"); tap("Undo");
  expect(at()).toBe("");
  expect(button("Undo").disabled).toBe(true);
  tap("guest: ask"); tap("cook: brew"); tap("Start again");
  expect(at()).toBe("");
});
test("goals are counted, and stay reached", () => {
  draw(order);
  slide("Ready", 0);
  expect(text()).toContain("0/1");
  tap("guest: ask"); tap("cook: brew"); tap("serve");
  expect(text()).toContain("1/1");
  tap("Start again");
  expect(text()).toContain("1/1");
});
test("drawn again, it still shows what was done", () => {
  const forget = draw(order, "a.md");
  tap("guest: ask");
  forget();
  document.body.replaceChildren();
  draw(order, "a.md");
  expect(at()).toContain("Asked");
  draw(order, "b.md");
  expect(at(1)).toBe("");
});
test("two panes with the same note show the same", () => {
  draw(order, "two.md"); draw(order, "two.md");
  tap("guest: ask", 1);
  expect(at(0)).toContain("Asked");
});
test("one flag for all boards of a note, not for another note", () => {
  const flagged = change(guest, "flag", "NEW_KITCHEN");
  draw(order, "c.md"); draw(flagged, "c.md"); draw(order, "d.md");
  flagSwitch(0).click();
  expect([0, 1, 2].map((i) => flagSwitch(i).getAttribute("aria-checked"))).toEqual(["false", "false", "true"]);
  expect(nameOf(flagSwitch(1))).toBe("NEW_KITCHEN off");
});
test("a change of the flag plays the same list again", () => {
  draw(order);
  slide("Ready", 0);
  tap("guest: ask"); tap("cook: brew"); tap("serve");
  expect(text()).toContain("full");
  flagSwitch(0).click();
  expect(at()).toContain("Served");
  expect(text()).toContain("empty");
});
test("a board that changed since does not play old actions that no longer exist", () => {
  const forget = draw(order, "e.md");
  tap("guest: ask");
  forget();
  document.body.replaceChildren();
  const { ask, ...actions } = order.actions;
  draw({ ...order, actions: { ...actions, order: ask }, examples: [{ do: [{ do: "order" }], then: { ok: true } }] }, "e.md");
  expect(at()).toBe("");
});
test("texts stay text", () => {
  draw(change(change(order, "title", "<b>Tea</b> {"), "states.0.say", "<i>Asked</i>"));
  tap("guest: ask");
  expect(document.querySelector("b, i")).toBeNull();
  expect(document.body.textContent).toContain("<b>Tea</b> {");
});
test("a broken board shows its text and the reason", () => {
  draw(change(order, "refusals.early.text", "{dyas}"));
  expect(document.querySelector(".exr-why")!.textContent).toContain('No fact called "dyas"');
  expect(document.querySelector("pre")!.textContent).toContain("A pot of tea");
});
test("Obsidian: the note's path is used, and the board is forgotten with its part of the note", () => {
  const blocks = new Map<string, (s: string, el: HTMLElement, ctx: object) => void>(), children: { unload(): void }[] = [];
  const plugin = Object.assign(Object.create(ExodiaCompanion.prototype) as ExodiaCompanion, {
    settings: { updater: "" }, app: emptyApp(), register() {}, loadData: async () => ({}), registerBasesView: () => true, addCommand() {}, addSettingTab() {},
    registerMarkdownCodeBlockProcessor: (kind: string, fn: never) => blocks.set(kind, fn),
  });
  return plugin.onload().then(() => {
    const show = (sourcePath: string) => blocks.get("repo-board")!(JSON.stringify(order), document.body.appendChild(document.createElement("div")), { sourcePath, addChild: (c: never) => children.push(c) });
    show("x.md"); show("x.md"); show("y.md");
    tap("guest: ask", 0);
    expect([at(0) !== "", at(1) !== "", at(2) !== ""]).toEqual([true, true, false]);
    children[0]!.unload();
    tap("Undo", 1);
    expect([at(0) !== "", at(1) !== ""]).toEqual([true, false]);
  });
});
test("places: the slider says which day is today, and which days are over", () => {
  draw(shelves);
  const shows = (day: number) => { slide("Day", day); return boards()[0]!.querySelector('input[aria-label="Day"]')!.getAttribute("aria-valuetext"); };
  expect([10, 8, 15].map(shows)).toEqual(["10, today", "8, over", "15"]);
});
test("checks: the answer agrees with the lamps before the first tap, and after undo", () => {
  const says = () => answer().includes("Accepted") ? "yes" : "no", lit = () => (lamps().includes("failed") ? "no" : "yes");
  draw({ ...change(guest, "inputs.age.start", 5), inputs: { ...guest.inputs, age: { ...guest.inputs.age, start: 5 }, seat: { ...guest.inputs.seat, start: "bar" } } });
  expect([says(), lit()]).toEqual(["no", "no"]);
  slide("Age", 40);
  expect([says(), lit()]).toEqual(["yes", "yes"]);
  tap("Undo");
  expect([says(), lit()]).toEqual(["no", "no"]);
});
test("checks: a flag change before the first tap counts", () => {
  draw({ ...change(change(guest, "refusals.young.when", { "if-off": { seat: "window" } }), "asks", { first: ["door", "young"] }), flag: "SUMMER" });
  expect(answer()).toContain("Accepted");
  flagSwitch(0).click();
  expect(answer()).toContain("Too young");
});
test("checks: a switch goes back with undo", () => {
  draw({ ...guest, switches: { key: { say: "Has a key", start: true } } });
  tap("Has a key");
  expect(button("Has a key").getAttribute("aria-checked")).toBe("false");
  tap("Undo");
  expect(button("Has a key").getAttribute("aria-checked")).toBe("true");
});
test("a board that breaks says so, and the others go on", () => {
  const note = `breaks ${page}`;
  draw(order, note); draw(guest, note); draw(change(order, "title", "Another pot"), note);
  [...pageOf(note).boards.values()][0]!.list = [{ do: "nonsense" }];
  tap("guest: ask", 2);
  expect(document.querySelector(".exr-broken")!.textContent).toContain('No action called "nonsense"');
  expect(boards()).toHaveLength(2);
  expect(at(1)).toContain("Asked");
  tap("The door is open, no", 0);
  expect(answer(0)).toContain("Closed");
  document.body.replaceChildren();
  draw(order, note);
  tap("guest: ask");
  expect(at()).toContain("Asked");
});
test("boards of another kind with the same title do not share anything", () => {
  const note = `titles ${page}`;
  draw(order, note); draw(change(guest, "title", order.title), note);
  tap("guest: ask", 0); tap("The door is open, no", 1);
  expect([at(0), answer(1)].join()).toMatch(/Asked.*Closed/);
});
test("a changed note forgets choices that are gone", () => {
  const note = `roles ${page}`;
  draw(order, note);
  tap("cook");
  document.body.replaceChildren();
  const chef = JSON.parse(JSON.stringify(order).replaceAll('"cook"', '"chef"'));
  draw(chef, note);
  expect(button("guest").getAttribute("aria-pressed")).toBe("true");
  document.body.replaceChildren();
  draw(guest, note);
  tap("Seat, bar");
  document.body.replaceChildren();
  draw(change(guest, "inputs.seat.choices", ["window", "door"]) && JSON.parse(JSON.stringify(guest).replaceAll('"bar"', '"door"')), note);
  expect(button("Seat, window").getAttribute("aria-pressed")).toBe("true");
});
test("a changed text in the note keeps what was done", () => {
  const note = `texts ${page}`;
  draw(order, note);
  tap("guest: ask");
  document.body.replaceChildren();
  draw(change(order, "refusals.closed.text", "The kitchen is shut."), note);
  expect(at()).toContain("Asked");
});
test.each(["__proto__", "constructor"])("a flag or an input called %s works like any other", (name) => {
  draw({ ...order, flag: name });
  expect(flagSwitch(0).getAttribute("aria-checked")).toBe("true");
  flagSwitch(0).click();
  expect(flagSwitch(0).getAttribute("aria-checked")).toBe("false");
  document.body.replaceChildren();
  const data = JSON.stringify({ ...order, title: "Another" }).replaceAll('"ready"', JSON.stringify(name));
  drawBlock("repo-board", document.body.appendChild(document.createElement("div")), data, JSON.parse, `names ${page}`);
  tap("guest: ask");
  expect(at()).toContain("Asked");
  expect(text()).toContain("tomorrow");
});
test("path: the clock says the name of the stop", () => {
  draw(post);
  expect(text()).toContain("Day 10");
  tap("next date");
  expect(text()).toContain("The 18th");
  expect(text()).not.toContain("Day 1");
});
test("path: who may do a step, and what just happens", () => {
  draw({ ...change(post, "actions.pack.by", ["shop", "guest"]), actions: { ...change(post, "actions.pack.by", ["shop", "guest"]).actions, rain: { by: "sky", days: 0, to: [{ when: {}, state: "" }] } } });
  const people = [...boards()[0]!.querySelectorAll(".exr-who button")].map(nameOf);
  expect(people).toEqual(["shop", "guest"]);
  tap("guest: pack"); tap("rain");
  expect(at()).toBe("");
  expect(text()).toContain("Day 10");
  expect(button("rain").closest(".exr-clock")).not.toBeNull();
});

test("a state whose name says the same is written once", () => {
  document.body.replaceChildren();
  drawBlock("repo-board", document.body, JSON.stringify(change(order, "states.0.say", "Asked for tea")), JSON.parse, "once.md");
  expect([...document.querySelectorAll(".exr-state")].map((s) => s.textContent)).toEqual(["Asked for teaasked", "Brewing", "Served"]);
});
test("path: what happens by itself is done, not accepted", () => {
  draw(post);
  tap("pack");
  expect(answer()).toContain("Accepted");
  tap("next date");
  expect(answer()).toBe("Done");
});
test("path: with own_steps, only the buttons of the chosen person are there", () => {
  draw({ ...order, own_steps: true });
  const shown = () => [...boards()[0]!.querySelectorAll<HTMLElement>("button.exr-act")].filter((b) => !b.hidden).map(nameOf);
  expect(shown()).toEqual(["ask", "ring", "next day"]);
  tap("cook");
  expect(shown()).toEqual(["brew", "serve", "next day"]);
  tap("guest");
  tap("ask");
  tap("cook");
  tap("brew");
  expect(at()).toContain("Brewing");
  draw(order);
  expect([...boards()[1]!.querySelectorAll<HTMLElement>("button.exr-act")].every((b) => !b.hidden)).toBe(true);
});
test("checks: a check with only is a lamp when it is there", () => {
  draw(change(guest, "refusals.young.only", { seat: "bar" }));
  expect(lamps()).toHaveLength(1);
  tap("Seat, bar");
  expect(lamps()).toHaveLength(2);
});
test("path: what changed shows, also in the first state", () => {
  draw(change(order, "actions.ring", { by: "guest", to: [{ when: {}, state: "", set: { cup: "full" } }] }));
  const chips = () => [...boards()[0]!.querySelectorAll(".exr-fact")].map((one) => one.textContent);
  expect(chips()).toEqual([]);
  tap("guest: ring");
  expect(chips().join()).toContain("full");
});

const lines = () => [...boards()[0]!.querySelectorAll(".exr-line")].filter((l) => !(l as HTMLElement).hidden).map((l) => [...l.children].map((c) => c.textContent).join(" | "));
const rungs = () => [...boards()[0]!.querySelectorAll(".exr-rung")].map((l) => [...l.children].map((c) => c.textContent).filter(Boolean).join(" | "));

test("sums: every step with words is one line, with unit and commas", () => {
  draw(payday);
  expect(lines()).toEqual(["A day | 60 cups", "Rate | 5 percent", "Fee | 6", "Left | 110"]);
  slide("Cups sold", 60);
  expect(lines()).toEqual(["A day | 30 cups", "Rate | 0 percent", "Left | 56"]);
  expect(lamps()).toEqual(["passed", "passed"]);
  draw(big, "big.md");
  expect(boards()[1]!.textContent).toContain("77,000");
  expect(boards()[1]!.textContent).toContain("1,100,000");
});
test("sums: a rung says where it starts and whether it is reached, the next one what is missing", () => {
  draw(badges);
  expect(rungs()).toEqual(["Green | from 10 cups, 2 guests | points 1 | reached", "Black | from 50 cups, 5 guests | points 2 | next | 40 more cups, 3 more guests",
    "Gold | from 100 cups, 10 guests | points 3 | not yet"]);
  slide("Cups", 120);
  slide("Guests", 4);
  expect(rungs()[1]).toContain("next | 1 more guest");
  expect(rungs()[1]).not.toContain("more cups");
});
test("sums: after a refusal before the sum there is no number of a step", () => {
  draw(payday);
  tap("The shop is open, no");
  expect(answer()).toContain("Closed");
  expect(text().split("Not worked out")).toHaveLength(2);
  expect(lines()).toEqual([]);
  tap("The shop is open, yes");
  expect(lines()).toHaveLength(4);
  expect(text()).not.toContain("Not worked out");
});
test("sums: undo takes a switch back", () => {
  draw(payday);
  tap("The shop is open, no");
  tap("Undo");
  expect(answer()).toContain("Accepted");
  expect(lines()).toHaveLength(4);
});
test("path: a note can name the answer in place of Accepted", () => {
  draw(change(order, "actions.ask.notes", [{ when: {}, title: "Ordered, but late", say: "The cook is busy." }]));
  tap("guest: ask");
  expect(answer()).toContain("Ordered, but late");
  expect(answer()).toContain("The cook is busy.");
  expect(answer()).not.toContain("Accepted");
  expect(at()).toContain("Asked");
});
test("path: a long name of a state may break at its underscores", () => {
  draw(change(order, "states", [...order.states, { name: "sent_back_to_the_cook", say: "Sent back" }]));
  const name = [...boards()[0]!.querySelectorAll(".exr-small")].find((e) => e.textContent === "sent_back_to_the_cook")!;
  expect(name.querySelectorAll("wbr")).toHaveLength(4);
});
test("sums: a line of words is marked when it is not the usual one", () => {
  draw(outage);
  const marked = () => [...boards()[0]!.querySelectorAll(".exr-line")].map((l) => `${l.textContent}${l.classList.contains("is-changed") ? " !" : ""}`);
  expect(marked()).toEqual(["Bake a cakeWorks", "Make teaWorks", "WhereIn the kitchen"]);
  expect(answer()).toContain("All good in the In the kitchen");
  tap("The oven works, no");
  expect(marked()).toEqual(["Bake a cakeStops !", "Make teaCold only !", "WhereIn the yard"]);
  expect(answer()).toContain("Something is off");
  expect(boards()[0]!.querySelectorAll(".exr-line svg")).toHaveLength(2);
});
test("sums: with no checks there is no empty list of them", () => {
  draw(outage);
  expect(boards()[0]!.querySelector(".exr-lamps")).toBeNull();
});
test("start again also puts choices and switches back", () => {
  draw(order);
  tap("cook"); slide("Ready", 4); tap("The kitchen is open");
  tap("Start again");
  expect(button("guest").getAttribute("aria-pressed")).toBe("true");
  expect(boards()[0]!.querySelector<HTMLInputElement>("input[type=range]")!.value).toBe("1");
  expect([...boards()[0]!.querySelectorAll("[role=switch]")].at(-1)!.getAttribute("aria-checked")).toBe("true");
  expect(button("Start again").disabled).toBe(true);
});
test("path: after another choice the old answer does not stay", () => {
  draw(order);
  tap("guest: ask");
  expect(answer()).toContain("Accepted");
  tap("cook");
  expect(answer()).not.toContain("Accepted");
  expect(answer()).toContain("Now tap an action");
  tap("brew");
  expect(answer()).toContain("Accepted");
});
test("path: a board that says what to show draws dots, boxes and cards, and nothing else", () => {
  draw({ ...order, keeps: { ...order.keeps, milk: "no", sugar: "no" }, show: { ready: { say: "Cups ready", of: 5 }, cup: { say: "A cup, {milk} milk", good: "full" }, milk: { boxes: ["no"] } } });
  const kept = () => boards()[0]!.querySelector(".exr-kept")!;
  const chips = () => [...kept().children].map((c) => c.textContent);
  expect(chips()).toEqual(["Cups ready0 of 5", "A cup, no milkempty", "milkno"]);
  expect(kept().querySelectorAll(".exr-pip.is-on")).toHaveLength(0);
  expect(kept().querySelector("[aria-current]")!.textContent).toBe("no");
  expect(kept().querySelector(".is-good")).toBeNull();
  slide("Ready", 4); tap("guest: ask");
  expect(kept().querySelectorAll(".exr-pip")).toHaveLength(5);
  expect(kept().querySelectorAll(".exr-pip.is-on")).toHaveLength(4);
  tap("Start again"); slide("Ready", 0); tap("guest: ask"); tap("cook"); tap("brew"); tap("serve");
  expect(kept().querySelector(".is-good")!.textContent).toBe("A cup, no milkfull");
});
test("path: a card may wait for a value that only another card ever gets", () => {
  draw({ ...order, keeps: { ...order.keeps, milk: "no" }, show: { cup: { good: "full" }, milk: { good: "full" } } });
  expect([...boards()[0]!.querySelector(".exr-kept")!.children].map((c) => c.textContent)).toEqual(["cupempty", "milkno"]);
});
test("path: with own_steps, only the inputs that the chosen person's buttons ask for are there", () => {
  draw({ ...order, own_steps: true });
  const shown = () => !boards()[0]!.querySelector<HTMLInputElement>('input[aria-label="Ready"]')!.closest("[hidden]");
  expect(shown()).toBe(true);
  tap("cook");
  expect(shown()).toBe(false);
  tap("guest");
  expect(shown()).toBe(true);
});
test("path: a button with only is there when that holds", () => {
  draw(change(order, "actions.ring.only", { state: "asked" }));
  const there = () => !button("ring").hidden;
  expect(there()).toBe(false);
  tap("guest: ask");
  expect(there()).toBe(true);
});

const focused = () => document.activeElement as HTMLElement;
test("path: the keyboard does not stay on a button that hid itself", () => {
  draw(change(order, "actions.ask.only", { state: "" }));
  button("ask").focus();
  tap("ask");
  expect(boards()[0]!.contains(focused())).toBe(true);
  expect(focused().tagName).toBe("BUTTON");
  expect(focused().closest("[hidden]")).toBeNull();
});
test("show: a day that is reached reads as the given word", () => {
  draw({ ...order, show: { ready: { say: "Cup", reached: "now" } } });
  const chip = () => boards()[0]!.querySelector(".exr-fact")!.textContent;
  tap("guest: ask");
  expect(chip()).toBe("Cuptomorrow");
  tap("next day");
  expect(chip()).toBe("Cupnow");
  tap("next day");
  expect(chip()).toBe("Cupnow");
});
test("an opened reason goes away in every place when a choice changes in one", () => {
  draw(order, "two.md");
  draw(order, "two.md");
  tap("guest: brew");
  tap("Why?", 1);
  expect(boards()[1]!.textContent).toContain("This step belongs to the cook.");
  tap("cook", 0);
  expect(boards()[1]!.textContent).not.toContain("This step belongs to the cook.");
});
test("start again goes to the start that the note has now", () => {
  draw(order, "m.md");
  flagSwitch(0).click();
  document.body.replaceChildren();
  const closed = change(order, "switches.open.start", false);
  draw(closed, "m.md");
  expect(boards()[0]!.querySelector('.exr-switches [role="switch"]')!.getAttribute("aria-checked")).toBe("false");
});
test("own_steps: an input that a passing day asks for is there", () => {
  draw({ ...order, own_steps: true, actions: { ...order.actions, "next day": { ...order.actions["next day"], asks_for: ["ready"] } } });
  tap("cook");
  expect(boards()[0]!.querySelector('input[aria-label="Ready"]')!.closest("[hidden]")).toBeNull();
});
test("pick: another choice and the old answer is no longer shown", () => {
  draw(prices);
  tap("save");
  expect(answer()).not.toContain("Changed");
  boards()[0]!.querySelector<HTMLElement>('.exr-choices button[aria-pressed="false"]')!.click();
  expect(answer()).toBe("Changed. Now tap an action.");
});
test("days: another plan and the old answer is no longer shown", () => {
  draw(lent);
  tap("lend");
  expect(answer()).not.toContain("Changed");
  slide("To day", 20);
  expect(answer()).toBe("Changed. Now tap an action.");
});
test("places: with nothing changed there is nothing to start again", () => {
  draw(keepers);
  const thing = () => boards()[0]!.querySelector<HTMLElement>(".exr-thing")!, again = () => button("Start again") as HTMLButtonElement;
  thing().click();
  thing().click();
  expect(again().disabled).toBe(true);
});
