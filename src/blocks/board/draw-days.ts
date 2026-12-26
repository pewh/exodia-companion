import { add, addButton } from "../dom";
import type { DaysBoard } from "./data";
import { ahead, type DaysState, NEXT, staysOn } from "./days";
import { choice, type Frame, keepFocus, slider } from "./frame";
import { icon } from "./icons";

/** A lane for each place and a column for each day. Days that are over show what was, the others show the plan. */
export function drawDays({ body, next, send, aside, state, onDraw }: Frame, board: DaysBoard): void {
  const { last, after } = board.month, ids = Object.keys(board.lanes), end = last + 1, columns = `repeat(${end}, minmax(0, 1fr))`;
  const now = () => state() as DaysState, live = () => ahead(now()), dayName = (day: number) => (day === end ? after : `Day ${day}`), low = (s: string) => s[0]!.toLowerCase() + s.slice(1);
  const look = (name: string) => { const { active, after, waits } = board.states[name]!; return active ? "is-on" : after ? "is-after" : waits ? "is-wait" : "is-out"; };

  /** The stay that moves: the chosen one while it lasts, or else the first one of this month. Not remembered, because the reader did not choose it. */
  const from = () => { const stays = live(); return (stays.find((s) => s.in === next.from) ?? stays.find((s) => s.from <= last))?.in ?? ""; };
  next.to ??= ids.find((id) => id !== board.start.find((s) => s.to >= board.month.today)?.in) ?? ids[0]!;
  next.start ??= board.month.today;
  next.end ??= last;
  /** The plan that the reader is making, drawn before it is sent. */
  const plan = (what: object) => { Object.assign(next, what, { ghost: true }); aside(); };

  const legend = add(body, "div", "exr-legend");
  for (const [name, { say }] of Object.entries(board.states)) if (look(name) !== "is-out") {
    const sign = add(legend, "span", "exr-sign");
    add(sign, "span", `exr-swatch ${look(name)}`);
    add(sign, "span", "", say);
  }
  const table = add(body, "div", "exr-lanes"), form = add(body, "div", "exr-doing"), clock = add(body, "div", "exr-clock");

  const which = add(form, "div", "exr-input");
  onDraw(choice(form, "To", ids, () => next.to!, (to) => plan({ to }), (id) => board.lanes[String(id)]!.name));
  onDraw(slider(form, "From day", { min: 1, max: last }, () => Number(next.start), (start) => plan({ start })));
  onDraw(slider(form, "To day", { min: 1, max: last }, () => Number(next.end), (to) => plan({ end: to })));
  const row = add(form, "div", "exr-acts");
  for (const name of Object.keys(board.actions)) addButton(row, "exr-act", name, () => {
    next.ghost = false;
    send({ do: name, from: from(), to: next.to!, start: next.start!, end: next.end! });
  });

  const today = add(clock, "span", "exr-value");
  const pass = (days: number) => {
    // A start that is over by then would only be refused.
    next.start = Math.min(last, Math.max(Number(next.start), now().today + days));
    next.end = Math.max(Number(next.end), Number(next.start));
    next.ghost = false;
    send({ do: NEXT, days });
  };
  const step = addButton(clock, "exr-act is-clock", "", () => pass(1)), jump = addButton(clock, "exr-act is-clock", "", () => pass(soon()! - now().today));
  icon(step, "clock");
  add(step, "span", "", NEXT);
  /** The next day on which something starts or has just ended, if that is not tomorrow. */
  const soon = () => { const days = now().stays.flatMap((s) => [s.from, s.to + 1]).filter((d) => d > now().today && d <= end); return days.length ? Math.min(...days) : undefined; };

  function paintWhich(): void {
    const stays = live();
    which.replaceChildren();
    which.hidden = stays.length < 2;
    add(which, "span", "exr-say", "Move");
    const group = add(which, "div", "exr-choices");
    for (const { in: id, from: start, to } of stays.filter((s, i) => stays.findIndex((o) => o.in === s.in) === i)) {
      const say = `${board.lanes[id]!.name}, ${start === end ? low(after) : `day ${start} to ${to}`}`, button = addButton(group, "exr-choice", say, () => plan({ from: id }));
      button.setAttribute("aria-label", `Move, ${say}`);
      button.setAttribute("aria-pressed", String(from() === id));
    }
  }

  /** On a phone a day is narrower than its number, so the days next to today have none. */
  const numbered = (day: number) => { const { today } = now(); return day === today || (Math.abs(day - today) > 1 && (day === 1 || day >= last || day % 5 === 0)); };

  function paintTable(): void {
    table.replaceChildren();
    add(table, "span");
    const head = add(table, "div", "exr-days");
    head.setAttribute("aria-hidden", "true");
    head.style.gridTemplateColumns = columns;
    for (let day = 1; day <= end; day++) add(head, "span", `${day === now().today ? "is-today" : ""}${day === end ? " is-after" : day === last ? " is-last" : ""}`, numbered(day) ? String(day === end ? 1 : day) : "");
    ids.forEach((id, n) => {
      const name = add(table, "div", `exr-lane-name is-hue${n % 4}`, board.lanes[id]!.name), lane = add(table, "div", `exr-lane is-hue${n % 4}`), runs: string[] = [];
      name.setAttribute("aria-hidden", "true");
      lane.style.gridTemplateColumns = columns;
      lane.dataset.lane = id;
      const on = (day: number) => staysOn(now(), day).find((s) => s.in === id)?.state ?? "";
      add(lane, "i", "exr-now").style.gridColumn = String(now().today);
      if (now().today < end) add(lane, "i", "exr-after").style.gridColumn = String(end);
      for (let from = 1; from <= end;) {
        const what = on(from);
        let to = from;
        // The day after the month is a plan of its own.
        while (to + 1 < end && on(to + 1) === what) to++;
        if (what) {
          const { say } = board.states[what]!;
          add(lane, "span", `exr-stay ${look(what)}`, to - from > 5 ? say : "").style.gridColumn = `${from} / ${to + 1}`;
          runs.push(from === end ? `${say} from ${low(after)}` : `${say} from day ${from} to ${to}`);
        }
        from = to + 1;
      }
      if (next.ghost && next.to === id && Number(next.start) <= Number(next.end)) add(lane, "span", "exr-ghost").style.gridColumn = `${next.start} / ${Number(next.end) + 1}`;
      lane.setAttribute("role", "img");
      lane.setAttribute("aria-label", `${board.lanes[id]!.name}: ${runs.join(", ") || "free"}`);
    });
  }

  onDraw(() => {
    const had = document.activeElement as HTMLElement | null, ticking = had === step || had === jump;
    keepFocus([which], paintWhich);
    paintTable();
    // With nothing left to move, the actions have nothing to do.
    for (const button of row.querySelectorAll("button")) button.disabled = !from();
    const day = now().today, then = soon();
    today.textContent = dayName(day);
    step.disabled = day === end;
    jump.hidden = !then || then <= day + 1;
    jump.replaceChildren();
    if (then) { icon(jump, "clock"); add(jump, "span", "", `to ${low(dayName(then))}`); }
    // The button of the clock may be gone or off now.
    if (ticking) [had, step, ...form.querySelectorAll<HTMLButtonElement>(".exr-acts button, button")].find((b) => b && !b.hidden && !(b as HTMLButtonElement).disabled)?.focus({ preventScroll: true });
  });
}
