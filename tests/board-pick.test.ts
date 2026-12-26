// @vitest-environment happy-dom
import { beforeEach, expect, test } from "vitest";
import { type Action, type PickBoard, readBoard } from "../src/blocks/board/data";
import { play, runExamples } from "../src/blocks/board/examples";
import { type PickState, winner } from "../src/blocks/board/pick";
import { drawBlock } from "../src/blocks/draw";
import { change, prices } from "./tea";

const board = readBoard(prices) as PickBoard;
const run = (list: Action[], on = board) => { const { answer, state } = play(on, list, true); return { answer, state: state as PickState }; };
const wins = (list: Action[], field = "price", on = board) => winner(on, run(list, on).state, field)?.rule ?? "";
const save = (more = {}): Action => ({ do: "save", who: "owner", about: "tea", replace: false, field: "price", value: 1, ...more });
const down = (rule: string): Action => ({ do: "take down", rule }), yes = (rule: string): Action => ({ do: "approve", rule });
const short = (list: Action[]) => run(list).answer.problems.map((p) => p.short).join();

test("the best rank wins, for each field on its own", () => {
  expect([wins([]), wins([], "gift")]).toEqual(["R4", "R2"]);
  expect(["R4", "R3", "R2", "R1"].map((_, i, all) => wins(all.slice(0, i + 1).map(down)))).toEqual(["R3", "R2", "R1", ""]);
  expect(run([down("R4")]).answer.note).toBe("Price: R3 wins");
  expect(run([down("R2")]).answer.note).toBe("Biscuits: no rule");
  // Nobody sees a difference.
  expect(run([down("R3")]).answer.note).toBe("");
});
test("a rule that does not set the field does not count", () => {
  const list = [down("R4"), down("R3"), save({ field: "gift", value: 2 })];
  expect([wins(list), wins(list, "gift")]).toEqual(["R2", "R5"]);
});
test("replace goes above, and only where a rank says so", () => {
  expect(wins([down("R2"), save({ about: "family", replace: true })])).toBe("R5");
  expect(wins([down("R2"), save({ about: "family" })])).toBe("R4");
  expect(wins([down("R1"), save({ about: "all", replace: true })])).toBe("R4");
});
test("a waiting rule never wins, and still blocks another one like it", () => {
  const list = [save({ who: "waiter", about: "family" })];
  expect(run(list).state.rules.R5).toEqual({ facts: { about: "family", where: "shop" }, sets: { price: 1 }, replace: false, state: "asked" });
  expect(wins([...list, down("R4"), down("R3")])).toBe("R2");
  expect(run([...list, save({ who: "waiter", about: "family", field: "gift" })]).answer.problems[0]).toMatchObject({ short: "There is one already", text: "R5 is about the same." });
  expect(short([...list, yes("R5"), down("R5"), save({ who: "waiter", about: "family" })])).toBe("");
  expect(run([...list, yes("R5")]).state.rules.R5!.state).toBe("live");
});
test("in a tie the newest wins, and the answer says so", () => {
  // The rank of a family does not ask where, so two rules stand on it.
  const { answer } = run([down("R4"), down("R3"), save({ who: "waiter", about: "family" }), yes("R5")]);
  expect(answer.note).toBe("Price: R5 wins, the newest on its rank");
});
test("a new rule gets its facts and its state from who makes it", () => {
  expect(run([down("R3"), save()]).state.rules.R5).toMatchObject({ facts: { about: "tea", where: "everywhere" }, state: "live" });
  expect(short([save()])).toBe("There is one already");
  expect(short([save({ who: "waiter", replace: true })])).toBe("Only the owner");
  expect(Object.keys(run([down("R3"), save(), down("R5"), save()]).state.rules)).toEqual(["R1", "R2", "R3", "R4", "R5", "R6"]);
});
test("a rule keeps its own facts, whatever the form says", () => {
  expect(short([{ do: "take down", rule: "R4", who: "owner", about: "all", replace: true }])).toBe("");
  expect(short([yes("R4")])).toBe("Nobody asked");
  expect(short([{ ...down("R4"), who: "waiter" }])).toBe("Ask the owner");
});
test("no rule for this case is not a yes", () => {
  const some = readBoard(change(prices, "actions.save.to", [{ when: { who: "owner" }, set: { where: "everywhere" }, state: "live" }, { when: { who: "waiter", about: "tea" }, set: { where: "shop" }, state: "asked" }])) as PickBoard;
  expect(run([save({ who: "waiter", about: "all" })], some).answer).toMatchObject({ ok: false, unknown: true });
  expect(run([{ do: "approve" }]).answer).toMatchObject({ ok: false, unknown: true });
  expect(run([down("R9")]).answer).toMatchObject({ ok: false, unknown: true });
  expect(() => run([save({ valeu: 1 })])).toThrow('No input called "valeu"');
  expect(() => run([save({ field: "color" })])).toThrow('No field called "color"');
});
test("examples of pick", () => {
  expect(runExamples(board)).toEqual([]);
  expect(runExamples(readBoard(change(prices, "examples.0.then", { wins: { price: "R1" } })))[0]).toBe('Example 1 (if-on): expected wins {"price":"R1"}, got {"price":"R3"}');
});
test.each([
  ["rules.R1.state", "lvie", 'Rule "R1": No state called "lvie"'], ["rules.R1.sets", { cost: 1 }, 'Rule "R1": No field called "cost"'], ["rules.R1.sets", {}, 'Rule "R1" sets nothing'], ["rules.R1.facts", { about: "all" }, 'Rule "R1" has no fact "where"'],
  ["rules.R1.facts.about", "some", 'Rule "R1" fits no rank'], ["ranks.0.when", { abuot: "tea" }, 'Rank 1: No fact called "abuot"'], ["ranks.0.when", { about: "tee" }, 'Rank 1: about is never "tee"'], ["ranks", [], "This board has no ranks"],
  ["same", ["were"], 'same: No fact called "were"'], ["fields.color", { say: "Color" }, 'Nothing sets the field "color"'], ["inputs.field.choices", ["price", "cost"], 'No field called "cost"'], ["inputs", { field: prices.inputs.field, replace: prices.inputs.replace, about: prices.inputs.about, who: prices.inputs.who }, "A new rule needs the inputs field and value"],
  ["states.live.wins", undefined, 'State "live": wins is not true or false'], ["actions.save.does", "make", 'Action "save" does "make"'], ["actions.save.to.0.state", "lvie", 'Action "save": No state called "lvie"'], ["actions.save.to.0.set", { were: "shop" }, 'Action "save": No fact called "were"'],
  ["actions.save.to.1.set", undefined, 'Action "save": A new rule gets no "where"'], ["actions.approve.to.0.set", { where: "shop" }, 'Action "approve" makes no rule, so it has no set'], ["refusals.calm.when", { state: "aksed" }, 'state is never "aksed"'], ["subject", { name: "Jasmine" }, "The part shows"],
  ["examples.0.then", { wins: { cost: "R1" } }, 'No field called "cost"'], ["examples.0.then", { rule: { R4: "of" } }, 'No state called "of"'],
])("a mistake in %s", (path, value, why) => { expect(() => readBoard(change(prices, path, value))).toThrow(why); });

