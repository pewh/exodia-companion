// A small vault for screen tests. Like Obsidian, its property cache updates a moment after a save.
import { TFile } from "obsidian";
import { vi } from "vitest";
import { ReviewQueueView } from "../src/view";
import type { Note } from "../src/states";

export class FakeAudio extends EventTarget {
  static last: FakeAudio;
  paused = true; src = ""; currentTime = 0; duration = 180; error: unknown = null; preload = "";
  constructor() { super(); FakeAudio.last = this; }
  async play() { this.paused = false; this.dispatchEvent(new Event("play")); }
  pause() { this.paused = true; this.dispatchEvent(new Event("pause")); }
  load() {}
  removeAttribute() { this.src = ""; }
}
export const session = { metadata: null as unknown, handlers: {} as Record<string, (() => void) | null>,
  setActionHandler(n: string, f: (() => void) | null) { this.handlers[n] = f; } };

export interface Seed extends Note { body?: string }
export function setup(seeds: Seed[], width: number, files: string[] = []) {
  vi.useFakeTimers({ now: new Date("2026-12-23T13:00:00Z") });
  vi.stubGlobal("Audio", FakeAudio);
  vi.stubGlobal("MediaMetadata", class { constructor(public init: unknown) {} });
  Object.defineProperty(navigator, "mediaSession", { value: session, configurable: true });
  session.handlers = {};
  (window as any).notices = [];
  const size = { width };
  Object.defineProperty(HTMLElement.prototype, "clientWidth", { get: () => size.width, configurable: true });
  let resized = () => {};
  vi.stubGlobal("ResizeObserver", class { constructor(cb: () => void) { resized = cb; } observe() {} disconnect() {} });

  const saved = new Map(seeds.map((s) => [s.path, structuredClone(s.fm)]));
  const cache = new Map(seeds.map((s) => [s.path, structuredClone(s.fm)]));
  const bodies = new Map(seeds.map((s) => [s.path, s.body ?? "## Summary\n\nText\n"]));
  const all = new Map([...saved.keys(), ...files].map((p) => [p, new (TFile as any)(p) as TFile]));
  const events: Record<string, ((f: TFile) => void)[]> = {};
  const read = async (f: TFile) => `---\nx: 1\n---\n${bodies.get(f.path)}`;
  const app: any = {
    metadataCache: { getFileCache: (f: TFile) => cache.has(f.path) ? { frontmatter: cache.get(f.path) } : null,
      on: (n: string, cb: (f: TFile) => void) => { (events[n] ??= []).push(cb); return {}; } },
    vault: { read, cachedRead: read, getAbstractFileByPath: (p: string) => all.get(p) ?? null, getResourcePath: (f: TFile) => `app://${f.path}`,
      on: (n: string, cb: (f: TFile) => void) => { (events[n] ??= []).push(cb); return {}; } },
    fileManager: { processFrontMatter: async (f: TFile, fn: (fm: any) => void) => {
      const copy = structuredClone(saved.get(f.path)!); fn(copy); saved.set(f.path, copy);
      setTimeout(() => { cache.set(f.path, structuredClone(copy)); update(); }, 80);
    } },
    workspace: { getLeaf: () => ({ openFile: async () => {} }) },
  };
  document.body.replaceChildren();
  const host = document.body.appendChild(document.createElement("div"));
  const view = new ReviewQueueView(app, {} as any, host) as any;
  const update = () => { view.data = { data: [...cache.keys()].map((p) => ({ file: all.get(p) })) }; view.onDataUpdated(); };
  view.onload();
  update();
  const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);
  const $ = (s: string) => host.querySelector<HTMLElement>(s);
  const button = (label: string, inside = ".exq-pane") =>
    [...host.querySelectorAll<HTMLButtonElement>(`${inside} button`)].find((b) => b.textContent === label || b.getAttribute("aria-label") === label);
  return { view, host, saved, cache, bodies, all, wait, update, $, button,
    title: () => $(".exq-h")?.textContent,
    row: (t: string) => [...host.querySelectorAll<HTMLElement>(".exq-row")].find((r) => r.textContent!.includes(t)),
    tab: (n: number) => (host.querySelectorAll(".exq-tab")[n] as HTMLElement).click(),
    select: (t: string) => ([...host.querySelectorAll(".exq-main")].find((r) => r.textContent!.includes(t)) as HTMLElement).click(),
    resize: (w: number) => { size.width = w; resized(); },
    fire: (n: string, p: string) => events[n]?.forEach((cb) => cb(all.get(p)!)),
    notices: () => (window as any).notices as string[] };
}
