import { add, addButton } from "../dom";
import type { Action, IconName, PlacesAction, PlacesBoard } from "./data";
import { draggable, type Zone } from "./drag";
import { play } from "./examples";
import { type Frame, keepFocus, slider } from "./frame";
import { icon, seats } from "./icons";
import { daysOf, limitOn, type PlacesState, shown, where } from "./places";

const HUES = 4;

/** Containers with their things, a tray for the things that are nowhere, and the days of the month. */
export function drawPlaces({ body, next, send, redraw, state, list, flag, onDraw }: Frame, board: PlacesBoard): void {
  const { today, last } = daysOf(board), ids = Object.keys(board.containers), full = Math.max(1, ...(board.shows ?? []).map((s) => s.number ?? 0));
  const hue = (id: string) => (id ? `is-hue${ids.indexOf(id) % HUES}` : "");
  const does = (what: PlacesAction["does"]) => Object.keys(board.actions).find((name) => board.actions[name]!.does === what);
  const [adding, moving, removing, labelling, limiting, giving] = [does("add"), does("move"), does("remove"), does("label"), does("limit"), does("owner")];
  // Nobody is a choice if the board says something about it.
  const none = board.called.nobody ?? "nobody";
  const nobody = [...board.examples.flatMap((e) => e.do.map((a) => a.owner)), ...(board.goals ?? []).flatMap((g) => Object.values(g.reach.owner ?? {}))].includes("");

  // Two containers can have the same name.
  const called = (id: string) => (new Set(ids.map((one) => board.containers[one]!.name)).size === ids.length ? board.containers[id]!.name : id);
  const tray = !!adding || !!removing || Object.keys(board.things).some((thing) => !board.start.some((r) => r.thing === thing));

  next.day ??= today;
  const day = () => Math.min(last, Number(next.day));
  const now = () => state() as PlacesState;
  const at = (thing: string) => where(now(), thing, day());
  // The day may be before a change, so the label is that of the day too.
  const labelOf = (thing: string) => now().rows.find((r) => r.thing === thing && r.from <= day() && day() <= r.to)?.label ?? String(next[`label ${thing}`] ?? Object.keys(board.labels)[0]);
  const held = () => (Object.hasOwn(board.things, String(next.thing ?? "")) ? String(next.thing) : "");
  const hold = (thing: string) => { next.thing = thing; };

  /** The same for a drag and for a tap. "" is the tray. */
  const way = (thing: string, to: string) => (at(thing) === to ? undefined : !to ? removing : at(thing) ? moving : adding);
  function put(thing: string, to: string): void {
    const name = way(thing, to);
    if (!name) return;
    hold("");
    if (to) send({ do: name, thing, in: to, label: labelOf(thing), day: day() }); else fromToday({ do: name, thing });
  }

  /** These change what is there from today, so a day that is over would not show it. */
  function fromToday(action: Action): void {
    next.day = Math.max(today, day());
    send({ ...action, day: next.day });
  }

  const head = add(body, "div", "exr-legend"), nets = add(body, "div", "exr-places"), month = add(body, "div", "exr-month");
  month.hidden = !board.days;
  const paintDay = board.days && slider(month, "Day", { min: 1, max: last }, day, (v) => { next.day = v; redraw(); }, (v) => (v === today ? `${v}, today` : v < today ? `${v}, over` : String(v)));
  let zones: Zone[] = [];

  function paintHead(): void {
    head.replaceChildren();
    const thing = held();
    if (thing) add(head, "strong", "", `${board.called.thing} ${thing}`);
    for (const [name, look] of Object.entries(board.labels)) {
      if (!thing || (at(thing) && !labelling) || Object.keys(board.labels).length === 1) { if (Object.keys(board.labels).length > 1 || !board.called.person) sign(look.icon, name); continue; }
      const button = addButton(head, "exr-choice", "", () => {
        if (labelOf(thing) === name) return;
        if (!at(thing) && board.label_first !== false) { next[`label ${thing}`] = name; return redraw(); }
        hold("");
        fromToday({ do: labelling!, thing, label: name });
      });
      // Where the keyboard goes when this button is gone.
      button.dataset.thingHere = thing;
      icon(button, look.icon);
      add(button, "span", "", name);
      button.setAttribute("aria-pressed", String(labelOf(thing) === name));
    }
    if (thing) return;
    if (!board.called.person) return;
    sign("person", board.called.person);
    sign("free", "Free place");
  }
  function sign(picture: IconName, say: string): void {
    const one = add(head, "span", "exr-sign");
    icon(one, picture);
    add(one, "span", "", say);
  }

  /** Who it belongs to. A tap shows who else could have it. */
  function paintOwner(box: HTMLElement, id: string): void {
    const name = called(id), owner = now().owners[id]!, open = next.giving === id, say = `${board.called.owner}: ${owner || none}`;
    const row = add(box, "div", "exr-row exr-owner"), main = giving ? addButton(row, "exr-choice", "", () => { next.giving = open ? "" : id; redraw(); }) : add(row, "span", "exr-sign");
    icon(main, board.called.owner_icon ?? "person");
    add(main, "span", "", say);
    if (!giving) return;
    main.dataset.owned = id;
    main.setAttribute("aria-label", `${name}, ${say}`);
    main.setAttribute("aria-expanded", String(open));
    if (open) for (const other of [...Object.keys(board.owners!), ...(nobody ? [""] : [])].filter((o) => o !== owner)) {
      const button = addButton(row, "exr-choice", other || none, () => {
        next.giving = "";
        next.day = Math.max(today, day());
        send({ do: giving, in: id, owner: other });
      });
      button.dataset.owned = id;
      button.setAttribute("aria-label", `Give ${name} to ${other || none}`);
    }
  }

  function paintBox(id: string): void {
    const box = add(nets, "div", `exr-box ${id ? hue(id) : "is-tray"}`);
    box.dataset.in = id;
    zones.push({ el: box, id });
    if (id) {
      const { name, people = Object.keys(board.things).filter((t) => at(t) === id).length, limit: some } = board.containers[id]!, line = shown(board, now(), id, day(), flag()), limit = limitOn(now(), id, day());
      const top = add(box, "div", "exr-box-top");
      add(top, "span", "exr-id", id);
      add(top, "span", "exr-small", name);
      if (board.owners) paintOwner(box, id);
      if (board.shows?.length) {
        const bar = add(box, "div", "exr-bar"), track = add(bar, "div", "exr-track");
        add(track, "div", "exr-fill").style.width = `${((line?.number ?? 0) / full) * 100}%`;
        add(bar, "span", "", line?.say ?? "");
      }
      if (some !== undefined) {
        const row = add(box, "div", "exr-row"), change = (by: number, say: string) => {
          if (!limiting) return;
          const button = addButton(row, "exr-tool", by < 0 ? "\u2212" : "+", () => send({ do: limiting, in: id, n: limitOn(now(), id, last) + by }));
          button.setAttribute("aria-label", `One place ${say} in ${called(id)}`);
        };
        change(-1, "less");
        seats(row, people, limit);
        change(1, "more");
      }
    } else add(box, "div", "exr-small", "Not placed");

    const groups = new Map<string, string[]>(), street = add(box, "div", "exr-groups");
    for (const thing of Object.keys(board.things).filter((t) => at(t) === id)) {
      const group = board.group_by ? String(board.things[thing]![board.group_by]) : "";
      groups.set(group, [...(groups.get(group) ?? []), thing]);
    }
    for (const [group, things] of groups) {
      const house = add(street, "div", group ? "exr-group" : "exr-group is-plain"), floor = add(house, "div", "exr-things");
      for (const thing of things) {
        const button = addButton(floor, "exr-thing", "", () => { hold(held() === thing ? "" : thing); redraw(); });
        button.dataset.thing = thing;
        button.setAttribute("aria-label", `${board.called.thing} ${thing}, ${labelOf(thing)}`);
        button.setAttribute("aria-pressed", String(held() === thing));
        icon(button, board.labels[labelOf(thing)]!.icon);
        add(button, "span", "", thing);
        draggable(button, () => zones, (to) => { if (to !== null) put(thing, to); });
      }
      if (group) add(house, "div", "exr-small", group);
    }
    const thing = held();
    if (thing && way(thing, id)) addButton(street, "exr-here", id ? `Put ${thing} here` : `Remove ${thing}`, () => put(thing, id)).dataset.thingHere = thing;
  }

  function paintStrips(): void {
    month.querySelectorAll("[data-strip], .exr-strip-name").forEach((el) => el.remove());
    const thing = String(list().filter((a: Action) => a.thing !== undefined).at(-1)?.thing ?? "");
    if (!thing) return;
    const days = (on: boolean) => { const then = play(board, list(), on).state as PlacesState; return Array.from({ length: last }, (_, i) => where(then, thing, i + 1)); };
    const on = days(true), off = days(false), title = `${board.called.thing} ${thing}`;
    if (!board.flag || on.join() === off.join()) strip("both", title, title, flag() ? on : off, true);
    else {
      strip("flag on", `${thing}, flag on`, `${title}, flag on`, on, flag());
      strip("flag off", `${thing}, flag off`, `${title}, flag off`, off, !flag());
    }
  }
  function strip(name: string, say: string, label: string, days: string[], live: boolean): void {
    add(month, "span", `exr-strip-name${live ? " is-live" : ""}`, say);
    const row = add(month, "div", `exr-strip${live ? " is-live" : ""}`), runs: string[] = [];
    row.dataset.strip = name;
    row.style.gridTemplateColumns = `repeat(${last}, minmax(0, 1fr))`;
    days.forEach((id, i) => {
      const cell = add(row, "i", hue(id)), first = i === 0 || days[i - 1] !== id;
      cell.dataset.at = id;
      if (first && id) add(cell, "b", "", id);
      if (first) runs.push(`${id ? called(id) : "not placed"} from day ${i + 1}`);
      if (i + 1 === today) cell.classList.add("is-today");
      if (i + 1 === day()) cell.classList.add("is-at");
    });
    row.setAttribute("role", "img");
    row.setAttribute("aria-label", `${label}: ${runs.join(", ")}`);
  }

  onDraw(() => {
    keepFocus([head, nets], () => {
      paintHead();
      zones = [];
      nets.replaceChildren();
      ids.forEach(paintBox);
      if (tray) paintBox("");
    }, (had, buttons) => { const mine = had.dataset.thing ?? had.dataset.thingHere; return buttons.find((b) => (mine ? b.dataset.thing === mine : !!had.dataset.owned && b.dataset.owned === had.dataset.owned)); });
    paintDay?.();
    if (board.days) paintStrips();
  });
}
