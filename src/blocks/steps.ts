import type { Steps } from "./data";
import { add, addButton, addPath, newId } from "./dom";

/** A row of named steps with one open at a time. */
export function drawSteps(parent: HTMLElement, { title, steps }: Steps): void {
  const box = add(parent, "div", "exr");
  if (title) add(box, "div", "exr-title", title);
  const row = add(box, "div", "exr-steps");
  row.setAttribute("role", "tablist");
  row.setAttribute("aria-label", title || "Steps");
  const panel = add(box, "div", "exr-panel");
  panel.id = newId();
  panel.setAttribute("role", "tabpanel");
  panel.tabIndex = 0;

  let at = 0;
  const tabs = steps.map((step, i) => {
    const tab = addButton(row, "exr-step", "", () => show(i));
    tab.id = newId();
    tab.setAttribute("role", "tab");
    tab.setAttribute("aria-controls", panel.id);
    add(tab, "span", "exr-number", String(i + 1));
    add(tab, "span", "exr-name", step.name);
    return tab;
  });
  const foot = add(box, "div", "exr-foot");
  const back = addButton(foot, "exr-move", "Back", () => show(at - 1));
  const count = add(foot, "span", "exr-count");
  const next = addButton(foot, "exr-move", "Next", () => show(at + 1));

  function show(to: number, moved = true): void {
    at = Math.min(Math.max(to, 0), steps.length - 1);
    const step = steps[at]!, tab = tabs[at]!;
    tabs.forEach((t, i) => {
      t.setAttribute("aria-selected", String(i === at));
      t.tabIndex = i === at ? 0 : -1;
    });
    panel.setAttribute("aria-labelledby", tab.id);
    panel.replaceChildren();
    add(panel, "div", "exr-text", step.text);
    if (step.file) addPath(panel, step.file);
    count.textContent = `${at + 1} of ${steps.length}`;
    // A button that turns off loses the keyboard focus, so hand it to the other one first.
    if (at === steps.length - 1 && document.activeElement === next) { back.disabled = false; back.focus(); }
    if (at === 0 && document.activeElement === back) { next.disabled = false; next.focus(); }
    back.disabled = at === 0;
    next.disabled = at === steps.length - 1;
    if (moved) tab.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  }

  row.onkeydown = (e) => {
    const to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: steps.length - 1 }[e.key];
    if (to === undefined) return;
    // Obsidian's editor would also move its cursor.
    e.preventDefault();
    e.stopPropagation();
    show(to);
    tabs[at]!.focus();
  };
  show(0, false);
}
