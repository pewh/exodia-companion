import { expect, test } from "vitest";
import { type Shown, refreshMode } from "../src/refresh";

const shown: Shown = { path: "a.md", content: "1", state: "ready", audioFile: "x.mp3" };
test("nothing shown yet", () => expect(refreshMode(null, shown)).toBe("full"));
test("no change", () => expect(refreshMode(shown, { ...shown })).toBe("keep"));
test("only the state changed", () => expect(refreshMode(shown, { ...shown, state: "making-audio" })).toBe("actions-only"));
test("audio arriving keeps the text", () => expect(refreshMode({ ...shown, audioFile: undefined }, shown)).toBe("actions-only"));
test.each([{ path: "b.md" }, { content: "2" }])("redraws for %o", (c) =>
  expect(refreshMode(shown, { ...shown, ...c })).toBe("full"));
