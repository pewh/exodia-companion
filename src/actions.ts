import type { ActionId } from "./states";

/** Property changes for one action. `undefined` removes the property. */
export type Changes = Record<string, unknown>;

export function changesFor(action: ActionId, ctx: { nowIso: string; digest?: string }): Changes {
  const queued_at = ctx.nowIso;
  switch (action) {
    case "summarize":
    case "retry": return { summarize: true, queued_at, review: undefined };
    case "cancel": return { summarize: false };
    case "check-captions": return { check_captions: true, queued_at };
    case "skip": return { review: "skipped" };
    case "restore": return { review: undefined };
    case "mark-reviewed": return { review: "reviewed" };
    case "retry-audio": return { audio: "pending", queued_at };
    case "approve":
      if (!ctx.digest) throw new Error("Approve needs the digest of the text that was shown");
      return { status: "approved", approved_digest: ctx.digest, queued_at };
    case "reject": return { status: "rejected", queued_at };
    case "undo": return { status: "draft", approved_digest: undefined };
    case "open-video": return {};
  }
}

export function applyChanges(fm: Record<string, unknown>, changes: Changes): void {
  for (const [key, value] of Object.entries(changes)) {
    if (value === undefined) delete fm[key];
    else fm[key] = value;
  }
}
