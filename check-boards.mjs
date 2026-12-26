// Checks a folder of boards with the code that draws them: node check-boards.mjs <folder>. Each file is YAML, with `board` and sometimes `change`.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { parse } from "yaml";

const [folder] = process.argv.slice(2);
const files = folder && existsSync(folder) ? readdirSync(folder).filter((name) => name.endsWith(".yaml")).sort() : [];
if (!files.length) {
  console.error(folder ? `There are no boards in ${folder}` : "Name a folder with boards");
  process.exit(1);
}

const { outputFiles: [engine] } = await build({ bundle: true, format: "esm", write: false, logLevel: "warning", stdin: { resolveDir: dirname(fileURLToPath(import.meta.url)),
  contents: 'export { readBoard } from "./src/blocks/board/data"; export { runExamples } from "./src/blocks/board/examples"; export { readChange } from "./src/blocks/change";' } });
const { readBoard, readChange, runExamples } = await import(`data:text/javascript;base64,${Buffer.from(engine.text).toString("base64")}`);

/** What is wrong with one file. */
function look(name) {
  const said = [], attempt = (what) => { try { what(); } catch (e) { said.push(e.message.split("\n")[0]); } };
  attempt(() => {
    const { board: data, change } = parse(readFileSync(join(folder, name), "utf8")) ?? {};
    attempt(() => {
      const board = readBoard(data), goals = board.goals?.length ?? 0;
      if (goals < 2 || goals > 4) said.push(`${goals} goals, and 2 to 4 are needed`);
      said.push(...runExamples(board));
    });
    if (change) attempt(() => {
      const { say, src, ...block } = change; // these two are for the note around the block
      readChange(block);
    });
  });
  return said;
}

const problems = files.flatMap((name) => look(name).map((why) => `${name}: ${why}`));
console.log(problems.join("\n") || `${files.length} boards are right`);
process.exitCode = problems.length ? 1 : 0;
