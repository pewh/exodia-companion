// @vitest-environment happy-dom
import { MarkdownRenderer } from "obsidian";
import { afterEach, describe, expect, test, vi } from "vitest";
import { FakeAudio, session, setup } from "./fake-app";
import { draft, video } from "./helpers";

afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
const PHONE = 390, DESKTOP = 1200;
const D = (n: string, day: string, fm = {}, body = `# Draft: ${n}\n\nText of ${n}`) =>
  ({ ...draft({ title: n, repo_id: `r/${n}`, created_at: `2026-12-${day}T00:00:00Z`, ...fm }, n), body });
const V = (n: string, day: string, fm = {}, body?: string) =>
  ({ ...video({ title: n, published: `2026-12-${day}T00:00:00Z`, ...fm }, `10-YouTube/C/${n}.md`), body });
const done = { summary_status: "done", audio: "none" };
const withAudio = (f: string) => ({ summary_status: "done", audio: "ready", audio_file: `90-Attachments/tts/${f}.mp3` });
const file = (f: string) => `90-Attachments/tts/${f}.mp3`;
const approved = (q: ReturnType<typeof setup>) => [...q.saved.values()].filter((f) => f.status === "approved").length;

describe("nothing is approved unread", () => {
  test("a double tap on Approve approves one draft", async () => {
    const q = setup([D("one", "20"), D("two", "19")], PHONE);
    q.tab(1); await q.wait(1000);
    q.button("Approve")!.click(); await q.wait(200);
    expect(q.title()).toBe("two");
    q.button("Approve")!.click(); await q.wait(200);
    expect(approved(q)).toBe(1);
    await q.wait(600);
    q.button("Approve")!.click(); await q.wait(200);
    expect(approved(q)).toBe(2);
  });
  test("a double tap does not approve a draft that was just unblocked", async () => {
    const same = { repo_id: "r/same" };
    const q = setup([D("newer", "20", same), D("older", "19", same)], DESKTOP);
    q.select("older"); await q.wait(1000);
    q.button("Approve")!.click(); await q.wait(200);
    q.button("Approve")?.click(); await q.wait(200);
    expect(approved(q)).toBe(1);
  });
  test("Approve waits for the text", async () => {
    let finish = () => {};
    vi.spyOn(MarkdownRenderer, "render").mockImplementation(() => new Promise<void>((r) => { finish = r; }));
    const q = setup([D("one", "20")], PHONE);
    q.tab(1); await q.wait(3000);
    expect(q.button("Approve")!.disabled).toBe(true);
    q.update(); await q.wait(10);
    finish(); await q.wait(600);
    expect(q.button("Approve")!.disabled).toBe(false);
  });
  test("a draft that cannot be shown cannot be approved", async () => {
    vi.spyOn(MarkdownRenderer, "render").mockRejectedValue(new Error("no"));
    const q = setup([D("one", "20")], PHONE);
    q.tab(1); await q.wait(3000);
    expect(q.button("Approve")!.disabled).toBe(true);
    expect(q.$(".exq-body")!.textContent).toContain("could not be shown");
    expect(q.button("Open note")!.disabled).toBe(false);
  });
  test("a draft that changes while open says so", async () => {
    const q = setup([D("one", "20")], PHONE);
    q.tab(1); await q.wait(1000);
    q.bodies.set(D("one", "20").path, "# Draft: one\n\nOther text"); q.update(); await q.wait(60);
    expect(q.button("Approve")!.disabled).toBe(true);
    expect(q.$(".exq-read")!.textContent).toContain("changed while it was open");
    await q.wait(600);
    expect(q.button("Approve")!.disabled).toBe(false);
  });
  test("on desktop the buttons come after the text, on a phone they stay in view", async () => {
    const q = setup([D("one", "20")], DESKTOP);
    await q.wait(1000);
    expect(q.$(".exq-read")!.contains(q.button("Approve")!)).toBe(true);
    q.resize(PHONE); await q.wait(100);
    expect(q.$(".exq-read")!.contains(q.button("Approve")!)).toBe(false);
  });
  test.each(["before %%secret%% after", "a <!-- secret --> b", "[//]: # (secret)", "> [!note]- Folded\n> secret", "<div hidden>secret</div>"])(
    "hidden text is shown: %s", async (md) => {
      const q = setup([D("one", "20", {}, md)], PHONE);
      q.tab(1); await q.wait(1000);
      expect(q.$(".exq-body pre")!.textContent).toBe(md);
      expect(q.$(".exq-body")!.textContent).toContain("plain text");
    });
});

