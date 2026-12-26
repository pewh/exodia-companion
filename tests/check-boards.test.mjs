import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, expect, test } from "vitest";
import { stringify } from "yaml";
import { moved, order } from "./tea.ts";

let folder;
beforeEach(async () => { folder = await mkdtemp(join(tmpdir(), "boards-")); });
afterEach(() => rm(folder, { recursive: true }));

const script = fileURLToPath(new URL("../check-boards.mjs", import.meta.url));
const run = (...args) => new Promise((done) => execFile(process.execPath, [script, ...args], (error, out, err) => done([error?.code ?? 0, out + err])));
const put = (name, data) => writeFile(join(folder, name), typeof data === "string" ? data : stringify(data));

const goals = [{ say: "Ask", reach: { at: "asked" } }, { say: "Serve", reach: { at: "served" } }];
test("boards that are right end with 0", async () => {
  await put("1 Tea.yaml", { board: { ...order, goals } });
  await put("2 Pots.yaml", { board: { ...order, goals }, change: { ...moved, say: "One line above it.", src: "a:1" } });
  expect(await run(folder)).toEqual([0, "2 boards are right\n"]);
});

test("each problem has the name of its file", async () => {
  await put("1 Tea.yaml", { board: { ...order, goals, examples: [{ do: [{ do: "ask", by: "guest", ready: 1 }], then: { at: "served" } }] } });
  await put("2 Pots.yaml", { board: { ...order, kind: "maze" } });
  await put("3 Cups.yaml", { board: { ...order, goals }, change: { ...moved, cases: [] } });
  await put("4 Broken.yaml", "board: [");
  const [code, out] = await run(folder), lines = out.trim().split("\n");
  expect(code).toBe(1);
  expect(lines.slice(0, 2)).toEqual(["1 Tea.yaml: Example 1 (if-on): expected at served, got asked", "1 Tea.yaml: Example 1 (if-off): expected at served, got asked"]);
  expect(lines[2]).toMatch(/^2 Pots\.yaml: .*maze/);
  expect(lines[3]).toBe("3 Cups.yaml: This block has no cases");
  expect(lines[4]).toMatch(/^4 Broken\.yaml: /);
  expect(lines).toHaveLength(5);
});

test("a board has 2 to 4 goals", async () => {
  await put("1 Tea.yaml", { board: { ...order, goals: goals.slice(1) } });
  expect(await run(folder)).toEqual([1, "1 Tea.yaml: 1 goals, and 2 to 4 are needed\n"]);
});

test("a folder without boards is a mistake", async () => {
  expect(await run(folder)).toEqual([1, `There are no boards in ${folder}\n`]);
  expect((await run())[0]).toBe(1);
});
