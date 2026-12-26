import type { AnyBoard, Note } from "./data";
import { type Asks, askName, type ByFlag, checkWhen, type Facts, fill, type Known, look, side, type Value, type When } from "./rules";

export type Fields = Record<string, unknown>;
export const isFields = (v: unknown): v is Fields => !!v && typeof v === "object" && !Array.isArray(v);
export const isValue = (v: unknown): v is Value => ["string", "number", "boolean"].includes(typeof v);

/** An object with no other fields than these. */
export function fields(v: unknown, where: string, known?: string): Fields {
  if (!isFields(v)) throw new Error(`${where} is not a list of fields`);
  const names = known?.split(" ");
  for (const name of Object.keys(v)) if (names && !names.includes(name)) throw new Error(`${where} has an unknown field "${name}"`);
  return v;
}
export function list(v: unknown, where: string): unknown[] {
  if (v === undefined) return [];
  if (!Array.isArray(v)) throw new Error(`${where} is not a list`);
  return v;
}
export function text(from: Fields, name: string, where: string): string {
  if (typeof from[name] !== "string" || !from[name].trim()) throw new Error(`${where} has no ${name}`);
  return from[name];
}
/** A field that may be left out. YAML 1.2 reads `no` as a text, and a text counts as yes. */
export function truth(from: Fields, name: string, where: string): void {
  if (from[name] !== undefined && typeof from[name] !== "boolean") throw new Error(`${where}: ${name} is not true or false`);
}
/** Like `list`, for a part that a board cannot do without. */
export function needed(v: unknown, name: string): unknown[] {
  if (v === undefined) throw new Error(`This board has no ${name}`);
  return list(v, `The part ${name}`);
}
export function whole(v: unknown, where: string, min = 0, max = Infinity): void {
  if (!Number.isInteger(v) || Number(v) < min || Number(v) > max)
    throw new Error(`${where} is not a whole number${max < Infinity ? ` from ${min} to ${max}` : min ? ` of ${min} or more` : ""}`);
}
export const within = (where: string, run: () => void) => {
  try { run(); } catch (e) { throw new Error(`${where}: ${(e as Error).message}`); }
};

/** The names of one checked board, collected while it is read. */
export interface Reading { board: AnyBoard; hasFlag: boolean; asked: Set<string> }

/** Python reads a bare `on` as true, so both forms are caught. */
export function bothSides(v: unknown, where: string, { hasFlag }: Reading): void {
  if (!isFields(v)) return;
  const names = Object.keys(v);
  if (names.some((n) => ["true", "false", "on", "off"].includes(n))) throw new Error(`${where}: Use if-on and if-off`);
  if (!names.includes("if-on") && !names.includes("if-off")) return;
  fields(v, where, "if-on if-off");
  if (!hasFlag) throw new Error("This board has no flag, so if-on and if-off mean nothing");
}

/** Which side of the flag a line is for. */
export function readFlag(v: unknown, { hasFlag }: Reading): void {
  if (v === undefined) return;
  if (v !== "if-on" && v !== "if-off") throw new Error(`A flag is if-on or if-off, not "${v}"`);
  if (!hasFlag) throw new Error("This board has no flag, so if-on and if-off mean nothing");
}

/** Facts from different places may not have the same name: one would hide the other. */
export function once(...names: string[]): void {
  const twice = names.find((name, i) => names.indexOf(name) !== i);
  if (twice) throw new Error(`Two facts are called "${twice}"`);
}

/** Refusals and notes of one action, against the facts it really has. */
export function readAct(act: { asks?: ByFlag<Asks>; notes?: Note[] }, facts: Facts, known: Known, action: string, r: Reading): void {
  const owner = action ? `Action "${action}"` : "This board";
  bothSides(act.asks, owner, r);
  for (const flag of [true, false]) {
    const asks = fields(side(act.asks, flag) ?? {}, owner, "first all");
    if (asks.first && asks.all) throw new Error(`${owner} asks both first and all`);
    for (const line of [...list(asks.first, owner), ...list(asks.all, owner)] as (string | { ask: string })[]) {
      if (typeof line !== "string") text(fields(line, `A line of asks in ${owner}`, "ask stop"), "ask", `A line of asks in ${owner}`);
      const name = askName(line), where = `Refusal "${name}"${action && `, asked by "${action}"`}`;
      within(owner, () => look(r.board.refusals, name, "refusal"));
      r.asked.add(name);
      const refusal = r.board.refusals[name]!, when = side(refusal.when, flag);
      if (!when) continue;
      within(where, () => { checkWhen(fields(when, where) as When, facts, known); checkWhen((r.board.refusals[name]!.only ?? {}) as When, facts, known); });
      for (const part of ["short", "text", "quote"] as const) {
        const say = side(refusal[part], flag);
        if (say === undefined && part === "quote") continue;
        if (typeof say !== "string" || !say) throw new Error(`${where}${action && ","} has no ${part}`);
        within(where, () => fill(say, facts));
      }
    }
  }
  readNotes(act.notes, facts, known, action ? `"${action}"` : "this board", r);
}

export function readNotes(notes: Note[] | undefined, facts: Facts, known: Known, owner: string, r: Reading): void {
  list(notes, `Notes of ${owner}`).forEach((n, i) => {
    const where = `Note ${i + 1} of ${owner}`, note = fields(n, where, "when flag say nothing title src");
    const say = text(note, "say", where);
    truth(note, "nothing", where);
    if (note.title !== undefined) text(note, "title", where);
    within(where, () => { readFlag(note.flag, r); checkWhen(fields(note.when, "when") as When, facts, known); fill(say, facts); if (note.title !== undefined) fill(String(note.title), facts); });
  });
}
