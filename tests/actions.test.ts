import { expect, test } from "vitest";
import { applyChanges, changesFor } from "../src/actions";

const at = "2026-12-23T13:00:00Z", ctx = { nowIso: at, digest: "abc" };
test.each([
  ["summarize", { summarize: true, queued_at: at, review: undefined }],
  ["retry", { summarize: true, queued_at: at, review: undefined }],
  ["cancel", { summarize: false }],
  ["check-captions", { check_captions: true, queued_at: at }],
  ["skip", { review: "skipped" }],
  ["restore", { review: undefined }],
  ["mark-reviewed", { review: "reviewed" }],
  ["retry-audio", { audio: "pending", queued_at: at }],
  ["approve", { status: "approved", approved_digest: "abc", queued_at: at }],
  ["reject", { status: "rejected", queued_at: at }],
  ["undo", { status: "draft", approved_digest: undefined }],
  ["open-video", {}],
] as const)("%s", (action, expected) => expect(changesFor(action, ctx)).toStrictEqual(expected));

test("approve needs a digest", () => expect(() => changesFor("approve", { nowIso: at })).toThrow());
test("undefined removes a property and the rest stay", () => {
  const fm: Record<string, unknown> = { review: "skipped", title: "T" };
  applyChanges(fm, changesFor("summarize", { nowIso: at }));
  expect(fm).toStrictEqual({ title: "T", summarize: true, queued_at: at });
});
