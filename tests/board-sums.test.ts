import { expect, test } from "vitest";
import { type Action, readBoard } from "../src/blocks/board/data";
import { misses, play, runExamples } from "../src/blocks/board/examples";
import { spell } from "../src/blocks/board/rules";
import { workOut } from "../src/blocks/board/sums";
import type { SumsBoard } from "../src/blocks/board/data";
import { badges, big, change, outage, payday } from "./tea";

const read = (board: unknown) => readBoard(board) as SumsBoard;
const at = (board: unknown, set: Action) => play(read(board), [set], true);
const start = { cups: 120, days: 2, card: true, "shop open": true };

test("the examples of the tea boards hold", () => expect([payday, big, badges, outage].flatMap((b) => runExamples(read(b)))).toEqual([]));
test("steps in order", () => expect(workOut(read(payday), start)).toMatchObject({ average: 60, rate: 5, fee: 6, left: 110 }));
test("exactly on the edge counts", () => expect(workOut(read(payday), { ...start, cups: 80 }).rate).toBe(5));
test("no noise in a percent", () => expect(workOut(read(big), { cups: 1_100_000 }).fee).toBe(77_000));
test("no noise in a percent with a decimal", () => expect(workOut(read(change(big, "steps.0.percent", ["cups", 1.1])), { cups: 3000 }).fee).toBe(33));
test("exactly the minimum passes", () => expect(at(payday, { cups: 19, days: 1 }).answer.ok).toBe(true));
test("one less does not", () => expect(at(payday, { cups: 18, days: 1 }).answer.problems.map((p) => p.short)).toEqual(["Too little"]));
test("a refusal before the sum hides it", () => expect(misses(read(payday), at(payday, { "shop open": false }), { gives: { left: 110 } }, true)).toHaveLength(1));
test("a refusal after the sum does not", () => expect(misses(read(payday), at(payday, { cups: 18, days: 1 }), { gives: { left: 14 } }, true)).toEqual([]));
test.each([[9, 9, "none yet", 1, 0], [10, 2, "Green", 40, 3], [120, 4, "Green", 0, 1], [50, 5, "Black", 50, 5], [100, 10, "Gold", 0, 0]])(
  "%i cups and %i guests: %s", (cups, guests, badge, c, g) => expect(workOut(read(badges), { cups, guests })).toMatchObject({ badge, "missing cups": c, "missing guests": g }));
test("adds up, or only the highest", () => expect(workOut(read(badges), { cups: 50, guests: 5 })).toMatchObject({ "points in all": 3, best: 2 }));
test("nothing reached adds up to nothing", () => expect(workOut(read(badges), { cups: 0, guests: 0 })).toMatchObject({ "points in all": 0, best: 0 }));
test("commas", () => expect([spell(9999), spell(10000), spell(1159000), spell("a"), spell(-20000), spell(true)]).toEqual(["9999", "10,000", "1,159,000", "a", "-20,000", "true"]));
test("a step can give words", () => expect(workOut(read(outage), { oven: false, water: true })).toMatchObject({ cake: "Stops", tea: "Cold only" }));
