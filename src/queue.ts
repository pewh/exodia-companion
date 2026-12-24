import { classify, type Note, type QueueItem } from "./states";

export interface Queue { new: QueueItem[]; ready: QueueItem[]; waiting: QueueItem[] }

/** Oldest first; the path settles equal times so every device agrees on the order. */
const byAge = (a: QueueItem, b: QueueItem) => a.sortTime - b.sortTime || (a.path < b.path ? -1 : 1);

export function buildQueue(notes: Note[], now: number, showSkipped: boolean): Queue {
  const items = notes.map((n) => classify(n, now))
    .filter((i): i is QueueItem => i !== null && (showSkipped || i.state !== "skipped"))
    .sort(byAge);
  const drafts = items.filter((i) => i.kind === "draft" && i.state !== "rejected");
  for (const item of drafts) {
    if (item.section !== "ready") continue;
    const older = drafts.slice(0, drafts.indexOf(item)).filter((o) => o.repoId && o.repoId === item.repoId);
    if (older.length) item.replacesOlder = true;
    item.blockedBy = older.find((o) => o.section === "ready")?.path;
    if (item.blockedBy) item.actions = item.actions.filter((a) => a !== "approve");
  }
  items.reverse();
  const pick = (s: QueueItem["section"]) => items.filter((i) => i.section === s);
  return { new: pick("new"), ready: pick("ready"), waiting: pick("waiting") };
}
