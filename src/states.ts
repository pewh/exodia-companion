/** Turns note properties into queue items. Rules: docs/review-queue.md, sections 4.2 and 4.3. */
export type StateId = "summarizing" | "making-audio" | "ready" | "skipped" | "checking-captions"
  | "no-captions" | "summary-failed" | "new" | "draft" | "needs-fix" | "approved" | "rejected";
export type ActionId = "summarize" | "retry" | "cancel" | "skip" | "restore" | "mark-reviewed" | "retry-audio"
  | "check-captions" | "open-video" | "approve" | "reject" | "undo";
export type Section = "new" | "ready" | "waiting";
export interface Note { path: string; fm: Record<string, unknown> }
export interface QueueItem {
  path: string; kind: "video" | "draft"; section: Section; state: StateId; actions: ActionId[];
  title: string; subtitle: string; error?: string; since?: number; stuck: boolean;
  videoId?: string; length?: string; sortTime: number; repoId?: string; blockedBy?: string; replacesOlder?: boolean;
}

const STUCK_AFTER = 3_600_000;
const DRAFT_PATH = /^30-Repos\/.+\/_drafts\/[^/]+\.md$/;

export const text = (v: unknown): string => (typeof v === "string" ? v : typeof v === "number" ? String(v) : "");

/** Obsidian writes `2026-12-23T13:00:00Z`; the Python side can rewrite it with a space. */
export function parseTime(v: unknown): number | null {
  const t = Date.parse(text(v).trim().replace(" ", "T"));
  return Number.isNaN(t) ? null : t;
}

/** The Mac writes findings as a list, or as lists grouped by draft section. */
export function formatFindings(v: unknown): string {
  if (Array.isArray(v)) return v.map(text).filter(Boolean).join("; ");
  if (v && typeof v === "object") {
    return Object.entries(v).map(([k, l]) => `${k}: ${[l].flat().map(text).join(", ")}`).join("; ");
  }
  return text(v);
}

export function classify(note: Note, now: number): QueueItem | null {
  if (note.path.startsWith("10-YouTube/") && note.fm.type === "youtube-video") return classifyVideo(note, now);
  if (DRAFT_PATH.test(note.path) && note.fm.type === "repo-draft") return classifyDraft(note);
  return null;
}

const nameOf = (path: string) => path.split("/").pop()!.replace(/\.md$/, "");
const isStuck = (since: number | null, now: number) => since === null || now - since > STUCK_AFTER;

function classifyVideo({ path, fm }: Note, now: number): QueueItem | null {
  const item = (section: Section, state: StateId, actions: ActionId[], extra: Partial<QueueItem> = {}): QueueItem => ({
    path, kind: "video", section, state, actions, stuck: false,
    title: text(fm.title) || nameOf(path), subtitle: text(fm.channel), sortTime: parseTime(fm.published) ?? 0,
    videoId: text(fm.video_id) || undefined, length: text(fm.duration) || undefined, ...extra,
  });
  const error = text(fm.queue_error) || undefined;
  const queued = parseTime(fm.queued_at);
  const hasCaptions = fm.status === "transcript-ready", noCaptions = fm.status === "no-transcript";

  if (fm.summarize === true && hasCaptions) {
    const stuck = isStuck(queued, now);
    return item("waiting", "summarizing", stuck ? ["cancel"] : [], { stuck, since: queued ?? undefined });
  }
  if (fm.summary_status === "done") {
    if (fm.review === "reviewed") return null;
    if (fm.audio === "pending") {
      const times = [queued, parseTime(fm.summarized_at)].filter((t): t is number => t !== null);
      const since = times.length ? Math.max(...times) : null, stuck = isStuck(since, now);
      return item("waiting", "making-audio", stuck ? ["mark-reviewed"] : [], { stuck, since: since ?? undefined });
    }
    return fm.audio === "failed"
      ? item("ready", "ready", ["mark-reviewed", "retry-audio"], { error })
      : item("ready", "ready", ["mark-reviewed"]);
  }
  if (fm.review === "skipped") return item("new", "skipped", hasCaptions ? ["restore", "summarize"] : ["restore"]);
  if (noCaptions) {
    const again: ActionId[] = ["check-captions", "open-video", "skip"];
    if (fm.check_captions !== true) return item("new", "no-captions", again, { error, since: parseTime(fm.captions_checked_at) ?? undefined });
    const stuck = isStuck(queued, now);
    return item("new", "checking-captions", stuck ? again : ["open-video"], { stuck, since: queued ?? undefined });
  }
  if (fm.summary_status === "failed") return item("new", "summary-failed", ["retry", "skip"], { error });
  return item("new", "new", ["summarize", "skip"]);
}

function classifyDraft({ path, fm }: Note): QueueItem | null {
  const repoId = text(fm.repo_id);
  const item = (section: Section, state: StateId, actions: ActionId[], extra: Partial<QueueItem> = {}): QueueItem => ({
    path, kind: "draft", section, state, actions, stuck: false, repoId: repoId || undefined,
    // Set by the Mac on the drafts that remain after it applied another draft for the same repo.
    replacesOlder: fm.brief_changed === true,
    title: text(fm.title) || nameOf(path), subtitle: repoId.split("/").pop() ?? "", sortTime: parseTime(fm.created_at) ?? 0, ...extra,
  });
  const since = parseTime(fm.queued_at) ?? undefined;
  const error = text(fm.queue_error);
  switch (fm.status) {
    case "draft": return item("ready", "draft", ["approve", "reject"], { error: error || undefined });
    case "needs-fix": return item("ready", "needs-fix", ["approve", "reject"],
      { error: [formatFindings(fm.sanitizer_findings), error].filter(Boolean).join("; ") || undefined });
    case "approved": return item("waiting", "approved", ["undo"], { since });
    case "rejected": return item("waiting", "rejected", ["undo"], { since });
    default: return null;
  }
}
