import type { ActionId, QueueItem, Section, StateId } from "./states";

export const SECTIONS: Section[] = ["new", "ready", "waiting"];
export const SECTION_NAME: Record<Section, string> = { new: "New", ready: "Ready", waiting: "Waiting" };
export const EMPTY: Record<Section, string> = { new: "No new videos", ready: "Nothing to review", waiting: "Nothing in progress" };

const ACTION: Record<ActionId, string> = {
  summarize: "Summarize", retry: "Retry", cancel: "Cancel", skip: "Skip", restore: "Restore",
  "mark-reviewed": "Mark reviewed", "retry-audio": "Retry audio", "check-captions": "Check captions",
  "open-video": "Open video", approve: "Approve", reject: "Reject", undo: "Undo",
};
export const actionLabel = (a: ActionId, item: QueueItem) =>
  a === "approve" && item.state === "needs-fix" ? "Approve again" : ACTION[a];

export const PRIMARY = new Set<ActionId>(["mark-reviewed", "approve"]);

const STATE: Record<StateId, [label: string, tone: "" | "is-warn" | "is-busy"]> = {
  new: ["", ""], ready: ["Video summary", ""], draft: ["Repo draft", ""],
  "needs-fix": ["Repo draft, needs a fix", "is-warn"], "no-captions": ["No captions yet", "is-warn"],
  "summary-failed": ["Summary failed", "is-warn"], skipped: ["Skipped", ""],
  "checking-captions": ["Checking captions", "is-busy"], summarizing: ["Summarizing", "is-busy"],
  "making-audio": ["Making audio", "is-busy"], approved: ["Approved, waiting for Mac", "is-busy"],
  rejected: ["Rejected, waiting for Mac", "is-busy"],
};
export const stateLabel = (item: QueueItem) => STATE[item.state];

const day = (t: number) => new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short" });
const clock = (t: number) => new Date(t).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
const when = (t: number) => (new Date(t).toDateString() === new Date().toDateString() ? clock(t) : `${day(t)}, ${clock(t)}`);

export const subtitle = (item: QueueItem) => [item.subtitle, item.sortTime ? day(item.sortTime) : ""].filter(Boolean).join(" · ");

/** YouTube's own small picture of the video. Only a real video ID may end up in the address. */
export const thumbnail = (item: QueueItem) =>
  item.videoId && /^[\w-]{11}$/.test(item.videoId) ? `https://i.ytimg.com/vi/${item.videoId}/mqdefault.jpg` : null;

/** Extra lines under the title: timing, errors and draft warnings. */
export function notesFor(item: QueueItem): string[] {
  const out: string[] = [];
  if (item.stuck) out.push(`Taking longer than expected${item.since ? `, since ${when(item.since)}` : ""}.`);
  else if (item.since) out.push(item.state === "no-captions" ? `Last checked ${when(item.since)}.` : `Since ${when(item.since)}.`);
  if (item.error) out.push(item.error);
  if (item.blockedBy) out.push("Review the older draft first.");
  if (item.replacesOlder) out.push("This draft was written without the older draft's changes. Approving it replaces that brief and task list.");
  return out;
}
