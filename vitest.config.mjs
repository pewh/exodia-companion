import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
// The obsidian package has types only, so screen tests use the same stand-in as the browser page.
export default defineConfig({ resolve: { alias: { obsidian: fileURLToPath(new URL("./harness/obsidian-mock.ts", import.meta.url)) } } });
