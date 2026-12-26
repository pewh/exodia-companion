import { add, addButton } from "../dom";
import type { CoverState } from "./cover";
import type { CoverAction, CoverBoard } from "./data";
import { draggable, type Zone } from "./drag";
import { type Frame, keepFocus } from "./frame";
import { icon } from "./icons";

const HUES = 4;

/** A box for each spot with its covers and its things, and a tray with every cover. */
export function drawCover({ body, next, send, redraw, state, onDraw }: Frame, board: CoverBoard): void {
  const { called } = board, now = () => state() as CoverState, nameOf = (id: string) => String(board.covers[id]!.name);
  const hue = (id: string) => (id ? `is-hue${Object.keys(board.covers).indexOf(id) % HUES}` : "is-out");
  const does = (what: CoverAction["does"]) => Object.keys(board.actions).find((name) => board.actions[name]!.does === what);
  const [putting, taking, giving] = [does("put"), does("take"), does("give")];

  /** What the reader holds: a cover from a spot or from the tray (""), or a thing. */
  const hold = (what: { cover?: string; spot?: string; thing?: string }) => { next.cover = what.cover ?? ""; next.spot = what.spot ?? ""; next.thing = what.thing ?? ""; };
  const held = () => ({ cover: Object.hasOwn(board.covers, String(next.cover ?? "")) ? String(next.cover) : "", spot: String(next.spot ?? ""), thing: Object.hasOwn(board.things, String(next.thing ?? "")) ? String(next.thing) : "" });

  /** The same for a drag and for a tap. A cover stays where it was: only the tray takes it away from there. */
  const way = (from: string, to: string) => (to ? (to === from ? undefined : putting) : from ? taking : undefined);
  function move(id: string, from: string, to: string): void {
    const name = way(from, to);
    if (!name) return;
    hold({});
    send({ do: name, cover: id, spot: to || from });
  }

  const legend = add(body, "div", "exr-legend"), spots = add(body, "div", "exr-places is-cover");
  spots.style.setProperty("--spots", String(Math.min(3, Object.keys(board.spots).length)));
  let zones: Zone[] = [];

  function paintLegend(): void {
    legend.replaceChildren();
    const { thing } = held();
    if (thing) {
      add(legend, "strong", "", `${called.thing} ${thing}`);
      for (const id of Object.keys(board.covers)) {
        const button = addButton(legend, "exr-choice", nameOf(id), () => { hold({}); send({ do: giving!, thing, cover: id }); });
        button.setAttribute("aria-label", `Give ${thing} to ${nameOf(id)}`);
        // Where the keyboard goes when this button is gone.
        button.dataset.thing = thing;
      }
      return;
    }
    for (const [picture, say] of [["person", called.cover], ["shop", called.thing], ["shop-outline", `${called.thing} without ${called.cover}`]] as const) {
      const one = add(legend, "span", "exr-sign");
      icon(one, picture);
      add(one, "span", "", say);
    }
  }

  function chip(parent: HTMLElement, id: string, spot: string): void {
    const mine = () => held().cover === id && held().spot === spot, button = addButton(parent, `exr-thing is-person ${hue(id)}`, "", () => { hold(mine() ? {} : { cover: id, spot }); redraw(); });
    button.dataset.cover = id;
    button.setAttribute("aria-label", `${called.cover} ${id}${nameOf(id) === id ? "" : `, ${nameOf(id)}`}${spot && `, ${board.spots[spot]!.name}`}`);
    button.setAttribute("aria-pressed", String(mine()));
    icon(button, "person");
    add(button, "span", "", spot || nameOf(id) === id ? id : `${id} ${nameOf(id)}`);
    draggable(button, () => zones, (to) => { if (to !== null) move(id, spot, to); });
  }

  function paintBox(id: string): void {
    const box = add(spots, "div", `exr-box ${id ? "" : "is-tray"}`), { cover: mine, spot: from } = held();
    box.dataset.in = id;
    zones.push({ el: box, id });
    const top = add(box, "div", "exr-box-top");
    add(top, "span", id ? "exr-id" : "exr-small", id ? board.spots[id]!.name : `Every ${called.cover}`);
    const row = add(box, "div", "exr-things");
    for (const cover of id ? now().on[id]! : Object.keys(board.covers)) chip(row, cover, id);
    if (id && !now().on[id]!.length) add(row, "span", "exr-small", `No ${called.cover}`);
    if (id) {
      const floor = add(box, "div", "exr-things is-floor");
      for (const thing of Object.keys(board.things).filter((t) => board.things[t]!.at === id)) {
        const { cover, state } = now().things[thing]!, say = cover ? nameOf(cover) : `no ${called.cover.toLowerCase()}: ${board.states[state]!.say}`;
        const button = addButton(floor, `exr-thing ${hue(cover)}`, "", () => { if (!giving) return; hold(held().thing === thing ? {} : { thing }); redraw(); });
        button.dataset.thing = thing;
        button.setAttribute("aria-label", `${called.thing} ${thing}, ${say}`);
        button.setAttribute("aria-pressed", String(held().thing === thing));
        icon(button, cover ? "shop" : "shop-outline");
        add(button, "span", "", thing);
        add(button, "span", "exr-small", cover ? nameOf(cover) : board.states[state]!.say);
      }
    }
    if (!mine) return;
    if (id && way(from, id)) addButton(box, "exr-here", `Put ${mine} here`, () => move(mine, from, id)).setAttribute("aria-label", `Put ${mine} here, ${board.spots[id]!.name}`);
    if (id && id === from && taking) addButton(box, "exr-here", `Take ${mine} away`, () => move(mine, from, "")).setAttribute("aria-label", `Take ${mine} away, ${board.spots[id]!.name}`);
  }

  const boxOf = (el: HTMLElement) => el.closest<HTMLElement>("[data-in]")?.dataset.in;
  onDraw(() => keepFocus([body], () => {
    paintLegend();
    zones = [];
    spots.replaceChildren();
    Object.keys(board.spots).forEach(paintBox);
    paintBox("");
  }, (had, buttons) => {
    const { cover, thing } = had.dataset, near = (b: HTMLElement) => boxOf(b) === boxOf(had);
    return buttons.find((b) => (thing ? b.dataset.thing === thing : near(b) && (!cover || b.dataset.cover === cover))) ?? buttons.find(near);
  }));
}
