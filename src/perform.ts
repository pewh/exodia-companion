import { applyChanges, type Changes, changesFor } from "./actions";
import { bodyDigest } from "./content";
import { type ActionId, classify } from "./states";

export interface NoteStore {
  /** Full text, or null when the note is gone. */
  read(path: string): Promise<string | null>;
  /** Edits properties. If `fn` throws, nothing is saved and the error is passed on. */
  update(path: string, fn: (fm: Record<string, unknown>) => void): Promise<void>;
}
export type Result = "done" | "changed" | "missing" | "busy";

class Outdated extends Error {}

/** Writes an action only if the note still allows it at the moment of saving. */
export class Performer {
  private running = new Set<string>();
  constructor(private store: NoteStore, private now: () => Date) {}

  run(path: string, action: ActionId, shownDigest?: string): Promise<Result> {
    return this.write(path, async (text) => {
      if (action === "approve" && bodyDigest(text) !== shownDigest) throw new Outdated();
      const changes = changesFor(action, { nowIso: this.now().toISOString(), digest: shownDigest });
      return { changes, allowed: (fm) => classify({ path, fm }, this.now().getTime())?.actions.includes(action) ?? false };
    });
  }

  undoReview(path: string): Promise<Result> {
    return this.write(path, async () => ({ changes: { review: undefined }, allowed: (fm) => "review" in fm }));
  }

  private async write(path: string, plan: (text: string) => Promise<{ changes: Changes; allowed: (fm: Record<string, unknown>) => boolean }>): Promise<Result> {
    if (this.running.has(path)) return "busy";
    this.running.add(path);
    try {
      const text = await this.store.read(path);
      if (text === null) return "missing";
      const { changes, allowed } = await plan(text);
      await this.store.update(path, (fm) => {
        if (!allowed(fm)) throw new Outdated();
        applyChanges(fm, changes);
      });
      return "done";
    } catch (e) {
      if (e instanceof Outdated) return "changed";
      throw e;
    } finally {
      this.running.delete(path);
    }
  }
}
