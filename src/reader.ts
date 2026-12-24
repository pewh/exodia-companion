import { type App, Component, MarkdownRenderer, Notice, setIcon, TFile } from "obsidian";
import { bodyDigest, bodyOf, summaryOf } from "./content";
import { actionLabel, notesFor, PRIMARY, stateLabel, subtitle } from "./labels";
import type { Player } from "./player";
import { refreshMode, type Shown } from "./refresh";
import { type ActionId, type QueueItem, text } from "./states";

export interface ReaderHost {
  act(item: QueueItem, action: ActionId, shownDigest?: string): Promise<void>;
  open(item: QueueItem): void;
}

/** Adds the title line's channel, date and state. `length` is for places without the thumbnail, which shows it too. */
export function drawSubtitle(parent: HTMLElement, item: QueueItem, length = ""): void {
  const sub = parent.createDiv({ cls: "exq-sub", text: [subtitle(item), length].filter(Boolean).join(" · ") });
  const [label, tone] = stateLabel(item);
  if (label) sub.createSpan({ cls: `exq-label ${tone}`, text: label });
}

/** `locked` tells whether the buttons must stay off for now. */
export function drawActions(
  parent: HTMLElement, item: QueueItem, run: (a: ActionId) => Promise<void>, primary: boolean, locked: () => boolean = () => false,
): HTMLButtonElement[] {
  const ordered = primary ? [...item.actions].sort((a, b) => Number(PRIMARY.has(a)) - Number(PRIMARY.has(b))) : item.actions;
  const buttons = ordered.map((action) => {
    const b = parent.createEl("button", { text: actionLabel(action, item) });
    if (primary && PRIMARY.has(action)) b.addClass("mod-cta");
    b.onclick = async () => {
      buttons.forEach((x) => { x.disabled = true; });
      try { await run(action); } finally { buttons.forEach((x) => { x.disabled = locked(); }); }
    };
    return b;
  });
  return buttons;
}

/** Long enough that the second tap of a double tap cannot land on a button that just appeared. */
const SETTLE_MS = 500;

/** Markdown that Obsidian hides: comments, HTML, link definitions, unused footnotes and folded callouts. */
const HIDDEN_TEXT = /%%|<[a-z!/?]|^[ \t>]*\[[^\]\n]+\]:|\[![^\]\n]*\]-/im;

/** The reading pane. Redraws only what changed, so a sync does not move the text. */
export class Reader {
  private head: HTMLElement;
  private audio: HTMLElement;
  private body: HTMLElement;
  private scroll: HTMLElement;
  private foot: HTMLElement;
  private bar: HTMLElement;
  private shown: Shown | null = null;
  private drawnItem = "";
  private request = 0;
  private rendered: Component | null = null;
  /** Counts text redraws, so a slow one cannot unlock the buttons of the next item. */
  private renderId = 0;
  private readable = false;
  private locked = true;
  private settling = 0;
  private buttons: HTMLButtonElement[] = [];
  private draftChanged = false;

  constructor(private app: App, private parent: Component, private player: Player, private host: ReaderHost, private pane: HTMLElement) {
    this.scroll = pane.createDiv({ cls: "exq-read" });
    this.head = this.scroll.createDiv();
    this.body = this.scroll.createDiv({ cls: "exq-body markdown-rendered" });
    this.foot = pane.createDiv({ cls: "exq-foot" });
    this.audio = this.foot.createDiv({ cls: "exq-sound" });
    this.bar = this.foot.createDiv({ cls: "exq-actions" });
  }

  /** Desktop: audio above the text and buttons after it. Phone: both stay in view at the bottom. */
  setWide(wide: boolean): void {
    if (wide === this.scroll.contains(this.foot)) return;
    if (wide) {
      this.body.before(this.audio);
      this.scroll.append(this.foot);
    } else {
      this.foot.prepend(this.audio);
      this.pane.append(this.foot);
    }
  }

  clear(message = ""): void {
    this.request++;
    this.shown = null;
    this.drawnItem = "";
    this.draftChanged = false;
    this.player.onChange = () => {};
    this.player.release();
    this.head.empty();
    this.audio.empty();
    this.bar.empty();
    this.buttons = [];
    this.foot.hidden = true;
    this.dropRendered();
    if (message) this.body.createDiv({ cls: "exq-empty", text: message });
  }

  async show(item: QueueItem): Promise<void> {
    const request = ++this.request;
    if (this.shown?.path !== item.path) this.player.release();
    const file = this.app.vault.getAbstractFileByPath(item.path);
    if (!(file instanceof TFile)) return this.clear("This note is gone.");
    let note: string;
    try {
      note = await this.app.vault.cachedRead(file);
    } catch {
      if (request === this.request) this.clear("This note could not be read.");
      return;
    }
    if (request !== this.request) return;
    const cache = this.app.metadataCache.getFileCache(file);
    // Just after a change on disk there are no properties yet. Keep what is shown; "changed" follows.
    if (!cache && this.shown?.path === item.path) return;

    const isDraft = item.kind === "draft";
    const content = isDraft ? bodyDigest(note) : summaryOf(note);
    const fm = cache?.frontmatter ?? {};
    const audioPath = !isDraft && fm.audio === "ready" ? text(fm.audio_file) : "";
    const found = audioPath ? this.app.vault.getAbstractFileByPath(audioPath) : null;
    const audio = found instanceof TFile ? found : null;
    const next: Shown = { path: item.path, content, state: item.state, audioFile: audio?.path };
    const mode = refreshMode(this.shown, next);
    const drawnItem = JSON.stringify([item, audioPath, audio?.stat.mtime]);
    if (mode === "keep" && drawnItem === this.drawnItem) return;

    const moved = this.shown?.path !== item.path;
    if (moved) this.draftChanged = false;
    else if (isDraft && mode === "full") this.draftChanged = true;
    this.shown = next;
    this.drawnItem = drawnItem;
    if (mode === "full") this.dropRendered();
    this.drawHead(item);
    this.drawFoot(item, content, audioPath, audio);
    if (mode !== "full") return;
    if (moved || isDraft) this.scroll.scrollTop = 0;
    await this.drawBody(item, isDraft ? draftText(note, item.title) : content);
  }

