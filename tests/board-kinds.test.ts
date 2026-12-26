import { expect, test } from "vitest";
import { type Action, readBoard } from "../src/blocks/board/data";
import { play as playBoard, runExamples as run } from "../src/blocks/board/examples";
import { path, type PathState } from "../src/blocks/board/path";
import type { PathBoard } from "../src/blocks/board/data";
import { change, guest, order, post, shelves } from "./tea";

const play = (board: unknown, list: Action[], flag: boolean) => playBoard(readBoard(board), list, flag);
const runExamples = (board: unknown) => run(readBoard(board));
const shorts = (board: unknown, list: Action[], flag = true) => play(board, list, flag).answer.problems.map((p) => p.short);
const early: Action[] = [{ do: "ask", by: "guest", ready: 1 }, { do: "brew", by: "cook" }, { do: "serve", by: "cook" }];

test("path: role, state, and days that pass", () => {
  expect(shorts(order, [{ do: "ask", by: "guest", ready: 1 }, { do: "brew", by: "guest" }])).toEqual(["Only the cook"]);
  expect(shorts(order, [{ do: "brew", by: "cook" }])).toEqual(["Nobody asked"]);
  expect(play(order, early, true).answer.problems[0]).toMatchObject({ short: "Not ready", text: "Ready in 1 days.", quote: "WAIT" });
  expect(play(order, early, false).answer.problems[0]!.quote).toBe("");
  expect(play(order, [...early.slice(0, 2), { do: "next day", by: "shop" }, early[2]!], true).state).toMatchObject({ at: "served", today: 1 });
});
test("path: the first line of `to` that holds counts, also by flag", () => {
  const list: Action[] = [{ do: "ask", ready: 0 }, { do: "brew" }, { do: "serve" }];
  expect(play(order, list, true).state).toMatchObject({ kept: { cup: "full" } });
  expect(play(order, list, false).state).toMatchObject({ at: "served", kept: { cup: "empty" } });
});
test("a refused action changes nothing", () => {
  const board = readBoard(order) as PathBoard, before = path.start(board), copy = structuredClone(before);
  expect(path.act(board, before, { do: "serve", by: "cook" }, true).state).toEqual(copy);
  expect(before).toEqual(copy);
});
test("checks: the first that fails, and an unknown input", () => {
  expect(shorts(guest, [{ age: 11, "door open": false }])).toEqual(["Closed"]);
  expect(play(guest, [{ age: 11 }, { seat: "bar" }], true).answer.problems[0]!.text).toBe("The bar is for guests of 12 and older, not 11.");
  expect(() => play(guest, [{ agge: 11 }], true)).toThrow('No input called "agge"');
  expect(() => play(order, [{ do: "ask", redy: 1 }], true)).toThrow('No input called "redy"');
  expect(() => play(order, [{ do: "aks" }], true)).toThrow('No action called "aks"');
});
test("a wrong name is found when the board is read", () => {
  const says = (board: unknown, why: string) => expect(() => readBoard(board)).toThrow(why);
  says(change(order, "refusals.early.text", "Ready in {dyas}"), 'Refusal "early", asked by "serve": No fact called "dyas"');
  says(change(order, "refusals.early.when", { true: { left: 1 } }), "Use if-on and if-off");
  says(change(order, "refusals.early.when", { on: { left: 1 } }), "Use if-on and if-off");
  says(change(order, "refusals.early.when", { state: { not: "a" }, lft: 1 }), 'No fact called "lft"');
  says(change(order, "refusals.early.quote", { "if-off": "{dyas}" }), 'No fact called "dyas"');
  says(change(order, "actions.serve.to", [{ when: {}, state: "servd" }]), 'Action "serve": No state called "servd"');
  says(change(order, "actions.serve.to", [{ when: {}, set: { cap: 1 } }]), 'Action "serve": No kept value called "cap"');
  says(change(order, "actions.serve.asks", { first: ["erly"] }), 'Action "serve": No refusal called "erly"');
  says(change(order, "actions.ask.asks_for", ["redy"]), 'Action "ask": No input called "redy"');
  says(change(order, "start", "nowhere"), 'No state called "nowhere"');
  says(change(guest, "refusals.young.text", "{agge}"), 'Refusal "young": No fact called "agge"');
  says({ ...order, kind: "maze" }, 'This block needs a newer Exodia Companion: it does not know boards of the kind "maze"');
  says({ ...order, examples: [] }, "This board has no examples");
});
test("a typing mistake in a field is found too", () => {
  const says = (board: unknown, why: string) => expect(() => readBoard(board)).toThrow(why);
  says(change(order, "refusals.early.qoute", "x"), 'Refusal "early" has an unknown field "qoute"');
  says(change(order, "refusals.extra", { when: {}, short: "x", text: "x" }), 'Refusal "extra" is never asked');
  says(change(order, "refusals.early.short", undefined), 'Refusal "early", asked by "serve", has no short');
  says(change(order, "flag", undefined), "This board has no flag, so if-on and if-off mean nothing");
  says(change(guest, "refusals.young.pass", undefined), 'Refusal "young" has no pass');
  says(change(order, "examples.0.then", {}), "Example 1 expects nothing");
  says(change(order, "examples.0.then", { holds: [] }), 'Example 1 has an unknown field "holds"');
  for (const path of ["actions.serve.to.0.flag", "actions.ring.notes.0.flag", "examples.0.flag"]) says(change(order, path, "on"), 'A flag is if-on or if-off, not "on"');
  says(change(order, "keeps.today", 1), 'Two facts are called "today"');
  for (const data of [null, "x", [], 3]) says(data, "This is not a board");
});
test("accepted, and nothing changed", () => {
  const { answer, state } = play(order, [{ do: "ask", by: "guest", ready: 1 }, { do: "ring", by: "guest" }], true);
  expect([answer.ok, answer.nothing, answer.note, (state as PathState).at]).toEqual([true, true, "The cook heard you.", "asked"]);
});
test("a switch counts for its own action only", () => {
  const list: Action[] = [{ do: "ask", by: "guest", ready: 0, open: true }, { do: "brew", by: "cook", open: false }];
  expect(play(order, list, true)).toMatchObject({ answer: { ok: false }, state: { at: "asked" } });
  expect(play(order, [...list, { do: "brew", by: "cook" }], true)).toMatchObject({ answer: { ok: true }, state: { at: "brewing" } });
});
test("a word that only some actions have is checked for each of them", () => {
  expect(() => readBoard(change(order, "refusals.early.text", "Not while {doing}"))).toThrow('Refusal "early", asked by "serve": No fact called "doing"');
});
test("a button shows only when it can pass the only problem", () => {
  const eager = change(change(order, "refusals.early.skip", true), "actions.serve.button", "Serve anyway");
  expect(play(eager, early, true).answer.button).toBe("Serve anyway");
  expect(play(eager, [...early.slice(0, 2), { ...early[2], anyway: true } as Action], true).state).toMatchObject({ at: "served" });
  expect(play(order, early, true).answer.button).toBe("");
});
test("examples that fail are named", () => {
  expect(runExamples(order)).toEqual([]);
  expect(runExamples(guest)).toEqual([]);
  expect(runExamples(change(order, "examples.0.then", { ok: false }))).toEqual(["Example 1 (if-on): expected ok false, got true", "Example 1 (if-off): expected ok false, got true"]);
  expect(runExamples(change(order, "examples.0", { flag: "if-on", do: [{ do: "ask" }], then: { at: "served", kept: { ready: 2 } } })))
    .toEqual(["Example 1 (if-on): expected at served, got asked", 'Example 1 (if-on): expected kept {"ready":2}, got {"ready":0}']);
  expect(runExamples(change(order, "examples.0.do", [{ do: "aks" }]))[0]).toBe('Example 1 (if-on): No action called "aks"');
});
test("checks: an expectation can name the inputs", () => {
  const wants = (set: object) => runExamples(change(guest, "examples.0.then", { ok: true, set }));
  expect(wants({ age: 11, seat: "window" })).toEqual([]);
  expect(wants({ age: 12 })[0]).toBe('Example 1 (if-on): expected set {"age":12}, got {"age":11}');
  expect(() => wants({ agge: 12 })).toThrow('Example 1: No input called "agge"');
});
test("a value that can never be is found when the board is read", () => {
  const says = (board: unknown, why: string) => expect(() => readBoard(board)).toThrow(why);
  says(change(order, "refusals.order.when", { state: { not: "askd" } }), 'Refusal "order", asked by "brew": state is never "askd"');
  says(change(order, "refusals.order.when", { state: ["asked", "brewin"] }), 'state is never "brewin"');
  says(change(order, "refusals.closed.when", { by: "cok" }), 'by is never "cok"');
  says(change(order, "refusals.closed.when", { cup: "ful" }), 'cup is never "ful"');
  says(change(order, "refusals.early.when", { left: "1" }), 'left is a number, and "1" is not');
  says(change(order, "refusals.closed.when", { open: "no" }), 'open is a boolean, and "no" is not');
  says(change(order, "refusals.closed.when", { open: {} }), "open has an empty test");
  says(change(order, "refusals.closed.when", { state: [] }), "state has an empty test");
  says(change(order, "refusals.closed.when", { open: null }), "open has an empty test");
  says(change(order, "refusals.closed.when", { state: { under: 3 } }), "state is not a number");
  says(change(order, "actions.serve.to.0.when", { state: "brewin" }), 'Action "serve": state is never "brewin"');
  says(change(order, "actions.ring.notes.0.when", { state: "askd" }), 'state is never "askd"');
  says(change(guest, "refusals.young.when", { seat: "baar" }), 'Refusal "young": seat is never "baar"');
  says(change(shelves, "refusals.here.when", { "from day": "lo" }), 'from day is never "lo"');
  says(change(shelves, "refusals.here.when", { label: "Opne" }), 'label is never "Opne"');
  says(change(shelves, "counts.open.of", { label: "Opne" }), 'Count "open": label is never "Opne"');
  says(change(shelves, "counts.open.of", { colour: "rde" }), 'Count "open": colour is never "rde"');
  for (const board of [order, guest, shelves]) expect(() => readBoard(board)).not.toThrow();
});
test("goals and examples may only name what the board has", () => {
  const wants = (board: object, then: object, why: string) => {
    expect(() => readBoard(change(board, "examples.0.then", then))).toThrow(`Example 1: ${why}`);
    expect(() => readBoard({ ...board, goals: [{ say: "Do it", reach: then }] })).toThrow(`Goal 1: ${why}`);
  };
  wants(order, { at: "servd" }, 'No state called "servd"');
  wants(order, { kept: { cop: "full" } }, 'No kept value called "cop"');
  wants(order, { kept: { cup: "ful" } }, 'cup is never "ful"');
  wants(guest, { set: { agge: 1 } }, 'No input called "agge"');
  wants(guest, { set: { seat: "baar" } }, 'seat is never "baar"');
  wants(shelves, { limit: { lwo: 4 } }, 'No container called "lwo"');
  wants(shelves, { holds: [{ thing: "Z", in: "low", day: 1 }] }, 'No thing called "Z"');
  wants(shelves, { holds: [{ thing: "A", in: "lwo", day: 1 }] }, 'No container called "lwo"');
  wants(shelves, { holds: [{ thing: "A", in: "low", day: 31 }] }, "There is no day 31");
  wants(shelves, { holds: [{ thing: "A", in: "low", day: 1, label: "Opne" }] }, 'No label called "Opne"');
  wants(shelves, { shown: [{ in: "lwo", day: 1, number: 1 }] }, 'No container called "lwo"');
  wants(order, { ok: "yes" }, "ok is not true or false");
  wants(order, { shorts: "Closed" }, "shorts is not a list");
});
test("path: an action without a line for this case is not a yes", () => {
  const board = change(order, "actions.brew.to", [{ when: { ready: 5 }, state: "brewing" }]);
  const { answer, state } = play(board, [{ do: "ask", by: "guest", ready: 1 }, { do: "brew", by: "cook" }], true);
  expect([answer.ok, answer.unknown, answer.problems[0]!.short, (state as PathState).at]).toEqual([false, true, "Not in this sample", "asked"]);
  // Days pass without a line, and a note can say that nothing changes.
  expect(play(change(order, "actions.ring.to", []), [{ do: "next day" }, { do: "ask", by: "guest" }, { do: "ring", by: "guest" }], true).answer).toMatchObject({ ok: true, nothing: true });
});
test("a board that could not be meant like this is refused", () => {
  const says = (board: unknown, why: string) => expect(() => readBoard(board)).toThrow(why);
  says(change(order, "actions.brew.asks", { first: ["who"], all: ["closed", "order"] }), 'Action "brew" asks both first and all');
  says(change(order, "states.1.name", "asked"), 'Two states are called "asked"');
  says(change(order, "note", 5), "This board has no note");
  says(change(order, "flag", true), "This board has no flag");
  says(change(order, "inputs.ready.start", 9), 'Input "ready" does not start between its min and max');
  says(change(order, "actions.next day.days", 0.5), 'Action "next day": days is not a whole number');
  says(change(order, "examples.0.do", undefined), "Example 1 has no do");
  says(change(shelves, "days.last", 1_000_000), "days: last is not a whole number from 1 to 366");
  says(change(shelves, "days.last", "30"), "days: last is not a whole number from 1 to 366");
  says(change(shelves, "days.today", 10.5), "days: today is not a whole number from 1 to 366");
  says(change(shelves, "days.today", 31), "today is not between 1 and the last day");
  says(change(shelves, "containers.low.limit", 2.5), 'Container "low": limit is not a whole number');
  says(change(shelves, "start.1.thing", "A"), 'Start 2: "A" already has a place');
  says(change(shelves, "start", undefined), "This board has no start");
  says(change(order, "states", undefined), "This board has no states");
});
test("next stop goes to the first stop after today, and then the calendar ends", () => {
  const next: Action = { do: "next date" }, days = (n: number) => play(post, Array(n).fill(next), true);
  expect([0, 1, 2].map((n) => (days(n).state as PathState).today)).toEqual([10, 18, 30]);
  expect(days(3)).toMatchObject({ answer: { ok: false, unknown: true, problems: [{ short: "Not in this sample" }] }, state: { today: 30 } });
});
test("a kept day can be counted from today", () => {
  const list: Action[] = [{ do: "pack" }, { do: "next date" }];
  expect((play(post, list, true).state as PathState).kept.ready).toBe(19);
  expect(play(post, [...list, { do: "send" }], true).answer.problems[0]!.text).toBe("Ready in 1 days.");
  expect(play(post, [...list, { do: "next date" }, { do: "send" }], true).state).toMatchObject({ at: "sent" });
});
test("mistakes in a calendar", () => {
  const says = (path: string, value: unknown, why: string) => expect(() => readBoard(change(post, path, value))).toThrow(why);
  says("calendar.stops", [], "The calendar has no stops");
  says("calendar.stops.0.day", 9, "Stop 1 is not after day 10");
  says("calendar.stops.1.day", 18, "Stop 2 is not after day 18");
  says("calendar.stops.1.say", "", "Stop 2 has no say");
  says("calendar.start", "10", "calendar: start is not a whole number");
  says("calendar", undefined, 'Action "next date": there is no calendar');
  says("actions.next date.days", "next week", 'Action "next date": days is not a whole number');
  says("actions.pack.to.0.set", { ready: { in_days: 1.5 } }, "in_days is not a whole number");
  says("actions.pack.to.0.set", { ready: { in_day: 1 } }, 'unknown field "in_day"');
  says("actions.pack.to.0.set", { ready: "soon" }, 'ready is a number, and "soon" is not');
});
test("path: a step that two people may do", () => {
  const both = change(change(post, "actions.pack.by", ["shop", "guest"]), "actions.pack.asks", { first: ["who"] }) as typeof post;
  const board = { ...both, refusals: { ...both.refusals, who: { when: { allowed: false }, short: "Only the {may}", text: "Not the {by}." } } };
  for (const by of ["shop", "guest"]) expect(play(board, [{ do: "pack", by }], true).state).toMatchObject({ at: "packed" });
  expect(play(board, [{ do: "pack", by: "post" }], true).answer.problems[0]).toMatchObject({ short: "Only the shop or guest", text: "Not the post." });
  expect(play(board, [{ do: "pack" }], true).answer.ok).toBe(true);
  expect(() => readBoard(change(post, "actions.pack.by", []))).toThrow('Action "pack" has no by');
  expect(() => readBoard(change(post, "actions.pack.by", ["shop", ""]))).toThrow('Action "pack" has no by');
});
test("path: something that happens without a day passing", () => {
  const rain = { ...post, actions: { ...post.actions, rain: { by: "sky", days: 0, to: [{ when: { state: "packed" }, state: "" }] } } };
  expect(play(rain, [{ do: "pack" }, { do: "rain" }], true).state).toMatchObject({ at: "", today: 10 });
  expect(play(rain, [{ do: "rain" }], true).answer.problems[0]!.short).toBe("Not in this sample");
  expect(() => readBoard(change(post, "actions.pack.days", -1))).toThrow("days is not a whole number");
});
test("path: an expectation can name the day", () => {
  const wants = (today: unknown) => runExamples(change(post, "examples.0", { do: [{ do: "next date" }], then: { today } }));
  expect(wants(18)).toEqual([]);
  expect(wants(10)).toEqual(["Example 1 (if-on): expected today 10, got 18", "Example 1 (if-off): expected today 10, got 18"]);
  expect(() => wants("18")).toThrow("Example 1: today is not a whole number");
});
test("a yes on a path says what it changed, unless the board has its own words for it", () => {
  const note = (list: Action[], board: unknown = post) => play(board, list, true).answer.note, next: Action = { do: "next date" };
  expect(note([{ do: "pack" }])).toBe("Now: Packed");
  expect(note([{ do: "pack" }, next])).toBe("");
  expect(note([{ do: "pack" }, next, next, { do: "send" }])).toBe("Now: Sent");
  expect(note([{ do: "pack" }], change(change(post, "keeps.packer", "nobody"), "actions.pack.to.0.set", { packer: "Ann" }))).toBe("Now: Packed. Packer: Ann");
  expect(note([{ do: "pack" }], change(post, "actions.pack.notes", [{ when: {}, say: "In a box" }]))).toBe("In a box");
});
test("path: a no can leave something behind", () => {
  const board = change(order, "refusals.early.leaves", { cup: "cold" }), said = play(board, early, true);
  expect(said.answer.ok).toBe(false);
  expect(said.state).toMatchObject({ at: "brewing", today: 0, kept: { ready: 1, cup: "cold" } });
  // The step after it goes on from there, and undo takes the step back with what it left
  expect(play(board, [...early, { do: "next day" }], true).state).toMatchObject({ at: "brewing", kept: { cup: "cold" } });
  expect(play(board, early.slice(0, 2), true).state).toMatchObject({ kept: { cup: "empty" } });
  expect(play(order, early, true).state).toMatchObject({ kept: { cup: "empty" } });
});
test("path: what a no leaves must be something the board keeps", () => {
  const says = (board: object, value: unknown, why: string) => expect(() => readBoard(change(board, "refusals.early.leaves", value))).toThrow(why);
  says(order, { plate: "full" }, 'No kept value called "plate"');
  says(order, { cup: 5 }, "cup is a string, and 5 is not");
  says(order, {}, 'Refusal "early": leaves is empty');
  const goal = [{ say: "Let the tea get cold", reach: { kept: { cup: "cold" } } }];
  expect(() => readBoard(change(order, "goals", goal))).toThrow('cup is never "cold"');
  expect(() => readBoard(change(change(order, "goals", goal), "refusals.early.leaves", { cup: "cold" }))).not.toThrow();
  expect(() => readBoard(change(shelves, "refusals.wet.leaves", { cup: "cold" }))).toThrow('Refusal "wet": only a path board can have leaves');
});
test("path: with own_steps, a step of somebody else is not in the sample", () => {
  const board = { ...order, own_steps: true };
  expect(play(board, [{ do: "brew", by: "guest" }], true).answer).toMatchObject({ ok: false, unknown: true });
  expect(play(board, [{ do: "ask", by: "guest" }, { do: "next day", by: "cook" }], true).answer.ok).toBe(true);
  expect(() => readBoard({ ...order, own_steps: "yes" })).toThrow("This board: own_steps is not true or false");
});
test("only: a check that is not there for this guest is not asked", () => {
  const board = change(change(guest, "refusals.young.only", { seat: "bar" }), "refusals.young.when", { age: { under: 12 } });
  expect(runExamples(board)).toEqual([]);
  expect(shorts(board, [{ age: 11 }])).toEqual([]);
  expect(shorts(board, [{ age: 11, seat: "bar" }])).toEqual(["Too young"]);
  for (const [only, why] of [[{ seat: "roof" }, 'seat is never "roof"'], [{ set: "bar" }, 'No fact called "set"'], [{}, 'only is empty'], ["bar", "only"]] as const)
    expect(() => readBoard(change(board, "refusals.young.only", only))).toThrow(why);
});

