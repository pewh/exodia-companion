import { expect, test } from "vitest";
import { ask, type Asks, checkWhen, fill, holds } from "../src/blocks/board/rules";

const facts = { tea: "green", cups: 3, seats: 3, table: "A" };

test("all tests must hold", () => {
  expect(holds({}, facts)).toBe(true);
  expect(holds({ tea: "green", cups: { over: 2 } }, facts)).toBe(true);
  expect(holds({ tea: ["black", "green"], cups: { over: 3 } }, facts)).toBe(false);
  expect(holds({ cups: { same: "seats", not: 4 } }, facts)).toBe(true);
  expect(holds({ cups: { differs: "seats" } }, facts)).toBe(false);
  expect(holds({ cups: { below: "seats" } }, facts)).toBe(false);
  expect(holds({ cups: { under: 4 } }, facts)).toBe(true);
});

test("a wrong name is an error", () => {
  expect(() => holds({ te: "green" }, facts)).toThrow('No fact called "te"');
  expect(() => holds({ toString: "x" }, facts)).toThrow('No fact called "toString"');
  expect(() => holds({ cups: { more: 1 } as never }, facts)).toThrow('No test called "more"');
  expect(() => holds({ cups: { same: "seets" } }, facts)).toThrow('No fact called "seets"');
  expect(() => fill("Table {tabel}", facts)).toThrow('No fact called "tabel"');
});

test("a value that a test cannot use is an error", () => {
  expect(() => checkWhen({ cups: { over: { "if-on": 2 } as never } }, facts)).toThrow("over needs a number");
  expect(() => checkWhen({ cups: { under: "five" as never } }, facts)).toThrow("under needs a number");
  expect(() => checkWhen({ tea: { not: ["green"] as never } }, facts)).toThrow("not needs one value");
  expect(() => checkWhen({ cups: { over: 2, not: 5 } }, facts)).not.toThrow();
});

test("a text gets the facts, also twice", () => expect(fill("{cups} cups of {tea}, {cups}", facts)).toBe("3 cups of green, 3"));

const refusals = {
  cold: { when: { cups: 3 }, short: "Too cold", text: "{tea} tea is cold." },
  full: { when: { "if-on": { seats: 3 }, "if-off": { seats: 9 } }, short: "Full", text: "No seat.", quote: { "if-on": "FULL" }, skip: true },
};
const shorts = (asks: Asks, flag = true, passed = false) => ask(refusals, asks, facts, flag, passed).map((p) => p.short);

test("first, all, stop, flag and passed", () => {
  expect(shorts({ first: ["cold", "full"] })).toEqual(["Too cold"]);
  expect(shorts({ all: ["full", "cold"] })).toEqual(["Full", "Too cold"]);
  expect(shorts({ all: [{ ask: "cold", stop: true }, "full"] })).toEqual(["Too cold"]);
  expect(shorts({ all: ["cold", "full"] }, false)).toEqual(["Too cold"]);
  expect(shorts({ all: ["cold", "full"] }, true, true)).toEqual(["Too cold"]);
  expect(ask(refusals, { all: ["cold"] }, facts, true, false)[0]!.text).toBe("green tea is cold.");
  expect(() => shorts({ all: ["warm"] })).toThrow('No refusal called "warm"');
});

test("a side that is not written means nothing for that side", () => {
  expect(ask(refusals, { "if-on": { all: ["cold"] } }, facts, false, false)).toEqual([]);
  expect(ask({ ice: { when: { "if-on": {} }, short: "Ice", text: "Ice." } }, { all: ["ice"] }, facts, false, false)).toEqual([]);
  expect(ask(refusals, { all: ["full"] }, facts, true, false)[0]!.quote).toBe("FULL");
  expect(ask(refusals, undefined, facts, true, false)).toEqual([]);
});
