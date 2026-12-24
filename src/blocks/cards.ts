import type { Cards } from "./data";
import { add, addButton, newId } from "./dom";

/** Words with meanings, and a field to find one. */
export function drawCards(parent: HTMLElement, { title, cards }: Cards): void {
  const box = add(parent, "div", "exr");
  if (title) add(box, "div", "exr-title", title);
  const find = add(box, "input", "exr-find");
  find.type = "search";
  find.placeholder = "Find a word";
  find.setAttribute("aria-label", "Find a word");
  const list = add(box, "div", "exr-cards");
  const drawn = cards.map(({ word, meaning, more }) => {
    const card = add(list, "div", "exr-card");
    const head = more ? addButton(card, "exr-word", word, () => {
      body.hidden = !body.hidden;
      head.setAttribute("aria-expanded", String(!body.hidden));
    }) : add(card, "div", "exr-word", word);
    add(card, "div", "exr-meaning", meaning);
    const body = add(card, "div", "exr-more", more);
    body.hidden = true;
    body.id = newId();
    if (more) {
      head.setAttribute("aria-expanded", "false");
      head.setAttribute("aria-controls", body.id);
    }
    return { card, text: `${word} ${meaning}`.toLowerCase() };
  });
  const none = add(box, "div", "exr-none", "No word matches.");
  none.setAttribute("role", "status");
  none.hidden = true;
  find.oninput = () => {
    const wanted = find.value.trim().toLowerCase();
    let left = 0;
    for (const { card, text } of drawn) {
      card.hidden = !text.includes(wanted);
      if (!card.hidden) left++;
    }
    none.hidden = left > 0;
  };
}