const counting = change(change(order, "keeps.asked", 0), "refusals.early.leaves", { asked: { add: 1 } });
const askedSoFar = (board: unknown, list: Action[]) => (play(board, list, true).state as PathState).kept.asked;
test("path: a no can count", () => {
  expect(askedSoFar(counting, early)).toBe(1);
  expect(askedSoFar(counting, [...early, early[2]!])).toBe(2);
});
test("path: a yes can count, from what was kept", () => {
  const board = change(change(post, "keeps.packed", 3), "actions.pack.to.0.set", { packed: { add: 2 } });
  expect(play(board, [{ do: "pack" }], true).state).toMatchObject({ kept: { packed: 5 } });
  expect(play(board, [{ do: "pack" }], true).answer.note).toBe("Now: Packed. Packed: 5");
});
test("path: a count can lead to another no", () => {
  const tired = { when: { asked: { over: 1 } }, short: "Asked too often", text: "{asked} times." };
  const board = change({ ...counting, refusals: { ...counting.refusals, tired } }, "actions.serve.asks", { first: ["raw", "tired", "early"] });
  expect(play(board, [...early, early[2]!, early[2]!], true).answer.problems.map((p) => p.text)).toEqual(["2 times."]);
});
test("path: two problems at once both count, and one that is not asked does not", () => {
  const again = { ...counting.refusals.early, short: "Still not ready" }, two = { ...counting, refusals: { ...counting.refusals, again } };
  expect(askedSoFar(change(two, "actions.serve.asks", { all: ["raw", "early", "again"] }), early)).toBe(2);
  expect(askedSoFar(change(two, "actions.serve.asks", { first: ["raw", "early", "again"] }), early)).toBe(1);
});
test.each([
  [{ cup: { add: 1 } }, "cup is not a number"],
  [{ asked: { add: 0 } }, "add is not a whole number of 1 or more"],
  [{ asked: { add: 1.5 } }, "add is not a whole number of 1 or more"],
  [{ asked: { ad: 1 } }, 'unknown field "ad"'],
])("path: mistakes in add: %j", (value, why) => {
  expect(() => readBoard(change(counting, "refusals.early.leaves", value))).toThrow(why);
  expect(() => readBoard(change(counting, "actions.brew.to.0.set", value))).toThrow(why);
});
test("path: a no cannot leave a day, and a value has one form", () => {
  expect(() => readBoard(change(counting, "refusals.early.leaves", { asked: { in_days: 1 } }))).toThrow('unknown field "in_days"');
  expect(() => readBoard(change(counting, "actions.brew.to.0.set", { asked: { add: 1, in_days: 1 } }))).toThrow("asked has more than one of add and in_days");
});

