import { expect, test } from "vitest";
import { type Action, type PlacesBoard, readBoard } from "../src/blocks/board/data";
import { play, runExamples } from "../src/blocks/board/examples";
import { limitOn, places, type PlacesState, shown, where } from "../src/blocks/board/places";
import { change, keepers, shelves, tins } from "./tea";

const board = readBoard(shelves) as PlacesBoard;
const tin = (list: Action[], flag: boolean) => { const { answer, state } = play(board, list, flag); return { answer, state: state as PlacesState }; };
const move = (thing: string, to: string, day: number, more = {}): Action => ({ do: "move", thing, in: to, label: "Sealed", day, ...more });

test("a move counts from the chosen day", () => {
  const days = (day: number, flag: boolean) => [1, 7, 8, 14, 15, 30].map((d) => where(tin([move("B", "high", day)], flag).state, "B", d));
  expect(days(15, true)).toEqual(["low", "low", "low", "low", "high", "high"]);
  expect(days(8, false)).toEqual(["low", "low", "high", "high", "high", "high"]);
  expect(days(8, true)).toEqual(["low", "low", "low", "low", "low", "low"]);
});
test("a new label keeps the end date", () => {
  const { rows } = tin([move("B", "high", 15), { do: "type", thing: "B", label: "Open" }], false).state;
  expect(rows.filter((r) => r.thing === "B").map((r) => [r.in, r.label, r.from, r.to]).sort()).toEqual([["high", "Sealed", 15, 30], ["low", "Open", 10, 14], ["low", "Sealed", 1, 9]]);
});
test("never on two shelves on one day, for every pair of actions", () => {
  const all: Action[] = Object.keys(shelves.things).flatMap((thing) => [
    ...["low", "high"].flatMap((to) => [8, 10, 15, 30].flatMap((day) => ["Open", "Sealed"].flatMap((label) => [move(thing, to, day, { label }), { do: "add", thing, in: to, label, day } as Action]))),
    { do: "remove", thing }, { do: "type", thing, label: "Open" }, { do: "type", thing, label: "Sealed" }]);
  let looked = 0;
  for (const flag of [true, false]) for (const a of all) for (const b of all) {
    const { rows } = tin([a, b], flag).state;
    for (const thing of Object.keys(shelves.things)) for (const day of [1, 9, 10, 14, 15, 30]) {
      const there = rows.filter((r) => r.thing === thing && r.from <= day && day <= r.to).length;
      if (there > 1) throw new Error(`${thing} is ${there} times there on day ${day} after ${JSON.stringify([a, b])}`);
      looked++;
    }
    if (rows.some((r) => r.from > r.to)) throw new Error("A place ends before it starts");
  }
  expect(looked).toBeGreaterThan(100_000);
});
test("limits change from today, and keep what was before", () => {
  const { answer, state } = tin([{ do: "max", in: "low", n: 4 }], true);
  expect([limitOn(state, "low", 9), limitOn(state, "low", 10), answer.note]).toEqual([5, 4, "1 fewer"]);
  expect(tin([{ do: "max", in: "low", n: 5 }], true).answer).toMatchObject({ ok: true, nothing: true });
  expect(tin([{ do: "max", in: "low", n: 2 }], true).answer.problems[0]!.text).toBe("Low shelf is used by 3 people.");
});
test("something without a rule is not accepted", () => {
  for (const a of [{ do: "remove", thing: "Z" }, { do: "remove", thing: "E" }, { do: "paint", thing: "A" }] as Action[]) {
    const { answer, state } = tin([a], true);
    expect([answer.ok, answer.unknown, answer.problems[0]!.short, answer.problems[0]!.text]).toEqual([false, true, "Not in this sample", "Undo a step, or start again."]);
    expect(state).toEqual(places.start(board));
  }
});
test("what would be left counts, and words of the action are in the text", () => {
  expect(tin([move("A", "high", 15)], true).answer.problems[0]).toMatchObject({ short: "Low shelf needs an open tin", text: "Moving A leaves no open tin." });
  expect(tin([{ do: "type", thing: "B", label: "Open" }, move("A", "high", 15)], true).answer.ok).toBe(true);
});
test("add is for a tin that is nowhere, and a button passes what it can", () => {
  const add = { do: "add", thing: "E", in: "high", label: "Open", day: 20 };
  expect(where(tin([add], true).state, "E", 19) + where(tin([add], true).state, "E", 20)).toBe("high");
  expect(tin([{ ...add, dry: false }], true).answer).toMatchObject({ ok: false, button: "Add anyway" });
  expect(tin([{ ...add, dry: false, anyway: true }], true).answer.ok).toBe(true);
  expect(tin([{ ...add, thing: "A", dry: false }], true).answer).toMatchObject({ button: "", problems: [{ short: "Already on a shelf" }, { short: "Wet" }] });
});
test("shown: a change that was planned for a later day", () => {
  const late = readBoard({ ...shelves, shows: [{ when: { "changed later": true }, say: "Not as planned" }, { when: {}, say: "As planned" }] }) as PlacesBoard;
  const says = (list: Action[], day: number) => ["low", "high"].map((id) => shown(late, tin(list, true).state, id, day, true)!.say);
  expect(says([move("B", "high", 15)], 14)).toEqual(["As planned", "As planned"]);
  expect(says([move("B", "high", 15)], 15)).toEqual(["Not as planned", "Not as planned"]);
  expect(says([move("B", "high", 15)], 30)).toEqual(["Not as planned", "Not as planned"]);
  expect(says([move("B", "high", 10), { do: "type", thing: "C", label: "Open" }], 30)).toEqual(["As planned", "As planned"]);
  expect(() => readBoard({ ...shelves, counts: { ...shelves.counts, "changed later": { of: {} } } })).toThrow("this name is taken");
});
test("shown: the first line that holds", () => {
  const start = places.start(board), two = tin([{ do: "type", thing: "B", label: "Open" }], true).state;
  expect(shown(board, start, "low", 10, true)).toEqual({ say: "One open", number: 1 });
  expect(shown(board, two, "low", 9, true)!.say).toBe("One open");
  expect([shown(board, two, "low", 10, true)!.say, shown(board, { ...two, rows: [] }, "low", 10, true)]).toEqual(["2 open", { say: "None open", number: 0 }]);
  expect(shown(board, tin([{ do: "type", thing: "B", label: "Open" }, { do: "remove", thing: "C" }], true).state, "low", 10, true)!.say).toBe("2 open, one colour");
});
test("examples of places", () => {
  expect(runExamples(board)).toEqual([]);
  expect(runExamples(readBoard(change(shelves, "examples.0.then", { holds: [{ thing: "B", in: "low", day: 15 }] })))[0]).toBe('Example 1 (if-on): expected holds [{"thing":"B","in":"low","day":15}], got [{"thing":"B","in":"high","day":15}]');
});
test("wrong names on a places board", () => {
  const says = (path: string, value: unknown, why: string) => expect(() => readBoard(change(shelves, path, value))).toThrow(why);
  says("start.0.in", "lo", 'No container called "lo"');
  says("start.0.label", "Opn", 'No label called "Opn"');
  says("start.0.thing", "Q", 'No thing called "Q"');
  says("labels.Open.icon", "shp", 'No icon called "shp"');
  says("counts.open.of", { lable: "Open" }, 'No property called "lable"');
  says("counts.colours.distinct", "color", 'No property called "color"');
  says("group_by", "color", 'No property called "color"');
  says("shows.0.when", { opn: 0 }, 'No fact called "opn"');
  says("actions.type.does", "lable", 'Action "type" does "lable"');
  says("actions.type.counts", "month", 'Action "type" counts from "month"');
  says("actions.remove.words", {}, 'Refusal "last", asked by "remove": No fact called "doing"');
  says("called", { thing: "Tin" }, "The part called has no person");
  says("days", { today: 40, last: 30 }, "today is not between 1 and the last day");
  expect(() => tin([move("B", "hgh", 15)], true)).toThrow('No container called "hgh"');
});
test("after a yes, the day that the reader looks at shows what they asked for", () => {
  const board = readBoard(change(shelves, "actions.remove.asks", {})) as PlacesBoard, wrong: string[] = [];
  const days = [10, 15, 20, 30], act = Object.keys(board.things).flatMap((thing) => days.flatMap((day): Action[] => [
    ...["low", "high"].flatMap((to) => ["add", "move"].map((name) => ({ do: name, thing, in: to, label: "Sealed", day }))),
    { do: "remove", thing, day }, { do: "type", thing, label: "Open", day }, { do: "type", thing, label: "Sealed", day },
  ]));
  let yes = 0;
  for (const flag of [true, false]) for (const one of act) for (const two of act) {
    const { answer, state } = play(board, [one, two], flag), day = Number(two.day);
    if (!answer.ok) continue;
    yes++;
    const row = (state as PlacesState).rows.find((r) => r.thing === two.thing && r.from <= day && day <= r.to);
    const good = two.do === "remove" ? !row : two.do === "type" ? row?.label === two.label : row?.in === two.in;
    if (!good) wrong.push(JSON.stringify([flag, one, two]));
  }
  expect(yes).toBeGreaterThan(100);
  expect(wrong).toEqual([]);
});
test("a board without days and limits", () => {
  const board = readBoard(tins) as PlacesBoard, at = (list: Action[]) => play(board, list, true) as { answer: ReturnType<typeof play>["answer"]; state: PlacesState };
  expect(where(at([{ do: "put", thing: "C", in: "high" }]).state, "C", 1)).toBe("high");
  expect(at([{ do: "move", thing: "B", in: "high" }])).toMatchObject({ answer: { problems: [{ short: "Already on a shelf", text: "B is on Low shelf." }] }, state: places.start(board) });
  expect(at([{ do: "wrap", thing: "C", label: "Gift" }]).answer.problems[0]!.short).toBe("No shelf yet");
  expect(at([{ do: "wrap", thing: "B", label: "Gift" }]).state.rows).toEqual([{ thing: "B", in: "low", label: "Gift", from: 1, to: 1 }]);
  expect(at([{ do: "take", thing: "B" }]).state.rows).toEqual([]);
  expect(runExamples(board)).toEqual([]);
});
test("mistakes on a board without days and limits", () => {
  const says = (path: string, value: unknown, why: string) => expect(() => readBoard(change(tins, path, value))).toThrow(why);
  says("containers.low.people", 2, 'Container "low" has people and no limit');
  says("containers.low", { name: "Low", limit: 2, people: 1 }, "The part called has no person");
  says("actions.put", { does: "limit" }, 'Action "put" changes a limit, and no container has one');
  says("actions.put.counts", "day", 'Action "put" counts from a day, and there are no days');
  says("label_first", "no", "label_first is not true or false");
});

