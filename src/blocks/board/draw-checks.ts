import { add } from "../dom";
import { lamps } from "./checks";
import type { ChecksBoard, SumsBoard } from "./data";
import { control, type Frame } from "./frame";
import { icon } from "./icons";
import { type Facts, holds } from "./rules";

/** A control for each input. `facts` is what an input that is only sometimes there looks at. */
export function drawInputs({ body, send, state, onDraw }: Frame, board: ChecksBoard | SumsBoard, facts = () => state() as Facts): void {
  const inputs = add(body, "div", "exr-inputs");
  for (const [name, input] of Object.entries(board.inputs)) {
    const place = add(inputs, "div"), paint = control(place, input, () => (state() as Facts)[name]!, (v, slid) => send({ [name]: v }, slid));
    onDraw(() => { place.hidden = !!input.when && !holds(input.when, facts()); paint(); });
  }
}

/** Every check as a lamp, in the order they are made. */
export function drawLamps({ body, flag, onDraw }: Frame, board: ChecksBoard | SumsBoard, facts: () => Facts): void {
  const row = add(body, "ol", "exr-lamps");
  onDraw(() => {
    row.replaceChildren();
    for (const { say, is } of lamps(board, facts(), flag())) {
      const lamp = add(row, "li", `exr-lamp is-${is.replace(" ", "-")}`);
      lamp.setAttribute("aria-label", `${say}: ${is}`);
      icon(lamp, is === "passed" ? "yes" : is === "failed" ? "no" : "wait");
      add(lamp, "span", "", say);
    }
  });
}

/** Inputs on one side, and on the other every check. */
export function drawChecks(made: Frame, board: ChecksBoard): void {
  made.body.classList.add("exr-checks");
  drawInputs(made, board);
  drawLamps(made, board, () => made.state() as Facts);
}
