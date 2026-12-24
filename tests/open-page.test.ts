/// <reference types="vite/client" />
import { expect, test } from "vitest";
import html from "../docs/open/index.html?raw";

const script = html.match(/<script>([\s\S]*)<\/script>/)![1]!;

/** Runs the page's own script and returns where it sends the browser. */
function visit(hash: string) {
  const link = { href: "", hidden: true }, text = { textContent: "" };
  const location = { hash, href: "" };
  const document = { getElementById: (id: string) => (id === "open" ? link : text) };
  new Function("location", "document", script)(location, document);
  return { sentTo: location.href, link, text: text.textContent };
}

test("opens the note named after the #", () => {
  const note = "10-YouTube/Kanal A&B/2026-12-24-Café #1 100%-abc";
  const page = visit(`#vault=exodia&file=${encodeURIComponent(note)}`);
  expect(page.sentTo).toBe(`obsidian://open?vault=exodia&file=${encodeURIComponent(note)}`);
  expect(page.link).toEqual({ href: page.sentTo, hidden: false });
});

test.each(["", "#", "#vault=exodia", "#file=a", "#url=https://example.com"])("does nothing for an incomplete link: %s", (hash) => {
  const page = visit(hash);
  expect(page.sentTo).toBe("");
  expect(page.link.hidden).toBe(true);
  expect(page.text).toContain("incomplete");
});

test("can only open Obsidian, and loads nothing else", () => {
  expect(visit("#vault=javascript:alert(1)&file=https://example.com").sentTo).toMatch(/^obsidian:\/\/open\?vault=javascript%3A/);
  expect(html).toContain("default-src 'none'");
  expect(html).not.toMatch(/<(img|link|iframe)|src=/);
});