describe("audio never plays without controls", () => {
  const start = async (fm = {}) => {
    const q = setup([V("a", "20", { ...withAudio("a"), ...fm }), V("b", "19", done)], PHONE, [file("a"), file("a2")]);
    q.tab(1); await q.wait(1000);
    q.button("Play")!.click(); await q.wait(10);
    expect(FakeAudio.last.paused).toBe(false);
    return q;
  };
  test("another note syncing does not stop it", async () => {
    const q = await start(); q.update(); await q.wait(100);
    expect(FakeAudio.last.paused).toBe(false);
  });
  // Obsidian has no properties for a note for a few milliseconds after it changes on disk.
  test("the playing note syncing does not stop it, and new text still shows", async () => {
    const q = await start(), note = "10-YouTube/C/a.md", fm = q.cache.get(note)!;
    q.cache.delete(note); q.bodies.set(note, "## Summary\n\nEdited elsewhere\n"); q.fire("modify", note); await q.wait(5);
    expect(FakeAudio.last.paused).toBe(false);
    q.cache.set(note, fm); q.fire("changed", note); await q.wait(100);
    expect(FakeAudio.last.paused).toBe(false);
    expect(q.button("Pause")).toBeDefined();
    expect(q.$(".exq-pane")!.textContent).toContain("Edited elsewhere");
  });
  test("headset buttons stop working after moving on", async () => {
    const q = await start();
    q.button("Next", ".exq-pager")!.click(); await q.wait(100);
    expect(FakeAudio.last.paused).toBe(true);
    session.handlers.play?.();
    expect(FakeAudio.last.paused).toBe(true);
    expect(session.metadata).toBeNull();
  });
  test("the file disappears", async () => {
    const q = await start(); q.all.delete(file("a")); q.update(); await q.wait(100);
    expect(q.$(".exq-pane")!.textContent).toContain("Audio not on this device yet");
    expect(FakeAudio.last.paused).toBe(true);
  });
  test("a changed audio file is loaded", async () => {
    const q = await start();
    Object.assign(q.cache.get("10-YouTube/C/a.md")!, withAudio("a2")); q.update(); await q.wait(100);
    expect(FakeAudio.last.src).toBe(`app://${file("a2")}`);
  });
  test("a file that failed is tried again when it is replaced", async () => {
    const q = await start();
    FakeAudio.last.error = {}; FakeAudio.last.src = "stale";
    (q.all.get(file("a")) as any).stat = { mtime: 2 }; q.fire("modify", file("a")); await q.wait(100);
    expect(FakeAudio.last.src).toBe(`app://${file("a")}`);
  });
});

