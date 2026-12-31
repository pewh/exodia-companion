// @vitest-environment happy-dom
import { parseYaml } from "obsidian";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { drawCards } from "../src/blocks/cards";
import { readCards, readMap, readSteps } from "../src/blocks/data";
import { drawBlock, drawPage } from "../src/blocks/draw";
import { drawMap } from "../src/blocks/map";
import { drawSteps } from "../src/blocks/steps";
import ExodiaCompanion from "../src/main";
import { emptyApp } from "./helpers";

const tea = { title: "Order tea", steps: [
  { name: "Counter", text: "Takes the order.", file: "src/counter.ts" },
  { name: "Kitchen", text: "Makes the tea." }, { name: "Table", text: "Gets the tea." }] };
const box = () => document.body.appendChild(document.createElement("div"));
const panel = (el: HTMLElement) => el.querySelector(".exr-panel")!.textContent;
const press = (el: HTMLElement, name: string) => [...el.querySelectorAll("button")].find((b) => b.textContent === name)!;
const key = (el: HTMLElement, k: string) =>
  el.querySelector("[role=tablist]")!.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));
const open = (el: HTMLElement) => el.querySelector("[aria-selected=true]")!.textContent;

beforeEach(() => document.body.replaceChildren());

describe("steps", () => {
  test("shows one step at a time, and Back and Next move through them", () => {
    const el = box();
    drawSteps(el, tea);
    expect(panel(el)).toContain("Takes the order.");
    expect(panel(el)).not.toContain("Makes the tea.");
    expect(press(el, "Back").disabled).toBe(true);
    press(el, "Next").click();
    press(el, "Next").click();
    expect(panel(el)).toContain("Gets the tea.");
    expect(press(el, "Next").disabled).toBe(true);
    press(el, "Back").click();
    expect(panel(el)).toContain("Makes the tea.");
  });

  test("a tapped step opens", () => {
    const el = box();
    drawSteps(el, tea);
    el.querySelectorAll<HTMLElement>("[role=tab]")[2]!.click();
    expect(open(el)).toContain("Table");
    expect(panel(el)).toContain("Gets the tea.");
  });

  test("arrow keys, Home and End move, and focus follows the open step", () => {
    const el = box();
    drawSteps(el, tea);
    key(el, "ArrowRight");
    expect(open(el)).toContain("Kitchen");
    expect(document.activeElement!.textContent).toContain("Kitchen");
    key(el, "End");
    expect(open(el)).toContain("Table");
    key(el, "ArrowRight");
    expect(open(el)).toContain("Table");
    key(el, "Home");
    expect(open(el)).toContain("Counter");
  });

  test("only the open step is in the tab order", () => {
    const el = box();
    drawSteps(el, tea);
    press(el, "Next").click();
    expect([...el.querySelectorAll<HTMLElement>("[role=tab]")].map((t) => t.tabIndex)).toEqual([-1, 0, -1]);
  });

  test("two blocks in one note do not share ids", () => {
    const a = box(), b = box();
    drawSteps(a, tea);
    drawSteps(b, tea);
    const ids = [...document.querySelectorAll("[id]")].map((e) => e.id);
    expect(ids.length).toBeGreaterThan(0);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test("copies the file path, and says so when it cannot", async () => {
    const el = box(), writeText = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error("no"));
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    drawSteps(el, tea);
    expect(panel(el)).toContain("src/counter.ts");
    press(el, "Copy path").click();
    await vi.waitFor(() => expect(press(el, "Copied")).toBeTruthy());
    expect(writeText).toHaveBeenCalledWith("src/counter.ts");
    press(el, "Copied").click();
    await vi.waitFor(() => expect(press(el, "Could not copy")).toBeTruthy());
    press(el, "Next").click();
    expect(press(el, "Copy path")).toBeUndefined();
    vi.unstubAllGlobals();
  });

  test("text is never read as HTML", () => {
    const el = box();
    drawSteps(el, { title: "<b>x</b>", steps: [{ name: "<i>a</i>", text: "<img src=x onerror=alert(1)>" }] });
    expect(el.querySelector("img, b, i")).toBeNull();
    expect(panel(el)).toContain("<img");
  });
});

describe("reading the data", () => {
  test("numbers become text", () => {
    expect(readSteps({ title: 2026, steps: [{ name: 1, text: 2 }] })).toEqual({ title: "2026", steps: [{ name: "1", text: "2" }] });
  });
  test.each([[null, "no steps"], ["text", "no steps"], [{ steps: {} }, "no steps"], [{ steps: [] }, "no steps"],
    [{ steps: [{ text: "a" }] }, "Step 1 has no name"], [{ steps: [{ name: "a", text: "b" }, null] }, "Step 2 has no name"],
    [{ steps: [{ name: "a", text: " " }] }, "Step 1 has no text"]])("%j: %s", (data, why) => {
    expect(() => readSteps(data)).toThrow(why);
  });
});

describe("a block in a note", () => {
  test("draws good data", () => {
    const el = box();
    drawBlock("repo-steps", el, "title: Order tea\nsteps:\n  - name: Counter\n    text: Takes the order.", parseYaml);
    expect(panel(el)).toContain("Takes the order.");
    expect(el.querySelector("pre")).toBeNull();
  });
  test.each([["not: [closed", /could not be read/i], ["title: x", /no steps/i],
    ["title: x\nsteps:\n  - name: a", /step 1 has no text/i], ["", /no steps/i]])(
    "a broken block says why and keeps its text: %j", (source, why) => {
      const el = box();
      drawBlock("repo-steps", el, source, parseYaml);
      expect(el.textContent).toMatch(why);
      expect(el.querySelector("pre")!.textContent).toBe(source);
    });
  test("the plugin registers it", async () => {
    const plugin = new (ExodiaCompanion as any)(), blocks = new Map<string, (s: string, el: HTMLElement, ctx: object) => void>();
    plugin.registerBasesView = () => true;
    plugin.addCommand = () => {};
    plugin.app = emptyApp();
    plugin.registerMarkdownCodeBlockProcessor = (name: string, draw: any) => blocks.set(name, draw);
    await plugin.onload();
    const el = box();
    expect([...blocks.keys()]).toEqual(["repo-steps", "repo-map", "repo-cards", "repo-board", "repo-change", "repo-update"]);
    blocks.get("repo-steps")!("title: t\nsteps:\n  - {name: a, text: b}", el, { sourcePath: "a.md", addChild() {} });
    expect(panel(el)).toContain("b");
  });
});

const shop = { title: "The shop", layers: [
  { name: "Guests see", parts: [{ id: "counter", name: "Counter", text: "Takes orders.", uses: ["kitchen"] }] },
  { name: "Behind the wall", parts: [
    { id: "kitchen", name: "Kitchen", text: "Makes the tea.", folder: "src/kitchen", uses: ["stove"] },
    { id: "stove", name: "Stove", text: "Heats water." }] }] };
const part = (el: HTMLElement, name: string) =>
  [...el.querySelectorAll<HTMLButtonElement>(".exr-part")].find((b) => b.textContent === name)!;
const state = (el: HTMLElement) => [...el.querySelectorAll(".exr-part")].map((b) => b.className.replace("exr-part", "").trim());

describe("map", () => {
  test("a tapped part shows its text, folder and what it uses", () => {
    const el = box();
    drawMap(el, shop);
    expect(panel(el)).toContain("Tap a part");
    part(el, "Kitchen").click();
    expect(panel(el)).toContain("Makes the tea.");
    expect(panel(el)).toContain("src/kitchen");
    expect(panel(el)).toContain("Uses");
    expect(part(el, "Kitchen").getAttribute("aria-pressed")).toBe("true");
    expect(state(el)).toEqual(["is-near", "is-open", "is-near"]);
  });

  test("links in the panel open the other part, which knows who uses it", () => {
    const el = box();
    drawMap(el, shop);
    part(el, "Kitchen").click();
    [...el.querySelectorAll<HTMLButtonElement>(".exr-panel .exr-link")].find((b) => b.textContent === "Stove")!.click();
    expect(panel(el)).toContain("Heats water.");
    expect(panel(el)).toMatch(/Used by\s*Kitchen/);
    expect(part(el, "Stove").getAttribute("aria-pressed")).toBe("true");
    expect(part(el, "Kitchen").getAttribute("aria-pressed")).toBe("false");
    expect(document.activeElement).toBe(part(el, "Stove"));
  });

  test("a second tap closes the part", () => {
    const el = box();
    drawMap(el, shop);
    part(el, "Stove").click();
    part(el, "Stove").click();
    expect(panel(el)).toContain("Tap a part");
    expect(state(el)).toEqual(["", "", ""]);
  });

  const one = (parts: unknown[]) => ({ title: "x", layers: [{ name: "a", parts }] });
  test.each([[{}, "This block has no layers"], [{ layers: [{ parts: [] }] }, "Layer 1 has no name"],
    [{ layers: [{ name: "a", parts: [] }] }, 'Layer "a" has no parts'],
    [one([{ name: "K", text: "t" }]), 'Part 1 of "a" has no id'],
    [one([{ id: "k", name: "K" }]), 'Part "k" has no text'],
    [one([{ id: "k", name: "K", text: "t", uses: ["oven"] }]), 'Part "k" uses "oven", which is not on the map'],
    [one([{ id: "k", name: "K", text: "t" }, { id: "k", name: "L", text: "t" }]), 'Two parts are called "k"']])(
    "%j: %s", (data, why) => { expect(() => readMap(data)).toThrow(why); });
});

const words = { title: "Words", cards: [
  { word: "Steep", meaning: "Leave tea in hot water.", more: "Three minutes for black tea." },
  { word: "Pot", meaning: "Holds the tea." }, { word: "Host", meaning: "Greets guests." }] };
const shownWords = (el: HTMLElement) => [...el.querySelectorAll<HTMLElement>(".exr-card")].filter((c) => !c.hidden)
  .map((c) => c.querySelector(".exr-word")!.textContent);
const type = (el: HTMLElement, text: string) => {
  const input = el.querySelector("input")!;
  input.value = text;
  input.dispatchEvent(new Event("input"));
};

describe("cards", () => {
  test("typing filters words and meanings, in any case", () => {
    const el = box();
    drawCards(el, words);
    expect(shownWords(el)).toEqual(["Steep", "Pot", "Host"]);
    type(el, " ST ");
    expect(shownWords(el)).toEqual(["Steep", "Host"]);
    type(el, "hot water");
    expect(shownWords(el)).toEqual(["Steep"]);
    type(el, "zzz");
    expect(shownWords(el)).toEqual([]);
    expect(el.textContent).toContain("No word matches");
    type(el, "");
    expect(shownWords(el)).toHaveLength(3);
    expect(el.querySelector<HTMLElement>(".exr-none")!.hidden).toBe(true);
  });

  test("only a card with more to say can be opened", () => {
    const el = box();
    drawCards(el, words);
    const buttons = [...el.querySelectorAll("button")];
    expect(buttons).toHaveLength(1);
    const more = document.getElementById(buttons[0]!.getAttribute("aria-controls")!)!;
    expect([buttons[0]!.getAttribute("aria-expanded"), more.hidden]).toEqual(["false", true]);
    buttons[0]!.click();
    expect([buttons[0]!.getAttribute("aria-expanded"), more.hidden]).toEqual(["true", false]);
    expect(more.textContent).toBe("Three minutes for black tea.");
  });

  test.each([[{}, "This block has no cards"], [{ cards: [{ meaning: "x" }] }, "Card 1 has no word"],
    [{ cards: [{ word: "Pot" }] }, 'Card "Pot" has no meaning']])("%j: %s", (data, why) => {
    expect(() => readCards(data)).toThrow(why);
  });
});

test("an exported page draws every block, also after a broken one", () => {
  const holder = (kind: string, json: string) => `<div data-block="${kind}"><script type="application/json">${json}</script></div>`;
  document.body.innerHTML = holder("repo-steps", "{}") + holder("repo-map", JSON.stringify(shop))
    + holder("repo-cards", JSON.stringify(words)) + holder("repo-nothing", "{}");
  drawPage(document);
  const [steps, map, cards, unknown] = [...document.querySelectorAll<HTMLElement>("[data-block]")];
  expect(steps!.textContent).toContain("no steps");
  expect(part(map!, "Kitchen")).toBeTruthy();
  expect(shownWords(cards!)).toHaveLength(3);
  expect(unknown!.textContent).toContain("Unknown block");
});
