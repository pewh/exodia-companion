import type { Outcome } from "./update";

const MINUTES = 30;
interface Failure { code?: string | number | null; killed?: boolean }
export type ExecFile = (program: string, args: string[], options: object, done: (e: Failure | null, out: string, err: string) => void) => unknown;

/** Runs `<program> update <repo> --fetch`, without a shell. */
export function runProgram(execFile: ExecFile, program: string, repo: string): Promise<Outcome> {
  return new Promise((resolve) => {
    execFile(program, ["update", repo, "--fetch"], { timeout: MINUTES * 60_000, maxBuffer: 1 << 20 }, (e, out, err) => resolve(outcome(e, out, err)));
  });
}

export function outcome(e: Failure | null, out: string, err: string): Outcome {
  if (e?.code === "ENOENT" || e?.code === "EACCES")
    return { ok: false, lines: ["The updater was not found, or cannot be started. Check its path in the settings of Exodia Companion."] };
  const lines = `${out}\n${err}`.split("\n").map((line) => line.trim()).filter(Boolean);
  if (e?.killed) lines.push("It took too long and was stopped.");
  if (!lines.length) lines.push(e ? "It stopped without a reason." : "Done.");
  return { ok: !e, lines };
}
