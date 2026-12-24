import { readdir, readFile } from "node:fs/promises";
import esbuild from "esbuild";

const common = { bundle: true, target: "es2021", logLevel: "warning" };
await esbuild.build({ ...common, format: "cjs", entryPoints: ["src/main.ts"], outfile: "main.js", external: ["obsidian"] });

// `npm run build -- --harness` also builds the browser test page.
if (process.argv.includes("--harness")) {
  const root = "fixtures/vault", vault = {};
  for (const e of await readdir(root, { recursive: true, withFileTypes: true })) {
    if (!e.isFile()) continue;
    const path = `${e.parentPath}/${e.name}`;
    vault[path.slice(root.length + 1)] = e.name.endsWith(".md") ? await readFile(path, "utf8") : "";
  }
  await esbuild.build({ ...common, format: "iife", entryPoints: ["harness/harness.ts"], outfile: "harness/bundle.js",
    alias: { obsidian: "./harness/obsidian-mock.ts" }, define: { VAULT: JSON.stringify(vault) } });
}
