import type { Board } from "./data";
import { readBoard } from "./data";
import { drawChecks } from "./draw-checks";
import { drawCover } from "./draw-cover";
import { drawDays } from "./draw-days";
import { drawMap } from "./draw-map";
import { drawPath } from "./draw-path";
import { drawPick } from "./draw-pick";
import { drawPlaces } from "./draw-places";
import { drawSums } from "./draw-sums";
import { frame } from "./frame";

/** Draws a board. The returned function stops it from following what happens on the note. `fail` is called when it breaks later. */
export function drawBoard(parent: HTMLElement, data: unknown, page: string, fail: (why: unknown) => void): () => void {
  const board: Board = readBoard(data);
  const made = frame(parent, board, page, fail);
  if (board.kind === "checks") drawChecks(made, board);
  else if (board.kind === "sums") drawSums(made, board);
  else if (board.kind === "path") drawPath(made, board);
  else if (board.kind === "places") drawPlaces(made, board);
  else if (board.kind === "days") drawDays(made, board);
  else if (board.kind === "cover") drawCover(made, board);
  else if (board.kind === "pick") drawPick(made, board);
  else drawMap(made, board);
  return made.start();
}
