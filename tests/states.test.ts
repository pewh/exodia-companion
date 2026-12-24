import { describe, expect, test } from "vitest";
import { classify, formatFindings, parseTime } from "../src/states";
import { HOUR, draft, iso, now, video } from "./helpers";

const recent = iso(now - 60_000), old = iso(now - HOUR - 1000);
const none = { status: "no-transcript" };

describe("video states (spec 4.2)", () => {
  test.each([
    ["1 summarizing", { summarize: true, queued_at: recent }, "waiting", "summarizing", []],
    ["1 stuck", { summarize: true, queued_at: old }, "waiting", "summarizing", ["cancel"]],
    ["3 making audio", { summary_status: "done", audio: "pending", summarized_at: recent }, "waiting", "making-audio", []],
    ["3 stuck", { summary_status: "done", audio: "pending", summarized_at: old }, "waiting", "making-audio", ["mark-reviewed"]],
    ["4 ready", { summary_status: "done", audio: "ready" }, "ready", "ready", ["mark-reviewed"]],
    ["4 audio failed", { summary_status: "done", audio: "failed" }, "ready", "ready", ["mark-reviewed", "retry-audio"]],
    ["5 skipped", { review: "skipped" }, "new", "skipped", ["restore", "summarize"]],
    ["5 skipped, no captions", { review: "skipped", ...none }, "new", "skipped", ["restore"]],
    ["6 checking", { ...none, check_captions: true, queued_at: recent }, "new", "checking-captions", ["open-video"]],
    ["6 stuck", { ...none, check_captions: true, queued_at: old }, "new", "checking-captions", ["check-captions", "open-video", "skip"]],
    ["7 no captions", none, "new", "no-captions", ["check-captions", "open-video", "skip"]],
    ["8 failed", { summary_status: "failed" }, "new", "summary-failed", ["retry", "skip"]],
    ["9 new", {}, "new", "new", ["summarize", "skip"]],
  ])("row %s", (_, fm, section, state, actions) => {
    expect(classify(video(fm), now)).toMatchObject({ kind: "video", section, state, actions });
  });

  test("row 2: reviewed is hidden", () =>
    expect(classify(video({ summary_status: "done", review: "reviewed" }), now)).toBeNull());
  test("reviewed while audio is still pending is hidden", () =>
    expect(classify(video({ summary_status: "done", audio: "pending", review: "reviewed" }), now)).toBeNull());
  test("retrying audio counts from the retry, not the old summary", () =>
    expect(classify(video({ summary_status: "done", audio: "pending", summarized_at: old, queued_at: recent }), now)!.stuck).toBe(false));
  test("a missing start time counts as stuck", () =>
    expect(classify(video({ summarize: true }), now)!.stuck).toBe(true));
  test("just under an hour is not stuck", () =>
    expect(classify(video({ summarize: true, queued_at: iso(now - HOUR + 1000) }), now)!.stuck).toBe(false));
  test("retry after failure shows as summarizing", () =>
    expect(classify(video({ summarize: true, summary_status: "failed" }), now)!.state).toBe("summarizing"));
  test("a flag set on a video without captions is not summarizing", () =>
    expect(classify(video({ ...none, summarize: true }), now)!.state).toBe("no-captions"));
  test("skipped, then summarized, is ready", () =>
    expect(classify(video({ review: "skipped", summary_status: "done", audio: "ready" }), now)!.state).toBe("ready"));
  test("the last error is carried", () =>
    expect(classify(video({ ...none, queue_error: "Could not reach YouTube" }), now)!.error).toBe("Could not reach YouTube"));
});

describe("draft states (spec 4.3)", () => {
  test.each([
    ["draft", "ready", ["approve", "reject"]],
    ["needs-fix", "ready", ["approve", "reject"]],
    ["approved", "waiting", ["undo"]],
    ["rejected", "waiting", ["undo"]],
  ])("%s", (status, section, actions) =>
    expect(classify(draft({ status, queued_at: recent }), now)).toMatchObject({ kind: "draft", section, state: status, actions, repoId: "github.com/a/b" }));

  test("a blocked draft explains why", () =>
    expect(classify(draft({ status: "needs-fix", sanitizer_findings: ["brief: path removed"] }), now)!.error).toBe("brief: path removed"));
  test("a draft sent back shows the error", () =>
    expect(classify(draft({ queue_error: "Review it again." }), now)!.error).toBe("Review it again."));
  test("unknown status is ignored", () => expect(classify(draft({ status: "archived" }), now)).toBeNull());
});

describe("which notes count", () => {
  test("template note is ignored", () => expect(classify(video({}, "99-Templates/Video Note.md"), now)).toBeNull());
  test("rejected folder is ignored", () =>
    expect(classify({ ...draft(), path: "30-Repos/github.com/a/b/_drafts/rejected/d1.md" }, now)).toBeNull());
  test("other note types are ignored", () => expect(classify(video({ type: "youtube-subscriptions" }), now)).toBeNull());
  test("malformed note still classifies", () => {
    const item = classify({ path: "10-YouTube/C/odd.md", fm: { type: "youtube-video", summarize: "yes" } }, now)!;
    expect(item).toMatchObject({ title: "odd", state: "new", sortTime: 0 });
  });
});

describe("parsing", () => {
  test("time formats from both writers", () => {
    expect(parseTime("2026-12-23T13:00:00Z")).toBe(now);
    expect(parseTime("2026-12-23 13:00:00+00:00")).toBe(now);
    expect(parseTime("soon")).toBeNull();
    expect(parseTime(undefined)).toBeNull();
  });
  test("findings as a list, or grouped by section", () => {
    expect(formatFindings(["a", "b"])).toBe("a; b");
    expect(formatFindings({ brief: ["path"], tasks: ["email", "url"] })).toBe("brief: path; tasks: email, url");
    expect(formatFindings(null)).toBe("");
    expect(formatFindings({})).toBe("");
  });
});
