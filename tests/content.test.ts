import { afterEach, expect, test, vi } from "vitest";
import fixture from "../fixtures/digest.json";
import { bodyDigest, bodyOf, summaryOf } from "../src/content";

test.each(fixture)("digest: $name", ({ text, sha256 }) => expect(bodyDigest(text)).toBe(sha256));
test("changing properties does not change the digest", async () =>
  expect(bodyDigest("---\na: 1\n---\nx")).toBe(bodyDigest("---\na: 2\nb: 3\n---\nx")));
test("body with empty frontmatter", () => expect(bodyOf("---\n---\nhi")).toBe("hi"));
test("summary stops at the next section", () =>
  expect(summaryOf("# T\n\n## Summary\n\nhello\n\n## Transcript\n\nx")).toBe("hello"));
test("summary at the end of the note", () => expect(summaryOf("## Summary\n\nhello\n")).toBe("hello"));
test("duplicate summary heading", () =>
  expect(summaryOf("## Summary\n\n## Summary\n### TL;DR\nhello\n\n## Audio\n")).toBe("### TL;DR\nhello"));
test("a summary with its own level-two headings", () =>
  expect(summaryOf("## Summary\n\n## TL;DR\nhello\n\n## Audio Script (Bahasa Indonesia)\n\nhalo\n")).toBe("## TL;DR\nhello"));
test("placeholder is not a summary", () =>
  expect(summaryOf("## Summary\n\n_Not summarized yet._\n\n## Audio\n")).toBe(""));
test("CRLF note", () => expect(summaryOf("## Summary\r\n\r\nhello\r\n\r\n## Audio\r\n")).toBe("hello"));
test("no summary section", () => expect(summaryOf("# T\n\ntext")).toBe(""));

afterEach(() => vi.unstubAllGlobals());
test("digest works where the browser offers no secure hashing", async () => {
  vi.stubGlobal("crypto", {});
  expect(bodyDigest(fixture[0]!.text)).toBe(fixture[0]!.sha256);
});
