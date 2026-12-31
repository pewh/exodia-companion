// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { TFile } from "obsidian";
import ExodiaCompanion from "../src/main";

const SYNC = "remotely-save:start-sync";
const mp3 = (id: string) => `90-Attachments/tts/${id}.mp3`;
const ready = (id: string) => ({ audio: "ready", audio_file: mp3(id) });
const file = (path: string) => new (TFile as any)(path) as TFile;

/** A vault where notes arrive from another device: `arrive` is what LiveSync does, `download` what Remotely Save does. */
async function start(notes: Record<string, object> = {}, files: string[] = [], layout: (f: () => void) => void = (f) => f()) {
  const cache = new Map(Object.entries(notes));
  const present = new Set(files);
  const changed: ((f: TFile) => void)[] = [];
  const run = vi.fn((_id: string) => true);
  const plugin = new (ExodiaCompanion as any)() as any;
  plugin.registerBasesView = () => true;
  plugin.addCommand = () => {};
  plugin.app = {
    commands: { executeCommandById: run },
    workspace: { onLayoutReady: layout },
    vault: { getMarkdownFiles: () => [...cache.keys()].map(file), getAbstractFileByPath: (p: string) => present.has(p) ? file(p) : null },
    metadataCache: { getFileCache: (f: TFile) => cache.has(f.path) ? { frontmatter: cache.get(f.path) } : null,
      on: (_: string, f: (f: TFile) => void) => { changed.push(f); return {}; } },
  };
  await plugin.onload();
  return { plugin, run,
    arrive: (path: string, fm: object) => { cache.set(path, fm); changed.forEach((f) => f(file(path))); },
    download: (path: string) => present.add(path),
    wait: (seconds: number) => vi.advanceTimersByTimeAsync(seconds * 1000) };
}
beforeEach(() => { vi.useFakeTimers(); (window as any).notices = []; });
afterEach(() => vi.useRealTimers());

describe("audio that is ready but not on this device", () => {
  test("starts Remotely Save soon after the note arrives", async () => {
    const vault = await start();
    vault.arrive("a.md", ready("a"));
    await vault.wait(5);
    expect(vault.run.mock.calls).toEqual([[SYNC]]);
  });

  test("starts nothing when the file is here, or the audio is not ready", async () => {
    const vault = await start({}, [mp3("here")]);
    vault.arrive("a.md", ready("here"));
    vault.arrive("b.md", { audio: "pending", audio_file: mp3("b") });
    vault.arrive("c.md", { audio: "ready" });
    vault.arrive("d.md", {});
    await vault.wait(120);
    expect(vault.run).not.toHaveBeenCalled();
  });

  test("starts one sync for several notes that arrive together", async () => {
    const vault = await start();
    vault.arrive("a.md", ready("a"));
    vault.arrive("b.md", ready("b"));
    await vault.wait(5);
    expect(vault.run).toHaveBeenCalledTimes(1);
  });

  test("looks at the notes that are already there when Obsidian starts", async () => {
    const vault = await start({ "a.md": ready("a"), "b.md": ready("b") });
    await vault.wait(5);
    expect(vault.run).toHaveBeenCalledTimes(1);
  });

  test("tries once more a minute later if the file did not come, and then leaves it", async () => {
    const vault = await start();
    vault.arrive("a.md", ready("a"));
    await vault.wait(70);
    expect(vault.run).toHaveBeenCalledTimes(2);
    vault.arrive("a.md", ready("a"));
    await vault.wait(600);
    expect(vault.run).toHaveBeenCalledTimes(2);
  });

  test("does not try again once the file is here", async () => {
    const vault = await start();
    vault.arrive("a.md", ready("a"));
    await vault.wait(5);
    vault.download(mp3("a"));
    await vault.wait(600);
    expect(vault.run).toHaveBeenCalledTimes(1);
  });

  test("starts a sync again when the audio is made anew after the file was removed", async () => {
    const vault = await start();
    vault.arrive("a.md", { ...ready("a"), audio_generated_at: "2026-12-30T01:00:00+00:00" });
    await vault.wait(120);
    vault.run.mockClear();
    vault.arrive("a.md", { ...ready("a"), audio_generated_at: "2026-12-31T01:00:00+00:00" });
    await vault.wait(5);
    expect(vault.run).toHaveBeenCalledTimes(1);
  });

  test("starts nothing when the plugin was turned off before Obsidian finished starting", async () => {
    let layoutDone = () => {};
    const vault = await start({ "a.md": ready("a") }, [], (f) => { layoutDone = f; });
    vault.plugin.unload();
    layoutDone();
    await vault.wait(600);
    expect(vault.run).not.toHaveBeenCalled();
  });

  test("starts nothing after the plugin is turned off", async () => {
    const vault = await start();
    vault.arrive("a.md", ready("a"));
    vault.plugin.unload();
    await vault.wait(600);
    expect(vault.run).not.toHaveBeenCalled();
  });
});
