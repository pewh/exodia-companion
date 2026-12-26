import type { Action } from "./data";
import type { Facts } from "./rules";

/** What the reader did on one board. `next` is what the next action gets: switches, and values that an action asks for. `fresh`: `next` before the reader touched it. `aside`: something was changed since the last answer. */
export interface Played { list: Action[]; done: string[]; next: Facts; fresh?: Facts; aside?: boolean }
/** One note: its flags, its boards, and every place that shows it. `fail` gets the reason when `run` breaks, and that place is not run again. */
export interface Page { flags: Record<string, boolean>; boards: Map<string, Played>; watch(run: () => void, fail: (why: unknown) => void): () => void; changed(): void }

/** An empty object for names out of a note. In a plain one, a name such as "constructor" is there from the start. */
export const named = <T>(): Record<string, T> => Object.create(null) as Record<string, T>;

// Kept until Obsidian restarts. Obsidian draws a block again after scrolling, and the reader's steps must still be there.
const pages = new Map<string, Page>();

export function pageOf(path: string): Page {
  const known = pages.get(path);
  if (known) return known;
  const watching = new Set<{ run: () => void; fail: (why: unknown) => void }>();
  const page: Page = {
    flags: named(), boards: new Map(),
    watch(run, fail) {
      const one = { run, fail };
      watching.add(one);
      return () => { watching.delete(one); };
    },
    changed() {
      // One broken block must not stop the others.
      for (const one of [...watching]) try { one.run(); } catch (why) { watching.delete(one); one.fail(why); }
    },
  };
  pages.set(path, page);
  return page;
}
