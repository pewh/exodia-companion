import type { StateId } from "./states";

/** What the reading pane is showing now. `content` changes when the text on screen would change. */
export interface Shown { path: string; content: string; state: StateId; audioFile?: string }

/** How much of the pane to redraw, so reading position survives a sync. */
export function refreshMode(prev: Shown | null, next: Shown): "keep" | "actions-only" | "full" {
  if (!prev || prev.path !== next.path || prev.content !== next.content) return "full";
  return prev.state === next.state && prev.audioFile === next.audioFile ? "keep" : "actions-only";
}
