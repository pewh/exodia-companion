import { type App, BasesView, Notice, type QueryController, setIcon, TFile } from "obsidian";
import { EMPTY, notesFor, SECTION_NAME, SECTIONS, thumbnail } from "./labels";
import { Performer } from "./perform";
import { Player } from "./player";
import { buildQueue, type Queue } from "./queue";
import { drawActions, drawSubtitle, Reader } from "./reader";
import { type ActionId, type Note, type QueueItem, type Section, text } from "./states";

export const VIEW_TYPE = "exodia-review-queue";
const WIDE = 700;
/** How long list buttons ignore taps after the rows moved, so a double tap acts once. */
const SETTLE_MS = 400;
const DONE: Partial<Record<ActionId, string>> = {
  summarize: "Sent to be summarized", retry: "Trying again", "retry-audio": "Trying again",
  "check-captions": "Checking for captions", cancel: "Cancelled", approve: "Approved", reject: "Rejected",
};

export class ReviewQueueView extends BasesView {
  readonly type = VIEW_TYPE;
  private root: HTMLElement;
  private tabs: HTMLElement;
  private pager: HTMLElement;
  private list: HTMLElement;
  private pane: HTMLElement;
  private player = new Player();
  private reader: Reader;
  private performer: Performer;

  private queue: Queue = { new: [], ready: [], waiting: [] };
  private skippedCount = 0;
  private showSkipped = false;
  private wide = false;
  private tab: Section = "new";
  private selected = "";
  /** Where the selected item was, to pick its neighbour if it leaves the queue. */
  private place: { section: Section; index: number } = { section: "ready", index: 0 };
  /** An item to return to once Obsidian has noticed that it is back. */
  private wanted = "";
  private drawnList = "";
  private drawnRows = { tab: "", rows: "" };
  private settling = 0;
  private started = false;
  /** Something changed while this tab was hidden. */
  private outdated = false;

  constructor(app: App, controller: QueryController, parent: HTMLElement) {
    super(controller);
    this.app = app;
    this.root = parent.createDiv({ cls: "exq" });
    this.tabs = this.root.createDiv({ cls: "exq-tabs", attr: { role: "tablist" } });
    this.pager = this.root.createDiv({ cls: "exq-pager" });
    this.list = this.root.createDiv({ cls: "exq-list" });
    this.pane = this.root.createDiv({ cls: "exq-pane" });
    this.reader = new Reader(app, this, this.player, this, this.pane);
    this.performer = new Performer({
      read: async (path) => { const f = this.file(path); return f ? this.app.vault.read(f) : null; },
      update: async (path, fn) => {
        const f = this.file(path);
        if (!f) throw new Error("The note is gone");
        await this.app.fileManager.processFrontMatter(f, fn);
      },
    }, () => new Date());
  }

  onload(): void { this.start(); }

  onDataUpdated(): void {
    this.start();
    this.rebuild();
  }

  /** Runs once, from whichever of the two calls above Obsidian makes first. */
  private start(): void {
    if (this.started) return;
    this.started = true;
    const observer = new ResizeObserver(() => {
      if (this.root.clientWidth && (this.outdated || this.isWide() !== this.wide)) this.draw();
    });
    observer.observe(this.root);
    this.register(() => observer.disconnect());
    this.register(() => { this.player.dispose(); this.root.remove(); });
    // Items can become stuck without any note changing.
    this.registerInterval(window.setInterval(() => this.rebuild(), 60_000));
    // The open note's text can change, and its audio can arrive, without a property change.
    const redraw = (f: { path: string }) => { if (f.path === this.selected || f.path.startsWith("90-Attachments/")) this.draw(); };
    this.registerEvent(this.app.vault.on("modify", redraw));
    this.registerEvent(this.app.metadataCache.on("changed", redraw));
    this.registerEvent(this.app.vault.on("create", redraw));
    this.registerEvent(this.app.vault.on("delete", redraw));
  }

  open(item: QueueItem): void {
    const file = this.file(item.path);
    if (file) void this.app.workspace.getLeaf("tab").openFile(file);
  }