test("path: a step can ask for something that nobody keeps", () => {
  const leaf = { say: "Leaf", start: "green", choices: ["green", "black"] };
  const black = { when: { leaf: "black" }, short: "No {leaf} tea", text: "Only green." };
  const board = change({ ...order, inputs: { ...order.inputs, leaf }, refusals: { ...order.refusals, black } }, "actions.ask", { ...order.actions.ask, asks_for: ["ready", "leaf"], asks: { first: ["black"] } });
  expect(play(board, [{ do: "ask", leaf: "black" }], true).answer.problems[0]!.short).toBe("No black tea");
  const said = play(board, [{ do: "ask", leaf: "green" }], true);
  expect(said.answer.note).not.toContain("Leaf");
  expect(said.state).toMatchObject({ at: "asked", kept: { ready: 0, cup: "empty" } });
  expect((said.state as PathState).kept).not.toHaveProperty("leaf");
  expect(play(board, [{ do: "ask" }], true).answer.ok).toBe(true);
  expect(() => readBoard(change(board, "refusals.black.when", { leaf: "white" }))).toThrow('leaf is never "white"');
  expect(() => readBoard(change(board, "actions.brew.asks", { first: ["who", "closed", "order", "black"] }))).toThrow('No fact called "leaf"');
  expect(() => readBoard(change(board, "actions.ask.asks_for", ["ready", "leaf", "milk"]))).toThrow('No input called "milk"');
  expect(() => readBoard(change(board, "switches.leaf", { say: "Leaf", start: true }))).toThrow('Two facts are called "leaf"');
});

test("path: a kept number that is also asked for can be more than the choices", () => {
  const cups = change(change(change(order, "keeps.cups", 0), "inputs.cups", { say: "Cups", start: 1, choices: [1, 2] }), "actions.brew.asks_for", ["cups"]);
  expect(() => readBoard(change(cups, "refusals.order.when", { cups: 0 }))).not.toThrow();
});
