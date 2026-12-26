import { add, addButton } from "../dom";
import type { PickBoard } from "./data";
import { control, type Frame, keepFocus } from "./frame";
import { icon } from "./icons";
import { type PickState, rankOf, winner } from "./pick";

/** A ladder of ranks with the rules on it, and what comes out for each field. */
export function drawPick({ body, next, send, redraw, aside, state, onDraw }: Frame, board: PickBoard): void {
  const now = () => state() as PickState, columns = Object.entries(board.fields), inputs = Object.entries(board.inputs ?? {});
  const does = (what: "add" | "state") => Object.keys(board.actions).filter((name) => board.actions[name]!.does === what);
  const held = () => (Object.hasOwn(now().rules, String(next.rule ?? "")) ? String(next.rule) : "");
  const form = () => Object.fromEntries(inputs.map(([name]) => [name, next[name]!]));

  const card = add(body, "div", "exr-subject"), about = add(card, "div", "exr-subject-name"), results = add(card, "div", "exr-results");
  add(about, "strong", "", board.subject.name);
  for (const [name, value] of Object.entries(board.subject.shows)) {
    const one = add(about, "span", "exr-fact");
    add(one, "span", "exr-small", name);
    add(one, "span", "", value);
  }
  const ladder = add(body, "div", "exr-ladder"), doing = add(body, "div", "exr-doing");
  ladder.style.setProperty("--fields", String(columns.length));

  const chosen = add(doing, "div", "exr-acts is-held");
  for (const [name, input] of inputs) {
    next[name] ??= input.start;
    onDraw(control(doing, input, () => next[name]!, (v) => { next[name] = v; aside(); }));
  }
  const row = add(doing, "div", "exr-acts");
  for (const name of does("add")) addButton(row, "exr-act", name, () => {
    const before = now().made;
    send({ do: name, ...form() });
    // The new rule is held, because the next step is often about it.
    if (now().made > before) { next.rule = Object.keys(now().rules).at(-1)!; redraw(); }
  });

  function paintResults(): void {
    results.replaceChildren();
    for (const [field, { say }] of columns) {
      const best = winner(board, now(), field), value = best && String(now().rules[best.rule]!.sets[field]), one = add(results, "div", `exr-result${best ? "" : " is-none"}`);
      one.dataset.result = field;
      one.setAttribute("role", "img");
      one.setAttribute("aria-label", best ? `${say}: ${value}, from ${best.rule}` : `${say}: No rule`);
      add(one, "span", "exr-small", say);
      add(one, "strong", "", value ?? "No rule");
      if (best) add(one, "span", "exr-small", `from ${best.rule}`);
    }
  }

  function paintLadder(): void {
    ladder.replaceChildren();
    add(ladder, "span", "exr-small", "Best first");
    for (const [, { say }] of columns) add(ladder, "span", "exr-small is-field", say);
    board.ranks.forEach(({ say }, rank) => {
      const on = Object.entries(now().rules).filter(([, r]) => rankOf(board, r) === rank), step = add(ladder, "div", `exr-rank${on.length ? "" : " is-empty"}`);
      step.dataset.rank = String(rank);
      const name = add(step, "div", "exr-rank-name");
      add(name, "span", "exr-small", String(rank + 1));
      add(name, "span", "", say);
      for (const [field, { say: what }] of columns) {
        const cell = add(step, "div", "exr-cell"), best = winner(board, now(), field)?.rule;
        for (const [id, rule] of on) if (Object.hasOwn(rule.sets, field)) {
          const { say: word, wins } = board.states[rule.state]!, top = id === best;
          const button = addButton(cell, `exr-rule${top ? " is-best" : wins ? "" : " is-out"}`, "", () => { next.rule = held() === id ? "" : id; redraw(); });
          button.dataset.rule = id;
          button.dataset.field = field;
          button.setAttribute("aria-label", [id, `${what} ${rule.sets[field]}`, ...(top ? ["wins"] : wins ? [] : [word])].join(", "));
          button.setAttribute("aria-pressed", String(held() === id));
          if (top) icon(button, "star");
          add(button, "strong", "", String(rule.sets[field]));
          add(button, "span", "exr-small", top ? `${id} wins` : wins ? id : `${id} ${word}`);
        }
      }
    });
  }

  function paintHeld(): void {
    chosen.replaceChildren();
    const id = held();
    if (!id) { add(chosen, "span", "exr-small", "Tap a rule to change it, or make a new one"); return; }
    const rule = now().rules[id]!;
    add(chosen, "strong", "", id);
    add(chosen, "span", "exr-small", `${board.ranks[rankOf(board, rule)]!.say}. ${board.states[rule.state]!.say}`);
    for (const name of does("state")) addButton(chosen, "exr-act", name, () => send({ do: name, ...form(), rule: id }));
  }

  onDraw(() => keepFocus([ladder, chosen], () => { paintResults(); paintLadder(); paintHeld(); }, (had, buttons) => buttons.find((b) => had.dataset.rule && b.dataset.rule === had.dataset.rule && b.dataset.field === had.dataset.field)));
}
