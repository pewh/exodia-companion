import { add } from "../dom";
import type { Sum, SumsBoard } from "./data";
import { drawInputs, drawLamps } from "./draw-checks";
import type { Frame } from "./frame";
import { icon } from "./icons";
import { ask, type Facts, holds, spell } from "./rules";
import { amount, climbed, missing, reached, workOut } from "./sums";

/** Inputs and checks as on a checks board, and below them the sum: a line for each step, and the rungs of each ladder. */
export function drawSums(made: Frame, board: SumsBoard): void {
  const { body, state, flag, onDraw } = made, facts = () => workOut(board, state() as Facts);
  body.classList.add("exr-checks");
  drawInputs(made, board, facts);
  // Without checks the sum has their place, beside the inputs.
  const checked = Object.keys(board.refusals).length > 0;
  if (checked) drawLamps(made, board, facts);
  else body.classList.add("is-beside");
  const sum = add(body, "div", checked ? "exr-sum" : "exr-sum is-beside");
  onDraw(() => {
    const now = facts();
    sum.replaceChildren();
    if (!reached(board, ask(board.refusals, board.asks, now, flag(), false), flag())) return void add(sum, "div", "exr-small", "Not worked out");
    const shown = board.steps.filter((s) => !s.when || holds(s.when, now));
    for (const step of shown) {
      if (step.say) {
        const line = add(sum, "div", "exr-line");
        // Words stand below their name. Where some of them are bad news, each line has a mark.
        if (step.first?.[0]?.text !== undefined) {
          line.classList.add("is-words");
          if (step.first.some((l) => l.bad)) {
            const bad = !!step.first.find((l) => holds(l.when, now))!.bad;
            line.classList.add("is-marked");
            line.classList.toggle("is-changed", bad);
            icon(line, bad ? "no" : "yes");
          }
        }
        add(line, "span", "exr-say", step.say);
        add(line, "strong", "", `${spell(now[step.name]!)} ${step.unit ?? ""}`.trim());
      }
      if (step.ladder) drawLadder(sum, step, now, shown);
    }
  });
}

/** What a rung gives is shown for the sums over this ladder that are there now. */
function drawLadder(parent: HTMLElement, ladder: Sum, facts: Facts, shown: Sum[]): void {
  const list = add(parent, "ol", "exr-rungs"), count = climbed(ladder, facts);
  // Once for each name, also if two sums use it.
  const gives = new Map<string, string>();
  for (const { adds, highest, unit } of shown) {
    const [from, what] = adds ?? highest ?? [];
    if (from === ladder.name && what) gives.set(what, unit && unit !== what ? ` ${unit}` : gives.get(what) ?? "");
  }
  ladder.ladder!.forEach((rung, i) => {
    const is = i < count ? "reached" : i === count ? "next" : "not yet", row = add(list, "li", `exr-rung is-${is.replace(" ", "-")}`);
    icon(row, i < count ? "yes" : "wait");
    add(row, "strong", "", rung.name);
    add(row, "span", "", `from ${Object.entries(rung.at).map(([name, from]) => `${spell(amount(facts, from))} ${name}`).join(", ")}`);
    add(row, "span", "", [...gives].map(([what, unit]) => `${what} ${spell(rung.gives?.[what] ?? 0)}${unit}`).join(", "));
    add(row, "span", "exr-small", is);
    if (is !== "next") return;
    const more = Object.keys(rung.at).map((name) => ({ name, left: Number(facts[missing(name)]) })).filter(({ left }) => left > 0);
    add(row, "span", "exr-left", more.map(({ name, left }) => `${spell(left)} more ${left === 1 ? name.replace(/s$/, "") : name}`).join(", "));
  });
}