const kept = readBoard(keepers) as PlacesBoard;
const keep = (list: Action[], flag = true) => { const { answer, state } = play(kept, list, flag); return { answer, shorts: answer.problems.map((p) => p.short), state: state as PlacesState }; };
const put = (thing: string, to: string, day = 10): Action => ({ do: thing === "A" || thing === "B" ? "move" : "add", thing, in: to, label: "Tin", day });
const owner = (to: string, name: string): Action => ({ do: "keeper", in: to, owner: name });

test("a container gets another owner", () => {
  expect(keep([owner("low", "Ben")]).state.owners).toEqual({ low: "Ben", high: "Ben", cold: "" });
  expect(keep([owner("low", "Ann")]).answer).toMatchObject({ ok: true, nothing: true });
  expect(runExamples(kept)).toEqual([]);
});
test("with_planned: every shelf that shares a tin changes too, and no tin moves", () => {
  const later = [put("A", "high", 15), owner("low", "Cid")], off = keep(later, false), on = keep(later);
  expect([off.state.owners, off.answer.note]).toEqual([{ low: "Cid", high: "Cid", cold: "" }, "high too"]);
  expect([10, 14, 15, 30].map((day) => where(off.state, "A", day))).toEqual(["low", "low", "high", "high"]);
  expect([on.state.owners, on.answer.note, where(on.state, "A", 14)]).toEqual([{ low: "Cid", high: "Ben", cold: "" }, "", "low"]);
  expect(keep([put("A", "high", 15), owner("high", "Cid")], false).state.owners).toEqual({ low: "Cid", high: "Cid", cold: "" });
  // The low shelf had the tin until yesterday
  expect(keep([put("A", "high"), owner("high", "Cid")], false).state.owners).toEqual({ low: "Cid", high: "Cid", cold: "" });
  expect(keep([put("A", "high"), owner("low", "Cid")], false).state.owners).toEqual({ low: "Cid", high: "Ben", cold: "" });
  expect(keep([owner("low", "Cid")], false).state).toMatchObject({ owners: { low: "Cid", high: "Ben" }, rows: keep([]).state.rows });
});
test("a refusal can compare the tin with the shelf, and the shelf with the owner", () => {
  expect(keep([put("A", "cold")]).shorts).toEqual(["A stays dry"]);
  expect(keep([put("B", "cold")]).answer.ok).toBe(true);
  expect(keep([{ do: "take", thing: "B" }]).shorts).toEqual(["Ask Ben"]);
  expect(keep([owner("cold", "Ann")]).shorts).toEqual(["Not for the night"]);
  expect(keep([owner("cold", "Cid")]).answer.ok).toBe(true);
});
test("a container that holds something, today or later, can keep its owner", () => {
  expect(keep([owner("low", "")]).shorts).toEqual(["Still in use"]);
  expect(keep([put("A", "high", 15), owner("low", "")]).shorts).toEqual(["Still in use"]);
  expect(keep([put("A", "high"), owner("low", "")]).state.owners.low).toBe("");
});
test("the things fill the places of a container that names no people", () => {
  expect(keep([put("C", "low"), put("D", "low")]).shorts).toEqual(["Full"]);
  expect(keep([put("C", "cold", 20), put("D", "cold")]).shorts).toEqual(["Full"]);
});
test("people who are named fill the places, whatever things are there", () => {
  const full = readBoard(change(keepers, "containers.high.people", 3)) as PlacesBoard;
  expect(play(full, [put("C", "high")], true).answer.problems.map((p) => p.short)).toEqual(["Full"]);
});
test("the word for no owner is text", () => { expect(() => readBoard(change(keepers, "called.nobody", 3))).toThrow("nobody"); });
test("nobody owns it, or an owner that is not there", () => {
  expect(keep([{ do: "keeper", in: "low" }]).shorts).toEqual(["Not in this sample"]);
  expect(() => keep([owner("low", "Zoe")])).toThrow('No owner called "Zoe"');
});
test.each([
  ["owners", undefined, 'Container "low": No owner called "Ann"'], ["containers.low.owner", "Zoe", 'Container "low": No owner called "Zoe"'], ["actions.keeper.with_planned", "no", 'Action "keeper": with_planned is not true or false'],
  ["called.owner", undefined, "The part called has no owner"], ["refusals.dry.when", { "thing.sort": "dri" }, 'thing.sort is never "dri"'], ["refusals.night.when", { "in.srt": "cold" }, 'No fact called "in.srt"'],
  ["actions.move.with_planned", true, 'Action "move" has with_planned, and does not change an owner'], ["goals.0.reach", { owner: { low: "Zoe" } }, 'No owner called "Zoe"'], ["goals.0.reach", { owner: { lo: "Ann" } }, 'No container called "lo"'],
])("mistakes in owners: %s = %j", (path, value, why) => { expect(() => readBoard(change(keepers, path, value))).toThrow(why); });
test("an action for owners on a board without them", () => { expect(() => readBoard(change(tins, "actions.put", { does: "owner" }))).toThrow('Action "put" changes an owner, and there are none'); });
