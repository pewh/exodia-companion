export interface Zone { el: HTMLElement; id: string }

/** Drag with a mouse, a pen or a finger. The thing itself follows the pointer, and `drop` gets the zone under it, or null. */
export function draggable(el: HTMLElement, zones: () => Zone[], drop: (id: string | null) => void): void {
  // After a drag the browser also sends a click, and that must not count as a tap.
  let quiet = false;
  el.addEventListener("click", (e) => { if (quiet) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
  el.addEventListener("dragstart", (e) => e.preventDefault());
  el.addEventListener("pointerdown", (down) => {
    if (down.button) return;
    const board = el.closest(".exr-board"), stop = new AbortController(), listen = { signal: stop.signal };
    let on = false, over: Zone | undefined;
    quiet = false;
    const move = (e: PointerEvent) => {
      if (e.pointerId !== down.pointerId) return;
      const dx = e.clientX - down.clientX, dy = e.clientY - down.clientY;
      if (!on && Math.hypot(dx, dy) < 6) return;
      if (!on) {
        on = quiet = true;
        el.classList.add("is-drag");
        board?.classList.add("is-dragging");
      }
      el.style.transform = `translate(${dx}px, ${dy}px)`;
      const found = zones().find((z) => {
        const r = z.el.getBoundingClientRect();
        return e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom;
      });
      if (found?.el === over?.el) return;
      over?.el.classList.remove("is-over");
      found?.el.classList.add("is-over");
      over = found;
    };
    const end = (e: PointerEvent) => {
      if (e.pointerId !== down.pointerId) return;
      stop.abort();
      over?.el.classList.remove("is-over");
      el.classList.remove("is-drag");
      board?.classList.remove("is-dragging");
      el.style.transform = "";
      if (!on) return;
      setTimeout(() => { quiet = false; });
      drop(e.type === "pointerup" ? over?.id ?? null : null);
    };
    el.addEventListener("pointermove", move, listen);
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"] as const) el.addEventListener(type, end, listen);
    // The thing keeps getting the moves when the pointer leaves it.
    try { el.setPointerCapture(down.pointerId); } catch { /* the pointer is already gone */ }
  });
}
