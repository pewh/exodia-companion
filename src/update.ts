import { add, addButton } from "./blocks/dom";

export interface Outcome { ok: boolean; lines: string[] }

/** The updates of this Obsidian window. They live outside the note, because an update rewrites the note that started it. */
export class Updates {
  private running = new Set<string>();
  private last = new Map<string, Outcome>();
  private listeners = new Set<() => void>();

  /** `blocked` gives the reason why nothing can be started here, or an empty text. */
  constructor(private run: (repo: string) => Promise<Outcome>, readonly blocked: () => string = () => "") {}

  isRunning(repo: string): boolean { return this.running.has(repo); }
  result(repo: string): Outcome | undefined { return this.last.get(repo); }
  listen(f: () => void): () => void {
    this.listeners.add(f);
    return () => { this.listeners.delete(f); };
  }

  async start(repo: string): Promise<void> {
    if (this.running.has(repo)) return;
    this.running.add(repo);
    this.last.delete(repo);
    this.tell();
    let outcome: Outcome;
    try {
      outcome = await this.run(repo);
    } catch (e) {
      outcome = { ok: false, lines: [e instanceof Error ? e.message : String(e)] };
    }
    this.running.delete(repo);
    this.last.set(repo, outcome);
    this.tell();
  }

  private tell(): void { for (const f of [...this.listeners]) f(); }
}

/** Only a plain name: it becomes an argument of a program, and notes can come from other devices. */
export function readRepo(data: unknown): string {
  const repo = (data as { repo?: unknown } | null)?.repo;
  if (typeof repo !== "string" || !/^[A-Za-z0-9][\w.-]*$/.test(repo)) throw new Error("This block needs the name of a repo");
  return repo;
}

/** Draws the button. Returns a function that ends its link with the updates. */
export function drawUpdate(parent: HTMLElement, repo: string, updates: Updates): () => void {
  const box = add(parent, "div", "exr exr-update");
  const blocked = updates.blocked();
  if (blocked) {
    add(box, "div", "exr-hint", blocked);
    return () => {};
  }
  const button = addButton(box, "exr-run", "", () => void updates.start(repo));
  const status = add(box, "div", "exr-status");
  status.setAttribute("role", "status");
  const show = () => {
    const running = updates.isRunning(repo), result = updates.result(repo);
    button.textContent = running ? "Updating…" : "Update these notes";
    // Not `disabled`: that would take the keyboard focus away.
    button.setAttribute("aria-disabled", String(running));
    status.replaceChildren();
    if (running) add(status, "div", "exr-hint", "This can take a few minutes. You can keep working.");
    if (result) for (const line of result.lines) add(status, "div", result.ok ? "" : "exr-why", line);
  };
  show();
  return updates.listen(show);
}