let page = 0;
beforeEach(() => { document.body.replaceChildren(); page++; });
const draw = () => drawBlock("repo-board", document.body.appendChild(document.createElement("div")), JSON.stringify(prices), JSON.parse, `pick ${page}.md`);
const root = () => document.querySelector<HTMLElement>(".exr-board")!;
const nameOf = (el: Element) => el.getAttribute("aria-label") ?? el.textContent!.trim();
const names = () => [...root().querySelectorAll("button")].map(nameOf);
const tap = (name: string) => {
  const found = [...root().querySelectorAll("button")].find((b) => nameOf(b) === name);
  if (!found) throw new Error(`No button "${name}", only ${names().join("; ")}`);
  found.click();
};
const results = () => [...root().querySelectorAll("[data-result]")].map(nameOf);

test("the ladder: every rank, the rules on it, and who wins", () => {
  draw();
  expect(root().querySelectorAll("[data-rank]")).toHaveLength(6);
  expect(results()).toEqual(["Price: 2, from R4", "Biscuits: 1, from R2"]);
  expect(nameOf(root().querySelector('[data-rank="2"] [data-rule]')!)).toBe("R4, Price 2, wins");
  expect(nameOf(root().querySelector('[data-rank="3"] [data-rule]')!)).toBe("R3, Price 3");
  expect(names()).not.toContain("take down");
  tap("R4, Price 2, wins"); tap("take down");
  expect(results()[0]).toBe("Price: 3, from R3");
  expect(nameOf(root().querySelector('[data-rank="2"] [data-rule]')!)).toBe("R4, Price 2, Off");
  tap("Undo");
  expect(results()[0]).toBe("Price: 2, from R4");
});
test("the ladder: nobody sets a field", () => {
  draw();
  tap("R2, Biscuits 1, wins"); tap("take down");
  expect(results()[1]).toBe("Biscuits: No rule");
});
test("the ladder: a new rule from the form is held, so its next step is one tap away", () => {
  draw();
  tap("You are, waiter"); tap("For, family"); tap("Sets, gift"); tap("save");
  expect(names()).toContain("R5, Biscuits 1, Waits for a yes");
  tap("You are, owner"); tap("approve");
  expect(results()[1]).toBe("Biscuits: 1, from R5");
});
test("a rule that is gone under the other side of the flag gives no answer, and the board stays", () => {
  const two = readBoard({ ...change(prices, "actions.save.asks", { "if-on": { first: ["strong", "clash"] }, "if-off": { first: ["boss", "clash"] } }), flag: "NEW_KITCHEN" }) as PickBoard;
  const list = [save({ who: "waiter", about: "family", field: "gift" }), { do: "approve", rule: "R5" }];
  expect(play(two, list, true).answer.ok).toBe(true);
  expect(play(two, list, false).answer).toMatchObject({ ok: false, unknown: true });
});
test("the ladder: the same note twice shows the same form", () => {
  draw(); draw();
  tap("You are, waiter");
  const pressed = [...document.querySelectorAll('[aria-label="You are, waiter"]')].map((b) => b.getAttribute("aria-pressed"));
  expect(pressed).toEqual(["true", "true"]);
});
test("the ladder: a name with a quote in it can be tapped", () => {
  const { R4, ...others } = prices.rules, odd = { ...prices, rules: { ...others, 'R"4': R4 }, examples: [{ do: [{ do: "take down", rule: 'R"4' }], then: { ok: true } }] };
  drawBlock("repo-board", document.body.appendChild(document.createElement("div")), JSON.stringify(odd), JSON.parse, `pick ${page}.md`);
  const rule = root().querySelector<HTMLButtonElement>('[data-rank="2"] [data-rule]')!;
  rule.focus(); rule.click();
  expect(root().querySelector('[data-rank="2"] [data-rule]')).toBe(document.activeElement);
  tap("take down");
  expect(results()[0]).toBe("Price: 3, from R3");
});
