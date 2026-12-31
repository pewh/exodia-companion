// @vitest-environment happy-dom
import { beforeEach, describe, expect, test, vi } from "vitest";
import { drawUpdate, type Outcome, readRepo, Updates } from "../src/update";
import { outcome, runProgram } from "../src/program";
import ExodiaCompanion from "../src/main";
import { emptyApp } from "./helpers";

const box = () => document.body.appendChild(document.createElement("div"));
const button = (el: HTMLElement) => el.querySelector("button")!;
const settle = () => new Promise((r) => setTimeout(r));
function slow() {
  let finish!: (o: Outcome) => void;
  const run = vi.fn((_: string) => new Promise<Outcome>((r) => { finish = r; }));
  return { run, updates: new Updates(run), finish: (o: Outcome) => { finish(o); return settle(); } };
}
beforeEach(() => document.body.replaceChildren());

describe("the update button", () => {
  test("starts one update, says that it runs, and shows what came out", async () => {
    const { run, updates, finish } = slow(), el = box();
    drawUpdate(el, "tea-shop", updates);
    expect(button(el).textContent).toBe("Update these notes");
    button(el).click(); button(el).click();
    expect(run.mock.calls).toEqual([["tea-shop"]]);
    expect(button(el).textContent).toBe("Updating…");
    expect(el.querySelector("[role=status]")!.textContent).toContain("a few minutes");
    await finish({ ok: true, lines: ["Rewritten: <b>order</b>"] });
    expect(button(el).textContent).toBe("Update these notes");
    expect(el.textContent).toContain("Rewritten: <b>order</b>");
    expect(el.querySelector("b")).toBeNull();
  });

  test("a note that is drawn again still shows the running update and its result", async () => {
    const { run, updates, finish } = slow(), first = box();
    const off = drawUpdate(first, "tea-shop", updates);
    button(first).click();
    off();
    const second = box();
    drawUpdate(second, "tea-shop", updates);
    expect(button(second).textContent).toBe("Updating…");
    button(second).click();
    expect(run).toHaveBeenCalledTimes(1);
    await finish({ ok: false, lines: ["It did not work"] });
    expect(second.textContent).toContain("It did not work");
    expect(first.textContent).not.toContain("It did not work");
    const other = box();
    drawUpdate(other, "green", updates);
    expect(other.textContent).not.toContain("It did not work");
  });

  test("a run that throws is an answer too", async () => {
    const updates = new Updates(async () => { throw new Error("No such program"); }), el = box();
    drawUpdate(el, "tea-shop", updates);
    button(el).click(); await settle();
    expect(el.textContent).toContain("No such program");
    expect(button(el).textContent).toBe("Update these notes");
  });

  test("says why it cannot run here, without a button", () => {
    const el = box();
    drawUpdate(el, "tea-shop", new Updates(async () => ({ ok: true, lines: [] }), () => "Open this note on your computer to update it."));
    expect(el.querySelector("button")).toBeNull();
    expect(el.textContent).toContain("on your computer");
  });

  test.each([["--state=/x"], ["../x"], ["a b"], [""], [undefined], [{ a: 1 }]])("refuses the name %j", (repo) => {
    expect(() => readRepo({ repo })).toThrow();
  });
  test("takes a plain name", () => expect(readRepo({ repo: "tea-shop" })).toBe("tea-shop"));
});

describe("the program", () => {
  test("gets the name as one argument, and no shell", async () => {
    const execFile = vi.fn((_p: string, _a: string[], _o: object, done: any) => done(null, "New: what\n\nNotes written: 2\n", ""));
    expect(await runProgram(execFile as any, "/bin/docs", "tea-shop")).toEqual({ ok: true, lines: ["New: what", "Notes written: 2"] });
    expect(execFile.mock.calls[0]!.slice(0, 2)).toEqual(["/bin/docs", ["update", "tea-shop", "--fetch"]]);
    expect(execFile.mock.calls[0]![2]).not.toHaveProperty("shell");
  });
  test("explains what went wrong", () => {
    expect(outcome({ code: 1 }, "", "Another update is running\n")).toEqual({ ok: false, lines: ["Another update is running"] });
    expect(outcome({ code: "ENOENT" }, "", "").lines[0]).toContain("was not found");
    expect(outcome({ killed: true }, "New: what\n", "").lines).toEqual(["New: what", "It took too long and was stopped."]);
    expect(outcome({ code: 1 }, "", "").lines).toEqual(["It stopped without a reason."]);
  });
});

test("the plugin draws the button, and a bad block shows its text", async () => {
  const plugin = new (ExodiaCompanion as any)(), blocks = new Map<string, (s: string, el: HTMLElement, ctx: object) => void>();
  Object.assign(plugin, { app: emptyApp(), registerBasesView: () => true, addCommand: () => {}, addSettingTab: () => {}, loadData: async () => ({ updater: "/bin/docs" }),
    registerMarkdownCodeBlockProcessor: (k: string, f: any) => blocks.set(k, f) });
  await plugin.onload();
  const good = box(), bad = box(), children: object[] = [];
  blocks.get("repo-update")!("repo: tea-shop", good, { addChild: (c: object) => children.push(c) });
  blocks.get("repo-update")!("repo: --help", bad, { addChild: () => {} });
  expect(button(good).textContent).toBe("Update these notes");
  expect(children).toHaveLength(1);
  expect(bad.querySelector("button")).toBeNull();
  expect(bad.textContent).toContain("repo: --help");
});