describe("keeping your place", () => {
  test("a double tap on Skip skips one video", async () => {
    const q = setup([V("one", "20"), V("two", "19"), V("three", "18")], PHONE);
    await q.wait(1000);
    q.button("Skip", ".exq-list")!.click(); await q.wait(120);
    expect(q.row("one")).toBeUndefined();
    expect(q.$(".exq-list")!.classList.contains("is-settling")).toBe(true);
    await q.wait(500);
    expect(q.$(".exq-list")!.classList.contains("is-settling")).toBe(false);
  });
  test("switching tabs does not pause taps", async () => {
    const q = setup([V("one", "20"), D("two", "19")], PHONE);
    await q.wait(100); q.tab(2); await q.wait(10); q.tab(0); await q.wait(10);
    expect(q.$(".exq-list")!.classList.contains("is-settling")).toBe(false);
  });
  test("a hidden desktop tab keeps the open item", async () => {
    const q = setup([V("new one", "20"), V("ready one", "19", done)], DESKTOP);
    q.select("new one"); await q.wait(1000);
    q.resize(0); q.update(); await q.wait(60_000); q.resize(DESKTOP); await q.wait(100);
    expect(q.title()).toBe("new one");
  });
  test("changes made while hidden appear on return", async () => {
    const q = setup([V("one", "20")], DESKTOP);
    await q.wait(100); q.resize(0);
    q.cache.get("10-YouTube/C/one.md")!.title = "renamed"; q.update(); q.resize(DESKTOP); await q.wait(100);
    expect(q.row("renamed")).toBeDefined();
  });
  test("undo returns to the item", async () => {
    const q = setup([V("one", "20", done), V("two", "19", done)], DESKTOP);
    q.select("one"); await q.wait(1000);
    q.button("Mark reviewed")!.click(); await q.wait(200);
    expect(q.title()).toBe("two");
    document.querySelector<HTMLElement>(".exq-undo")!.click(); await q.wait(300);
    expect(q.title()).toBe("one");
  });
  test("audio arriving does not redraw the text", async () => {
    const q = setup([V("a", "20", withAudio("a"))], PHONE);
    q.tab(1); await q.wait(1000);
    const text = q.$(".exq-body")!.firstChild;
    q.all.set(file("a"), Object.assign(Object.create(Object.getPrototypeOf(q.all.get("10-YouTube/C/a.md")!)), { path: file("a"), stat: { mtime: 1 } }));
    q.fire("create", file("a")); await q.wait(100);
    expect(q.button("Play")).toBeDefined();
    expect(q.$(".exq-body")!.firstChild).toBe(text);
  });
  test("narrowing the window shows the tab of the open item", async () => {
    const q = setup([V("new one", "20"), V("ready one", "19", done)], DESKTOP);
    q.select("new one"); await q.wait(100);
    q.resize(PHONE); await q.wait(100);
    expect(q.$(".exq-tab[aria-selected=true]")!.textContent).toContain("New");
  });
});

describe("thumbnail and length", () => {
  const src = (q: ReturnType<typeof setup>, t: string) => q.row(t)!.querySelector("img")?.getAttribute("src");
  test("a video shows both, and a draft shows no picture", () => {
    const q = setup([V("clip", "20", { video_id: "7S6MZ_kKdJ4", duration: "2h 16m" }), D("plan", "19")], DESKTOP);
    expect(src(q, "clip")).toBe("https://i.ytimg.com/vi/7S6MZ_kKdJ4/mqdefault.jpg");
    expect(q.row("clip")!.querySelector(".exq-thumb")!.textContent).toBe("2h 16m");
    expect(q.row("plan")!.querySelector(".exq-thumb")).toBeNull();
  });
  test("the length is also shown while reading on a phone", async () => {
    const q = setup([V("clip", "20", { ...done, duration: "12m" })], PHONE);
    q.tab(1); await q.wait(600);
    expect(q.$(".exq-pane .exq-sub")!.textContent).toContain("12m");
  });
  test("a picture that cannot load leaves its space and the length", () => {
    const q = setup([V("clip", "20", { video_id: "7S6MZ_kKdJ4", duration: "12m" })], PHONE);
    q.row("clip")!.querySelector("img")!.dispatchEvent(new Event("error"));
    expect(q.row("clip")!.querySelector("img")).toBeNull();
    expect(q.row("clip")!.querySelector(".exq-thumb")!.textContent).toBe("12m");
  });
  test("an odd video ID is not put in an address", () => {
    const q = setup([V("clip", "20", { video_id: "../x?y=1234" })], PHONE);
    expect(src(q, "clip")).toBeUndefined();
  });
});
