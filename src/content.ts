import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex } from "@noble/hashes/utils.js";

const PLACEHOLDER = "_Not summarized yet._";

/** Text after the frontmatter, with LF line endings. */
export function bodyOf(text: string): string {
  return text.replace(/\r\n/g, "\n").replace(/^---\n(?:[\s\S]*?\n)?---(?:\n|$)/, "");
}

/**
 * SHA-256 of the body. The Mac computes the same value in Python, so the rule is fixed:
 * strip only spaces, tabs and newlines from the ends. fixtures/digest.json covers both sides.
 * Uses a library because `crypto.subtle` is missing in some web views.
 */
export function bodyDigest(text: string): string {
  const body = bodyOf(text).replace(/^[ \t\n]+/, "").replace(/[ \t\n]+$/, "");
  return bytesToHex(sha256(new TextEncoder().encode(body)));
}

/** The Summary section, or "" when there is none yet. */
export function summaryOf(text: string): string {
  const lines = bodyOf(text).split("\n");
  const isSummary = (l: string) => /^## Summary\s*$/.test(l);
  let start = lines.findIndex(isSummary);
  if (start < 0) return "";
  // Older summaries can repeat the heading, leaving the first section empty.
  for (let i = start + 1; i < lines.length && (lines[i]!.trim() === "" || isSummary(lines[i]!)); i++) start = i;
  // A summary can have level-two headings of its own, so only the note's next sections end it.
  let end = lines.findIndex((l, i) => i > start && /^## (Audio|Audio Script.*|Transcript)\s*$/.test(l));
  if (end < 0) end = lines.length;
  const summary = lines.slice(start + 1, end).join("\n").trim();
  return summary === PLACEHOLDER ? "" : summary;
}