  async act(item: QueueItem, action: ActionId, shownDigest?: string): Promise<void> {
    if (action === "open-video") return this.openVideo(item);
    const neighbours = this.queue[item.section];
    const at = neighbours.findIndex((i) => i.path === item.path);
    const next = neighbours[at + 1] ?? neighbours[at - 1];
    try {
      const result = await this.performer.run(item.path, action, shownDigest);
      if (result === "busy") return;
      if (result === "done") {
        const wasOpen = item.path === this.selected;
        if (wasOpen && next) this.selected = next.path;
        this.confirm(item, action, wasOpen);
      } else {
        new Notice("This item changed. Showing the latest version.");
      }
      this.rebuild();
    } catch (e) {
      new Notice(`Could not save: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  private confirm(item: QueueItem, action: ActionId, wasOpen: boolean): void {
    if (action !== "skip" && action !== "mark-reviewed") {
      if (DONE[action]) new Notice(DONE[action]);
      return;
    }
    const notice = new Notice(createFragment((f) => {
      f.createSpan({ text: action === "skip" ? "Skipped" : "Marked as reviewed" });
      f.createEl("button", { cls: "exq-undo", text: "Undo" }).onclick = async () => {
        notice.hide();
        try {
          if ((await this.performer.undoReview(item.path)) !== "done") new Notice("This item changed, so there was nothing to undo.");
          else if (wasOpen) this.wanted = item.path;
          this.rebuild();
        } catch (e) {
          new Notice(`Could not undo: ${e instanceof Error ? e.message : String(e)}`);
        }
      };
    }), 8000);
  }

  private openVideo(item: QueueItem): void {
    const url = text(this.properties(item.path).url);
    if (url.startsWith("https://www.youtube.com/")) window.open(url);
    else new Notice("This note has no YouTube link.");
  }

  private file(path: string): TFile | null {
    const f = this.app.vault.getAbstractFileByPath(path);
    return f instanceof TFile ? f : null;
  }

  private properties(path: string): Record<string, unknown> {
    const f = this.file(path);
    return (f && this.app.metadataCache.getFileCache(f)?.frontmatter) || {};
  }

  private isWide(): boolean { return this.root.clientWidth >= WIDE; }

  private rebuild(): void {
    const notes: Note[] = (this.data?.data ?? []).map((e) => ({ path: e.file.path, fm: this.properties(e.file.path) }));
    const all = buildQueue(notes, Date.now(), true);
    this.skippedCount = all.new.filter((i) => i.state === "skipped").length;
    this.queue = this.showSkipped ? all : { ...all, new: all.new.filter((i) => i.state !== "skipped") };
    this.draw();
  }

  /** Opens an item because the person chose it. */
  private select(path: string): void {
    this.selected = path;
    this.wanted = "";
    this.draw();
  }

  private draw(): void {
    // A hidden tab has no width. Drawing it as a phone would lose the open item.
    this.outdated = this.root.clientWidth === 0;
    if (this.outdated) return;
    const wide = this.isWide();
    if (this.wide && !wide) {
      this.tab = SECTIONS.find((s) => this.queue[s].some((i) => i.path === this.selected)) ?? this.tab;
    }
    const current = this.current(wide);
    this.wide = wide;
    this.reader.setWide(wide);
    this.root.toggleClass("is-wide", wide);
    const reading = wide || (this.tab === "ready" && this.queue.ready.length > 0);
    this.tabs.hidden = wide;
    this.pager.hidden = wide || !reading;
    this.list.hidden = !wide && reading;
    this.pane.hidden = !reading;
    if (!wide) { this.drawTabs(); this.drawPager(); }
    this.drawList(current);
    if (reading && current) void this.reader.show(current);
    else this.reader.clear(wide ? "Nothing to review" : "");
  }

  /** The item to read. Stays put when a sync adds newer ones. */
  private current(wide: boolean): QueueItem | undefined {
    const pool = wide ? SECTIONS.flatMap((s) => this.queue[s]) : this.queue.ready;
    if (this.wanted && pool.some((i) => i.path === this.wanted)) {
      this.selected = this.wanted;
      this.wanted = "";
    }
    let item = pool.find((i) => i.path === this.selected);
    if (!item) {
      const same = wide ? this.queue[this.place.section] : this.queue.ready;
      item = same[Math.min(this.place.index, same.length - 1)] ?? this.queue.ready[0] ?? pool[0];
    }
    if (!item || (!wide && this.tab !== "ready")) return item;
    this.selected = item.path;
    this.place = { section: item.section, index: this.queue[item.section].indexOf(item) };
    return item;
  }

  private drawTabs(): void {
    const signature = JSON.stringify([this.tab, SECTIONS.map((s) => this.queue[s].length)]);
    if (this.tabs.dataset.drawn === signature) return;
    this.tabs.dataset.drawn = signature;
    this.tabs.empty();
    for (const s of SECTIONS) {
      const b = this.tabs.createEl("button", { cls: "exq-tab", attr: { role: "tab", "aria-selected": String(s === this.tab) } });
      b.createSpan({ text: SECTION_NAME[s] });
      b.createSpan({ cls: "exq-count", text: String(this.queue[s].length) });
      b.onclick = () => { this.tab = s; this.list.scrollTop = 0; this.draw(); };
    }
  }

  private drawPager(): void {
    const items = this.queue.ready, at = Math.max(0, items.findIndex((i) => i.path === this.selected));
    this.pager.empty();
    const step = (icon: string, label: string, by: number) => {
      const b = this.pager.createEl("button", { cls: "clickable-icon exq-step", attr: { "aria-label": label } });
      setIcon(b, icon);
      b.disabled = !items[at + by];
      b.onclick = () => this.select(items[at + by]!.path);
    };
    step("chevron-left", "Previous", -1);
    this.pager.createSpan({ text: `${at + 1} of ${items.length}` });
    step("chevron-right", "Next", 1);
  }

  private drawList(current: QueueItem | undefined): void {
    const sections = this.wide ? SECTIONS : [this.tab];
    // An unchanged list is left alone, so a tap or the keyboard focus is not lost.
    const signature = JSON.stringify([sections, sections.map((s) => this.queue[s]), this.wide && current?.path, this.showSkipped, this.skippedCount]);
    if (signature === this.drawnList) return;
    this.drawnList = signature;
    this.settleRows(sections.join(), JSON.stringify(sections.map((s) => this.queue[s])));
    const scroll = this.list.scrollTop;
    this.list.empty();
    for (const s of sections) {
      const items = this.queue[s];
      if (this.wide) {
        const head = this.list.createDiv({ cls: "exq-head" });
        head.createSpan({ text: s === "new" ? "New videos" : SECTION_NAME[s] });
        head.createSpan({ cls: "exq-count", text: String(items.length) });
      }
      if (!items.length) this.list.createDiv({ cls: this.wide ? "exq-none" : "exq-empty", text: EMPTY[s] });
      for (const item of items) this.drawRow(item, this.wide && item.path === current?.path);
      if (s === "new" && this.skippedCount) this.drawSkippedToggle();
    }
    this.list.scrollTop = scroll;
  }

  private settleRows(tab: string, rows: string): void {
    const moved = this.drawnRows.tab === tab && this.drawnRows.rows !== rows;
    this.drawnRows = { tab, rows };
    if (!moved) return;
    this.list.addClass("is-settling");
    window.clearTimeout(this.settling);
    this.settling = window.setTimeout(() => this.list.toggleClass("is-settling", false), SETTLE_MS);
  }

  private drawRow(item: QueueItem, active: boolean): void {
    const row = this.list.createDiv({ cls: "exq-row" });
    row.toggleClass("is-active", active);
    const main = row.createEl("button", { cls: "exq-main" });
    if (active) main.setAttribute("aria-current", "true");
    if (item.kind === "video") this.drawThumbnail(main, item);
    const about = main.createDiv({ cls: "exq-about" });
    about.createDiv({ cls: "exq-title", text: item.title });
    drawSubtitle(about, item);
    if (item.section !== "ready") for (const line of notesFor(item)) about.createDiv({ cls: "exq-line", text: line });
    main.onclick = () => {
      if (!this.wide) return this.open(item);
      this.select(item.path);
    };
    // Ready items are acted on from the reading pane, after their text has been shown.
    if (item.section !== "ready" && item.actions.length) {
      drawActions(row.createDiv({ cls: "exq-actions" }), item, (a) => this.act(item, a), false);
    }
  }

  /** Without a connection the picture is left out and its space stays, so the rows keep their shape. */
  private drawThumbnail(parent: HTMLElement, item: QueueItem): void {
    const box = parent.createDiv({ cls: "exq-thumb" }), src = thumbnail(item);
    if (src) {
      const img = box.createEl("img", { attr: { alt: "", loading: "lazy", referrerpolicy: "no-referrer", src } });
      img.onerror = () => img.remove();
    }
    if (item.length) box.createSpan({ cls: "exq-length", text: item.length });
  }

  private drawSkippedToggle(): void {
    const label = this.list.createEl("label", { cls: "exq-toggle" });
    const box = label.createEl("input", { type: "checkbox" });
    box.checked = this.showSkipped;
    label.createSpan({ text: `Show skipped (${this.skippedCount})` });
    box.onchange = () => { this.showSkipped = box.checked; this.rebuild(); };
  }
}
