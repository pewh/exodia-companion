import type { Note } from "../src/states";
export const HOUR = 3_600_000;
export const now = Date.parse("2026-12-23T13:00:00Z");
export const iso = (ms: number) => new Date(ms).toISOString();
export const video = (fm: Record<string, unknown> = {}, path = "10-YouTube/C/v.md"): Note => ({ path, fm: {
  type: "youtube-video", title: "T", channel: "Chan", published: "2026-12-20T10:00:00Z",
  status: "transcript-ready", summarize: false, summary_status: "none", audio: "none", ...fm } });
export const draft = (fm: Record<string, unknown> = {}, name = "d1"): Note => ({ path: `30-Repos/github.com/a/b/_drafts/${name}.md`, fm: {
  type: "repo-draft", title: "D", repo_id: "github.com/a/b", status: "draft", created_at: "2026-12-20T10:00:00Z", ...fm } });
/** The least of an app that the plugin needs when it loads. */
export const emptyApp = () => ({ workspace: { onLayoutReady() {} } });
