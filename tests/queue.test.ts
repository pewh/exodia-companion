import { describe, expect, test } from "vitest";
import { buildQueue } from "../src/queue";
import { draft, now, video } from "./helpers";

const paths = (l: { path: string }[]) => l.map((i) => i.path.split("/").pop());

describe("order and sections", () => {
  test("newest first, videos and drafts together", () => {
    const q = buildQueue([
      video({ summary_status: "done", published: "2026-12-18T00:00:00Z" }, "10-YouTube/C/old.md"),
      draft({ created_at: "2026-12-19T00:00:00Z" }, "mid"),
      video({ summary_status: "done", published: "2026-12-21T00:00:00Z" }, "10-YouTube/C/new.md"),
    ], now, false);
    expect(paths(q.ready)).toEqual(["new.md", "mid.md", "old.md"]);
  });
  test("skipped only when asked for", () => {
    const notes = [video({ review: "skipped" })];
    expect(buildQueue(notes, now, false).new).toHaveLength(0);
    expect(buildQueue(notes, now, true).new).toHaveLength(1);
  });
});

describe("several drafts for one repo", () => {
  const older = (fm = {}) => draft({ created_at: "2026-12-19T00:00:00Z", ...fm }, "older");
  const newer = (fm = {}) => draft({ created_at: "2026-12-20T00:00:00Z", ...fm }, "newer");
  const find = (notes: ReturnType<typeof draft>[]) => buildQueue(notes, now, false).ready.find((i) => i.path.endsWith("newer.md"))!;

  test.each(["draft", "needs-fix"])("an older %s blocks approval but not rejection", (status) => {
    const item = find([newer(), older({ status })]);
    expect(item.blockedBy).toBe(older().path);
    expect(item.actions).toEqual(["reject"]);
  });
  test("an approved older draft does not block, but is mentioned", () => {
    const item = find([newer(), older({ status: "approved" })]);
    expect(item.blockedBy).toBeUndefined();
    expect(item.actions).toContain("approve");
    expect(item.replacesOlder).toBe(true);
  });
  test("a rejected older draft is irrelevant", () => {
    const item = find([newer(), older({ status: "rejected" })]);
    expect(item.blockedBy).toBeUndefined();
    expect(item.replacesOlder).toBe(false);
  });
  test("other repos do not block", () =>
    expect(find([newer(), older({ repo_id: "github.com/a/other" })]).blockedBy).toBeUndefined());
  test("same creation time still leaves exactly one approvable", () => {
    const at = { created_at: "2026-12-20T00:00:00Z" };
    const q = buildQueue([draft(at, "x"), draft(at, "y")], now, false);
    expect(q.ready.filter((i) => i.actions.includes("approve"))).toHaveLength(1);
  });
  test("the warning stays after the older draft was applied", () =>
    expect(find([newer({ brief_changed: true })]).replacesOlder).toBe(true));
  test("drafts without a repo do not block each other", () =>
    expect(find([newer({ repo_id: undefined }), older({ repo_id: undefined })]).blockedBy).toBeUndefined());
});
