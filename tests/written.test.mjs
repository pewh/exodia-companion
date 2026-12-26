import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { parse } from "yaml";
import { readBoard } from "../src/blocks/board/data";
import { runExamples } from "../src/blocks/board/examples";
import { readChange } from "../src/blocks/change";

const blocks = (file, name) => [...readFileSync(file, "utf8").matchAll(new RegExp("```" + name + "\\n([\\s\\S]*?)```", "g"))].map(([, body]) => parse(body));

test.each([["README.md", ["checks", "sums"], 0], ["fixtures/vault/30-Repos/tea-shop.md", ["path", "checks", "places", "days", "cover", "pick", "places", "map"], 1]])("the boards in %s work", (file, kinds, changes) => {
  const boards = blocks(file, "repo-board");
  expect(boards.map((b) => b.kind)).toEqual(kinds);
  for (const data of boards) expect(runExamples(readBoard(data))).toEqual([]);
  expect(blocks(file, "repo-change").map((c) => readChange(c).title)).toHaveLength(changes);
});
