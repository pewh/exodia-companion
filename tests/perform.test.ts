import { beforeEach, expect, test } from "vitest";
import { bodyDigest } from "../src/content";
import { type NoteStore, Performer } from "../src/perform";
import { draft, now, video } from "./helpers";

class MemoryStore implements NoteStore {
  notes = new Map<string, { fm: Record<string, unknown>; body: string }>();
  writes = 0;
  async read(path: string) { const n = this.notes.get(path); return n ? `---\nx: 1\n---\n${n.body}` : null; }
  async update(path: string, fn: (fm: Record<string, unknown>) => void) {
    const n = this.notes.get(path)!, copy = structuredClone(n.fm);
    fn(copy); // a throw here means nothing is saved, as in Obsidian
    n.fm = copy; this.writes++;
  }
}
let store: MemoryStore, performer: Performer;
const V = video().path, D = draft().path;
beforeEach(() => {
  store = new MemoryStore();
  store.notes.set(V, { fm: video().fm, body: "video" });
  store.notes.set(D, { fm: draft().fm, body: "draft text" });
  performer = new Performer(store, () => new Date(now));
});

test("skip changes only review", async () => {
  expect(await performer.run(V, "skip")).toBe("done");
  expect(store.notes.get(V)!.fm).toStrictEqual({ ...video().fm, review: "skipped" });
});
test("a note that changed state is not written", async () => {
  store.notes.get(V)!.fm.summarize = true;
  store.notes.get(V)!.fm.queued_at = new Date(now).toISOString();
  expect(await performer.run(V, "skip")).toBe("changed");
  expect(store.writes).toBe(0);
});
test("approve records the text that was shown", async () => {
  const shown = bodyDigest("draft text");
  expect(await performer.run(D, "approve", shown)).toBe("done");
  expect(store.notes.get(D)!.fm).toMatchObject({ status: "approved", approved_digest: shown });
});
test("approve refuses text that changed after it was shown", async () => {
  expect(await performer.run(D, "approve", bodyDigest("older text"))).toBe("changed");
  expect(store.writes).toBe(0);
});
test("a deleted note", async () => {
  store.notes.delete(V);
  expect(await performer.run(V, "skip")).toBe("missing");
});
test("a double tap writes once", async () => {
  const results = await Promise.all([performer.run(V, "summarize"), performer.run(V, "summarize")]);
  expect(results.sort()).toEqual(["busy", "done"]);
  expect(store.writes).toBe(1);
});
test("a failed save reports the error and allows another try", async () => {
  const update = store.update.bind(store);
  store.update = async () => { throw new Error("disk full"); };
  await expect(performer.run(V, "skip")).rejects.toThrow("disk full");
  store.update = update;
  expect(await performer.run(V, "skip")).toBe("done");
});
test("undo brings back a skipped video", async () => {
  await performer.run(V, "skip");
  expect(await performer.undoReview(V)).toBe("done");
  expect(store.notes.get(V)!.fm).toStrictEqual(video().fm);
});