  private async drawBody(item: QueueItem, markdown: string): Promise<void> {
    const id = this.renderId, isDraft = item.kind === "draft";
    const done = () => { this.readable = true; this.settle(); };
    if (!markdown) {
      this.body.createDiv({ cls: "exq-none", text: isDraft ? "This draft is empty." : "Not summarized yet." });
      return done();
    }
    // Approving covers the whole draft, so nothing in it may stay out of sight.
    if (isDraft && HIDDEN_TEXT.test(markdown)) {
      this.body.createDiv({ cls: "exq-note", text: "Shown as plain text, because Obsidian would hide or change parts of this draft." });
      this.body.createEl("pre", { text: markdown });
      return done();
    }
    this.rendered = this.parent.addChild(new Component());
    const target = this.body.createDiv();
    try {
      await MarkdownRenderer.render(this.app, markdown, target, item.path, this.rendered);
    } catch {
      if (id !== this.renderId) return;
      this.dropRendered();
      this.body.createDiv({ cls: "exq-note", text: "The text could not be shown. Use Open note to read it." });
      // A draft stays locked: it must not be approved without its text on screen.
      if (!isDraft) done();
      return;
    }
    if (id === this.renderId) done();
  }

  private dropRendered(): void {
    this.renderId++;
    this.readable = false;
    if (this.rendered) this.parent.removeChild(this.rendered);
    this.rendered = null;
    this.body.empty();
  }

  /** Keeps the buttons off until the text is on screen and any double tap is over. */
  private settle(): void {
    window.clearTimeout(this.settling);
    this.setLocked(true);
    if (this.readable) this.settling = window.setTimeout(() => this.setLocked(false), SETTLE_MS);
  }

  private setLocked(locked: boolean): void {
    this.locked = locked;
    for (const b of this.buttons) b.disabled = locked;
  }

  private drawHead(item: QueueItem): void {
    this.head.empty();
    this.head.createEl("h2", { cls: "exq-h", text: item.title });
    drawSubtitle(this.head, item, item.length);
    const lines = notesFor(item);
    if (this.draftChanged) lines.unshift("This draft changed while it was open. Review it again.");
    for (const line of lines) this.head.createDiv({ cls: "exq-note", text: line });
  }

  private drawFoot(item: QueueItem, digest: string, audioPath: string, audio: TFile | null): void {
    this.player.onChange = () => {};
    this.audio.empty();
    this.bar.empty();
    this.foot.hidden = false;
    if (audio) this.drawAudio(item, audio);
    else this.player.release();
    if (audioPath && !audio) this.audio.createDiv({ cls: "exq-none", text: "Audio not on this device yet" });
    this.bar.createEl("button", { text: "Open note" }).onclick = () => this.host.open(item);
    this.buttons = drawActions(this.bar, item, (a) => this.host.act(item, a, digest), true, () => this.locked);
    this.settle();
  }

  private drawAudio(item: QueueItem, file: TFile): void {
    const { player } = this;
    player.load(item.path, this.app.vault.getResourcePath(file));
    const box = this.audio.createDiv({ cls: "exq-audio" });
    const play = box.createEl("button", { cls: "exq-play" });
    const seek = box.createEl("input", { type: "range", attr: { min: "0", max: "0", step: "1", value: "0", "aria-label": "Position in audio" } });
    const time = box.createSpan({ cls: "exq-time" });
    let icon = "";
    const paint = () => {
      const next = player.playing ? "pause" : "play";
      if (next !== icon) {
        icon = next;
        setIcon(play, icon);
        play.setAttribute("aria-label", icon === "pause" ? "Pause" : "Play");
      }
      const length = player.length;
      seek.max = String(Math.floor(length ?? 0));
      seek.value = String(Math.floor(player.position));
      time.setText(player.failed ? "Cannot play this file" : length === null ? "" : `${clock(player.position)} / ${clock(length)}`);
    };
    player.onChange = paint;
    play.onclick = () => player.toggle(item.title, item.subtitle).catch((e: unknown) => {
      // Moving on before the audio has started is not a problem to report.
      if (e instanceof Error && e.name === "AbortError") return;
      new Notice(`Audio did not start: ${e instanceof Error ? e.message : String(e)}`);
    });
    seek.oninput = () => player.seek(Number(seek.value));
    paint();
  }
}

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** The whole draft. Its first heading is left out only when it repeats the title shown above. */
function draftText(note: string, title: string): string {
  const body = bodyOf(note).trim();
  const heading = `# Draft: ${title}`;
  return body === heading ? "" : body.startsWith(`${heading}\n`) ? body.slice(heading.length).trim() : body;
}
