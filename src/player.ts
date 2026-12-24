/** One audio element, kept outside the page, so redrawing the queue never stops it. */
export class Player {
  private el = new Audio();
  private owner = "";
  private url = "";
  /** Called whenever the controls need repainting. */
  onChange: () => void = () => {};

  constructor() {
    this.el.preload = "metadata";
    for (const e of ["play", "pause", "timeupdate", "loadedmetadata", "ended", "error"]) {
      this.el.addEventListener(e, () => this.onChange());
    }
  }

  /** Loads audio for a note. The same file is kept, with its position, unless it failed. */
  load(owner: string, url: string): void {
    if (this.owner === owner && this.url === url && !this.failed) return;
    this.release();
    this.owner = owner;
    this.url = url;
    this.el.src = url;
  }

  /** Stops, and takes back the headset and lock-screen buttons: audio never plays without visible controls. */
  release(): void {
    this.el.pause();
    if (!("mediaSession" in navigator)) return;
    navigator.mediaSession.metadata = null;
    for (const button of ["play", "pause", "seekbackward", "seekforward"] as const) {
      navigator.mediaSession.setActionHandler(button, null);
    }
  }

  get playing(): boolean { return !this.el.paused; }
  get failed(): boolean { return this.el.error !== null; }
  get position(): number { return this.el.currentTime; }
  get length(): number | null { return Number.isFinite(this.el.duration) ? this.el.duration : null; }
  seek(seconds: number): void { this.el.currentTime = Math.max(0, seconds); }

  async toggle(title: string, artist: string): Promise<void> {
    if (this.playing) { this.el.pause(); return; }
    this.offerLockScreenControls(title, artist);
    await this.el.play();
  }

  dispose(): void {
    this.onChange = () => {};
    this.release();
    this.el.removeAttribute("src");
    this.el.load();
  }

  private offerLockScreenControls(title: string, artist: string): void {
    if (!("mediaSession" in navigator)) return;
    const session = navigator.mediaSession;
    session.metadata = new MediaMetadata({ title, artist, album: "Exodia" });
    session.setActionHandler("play", () => void this.el.play().catch(() => {}));
    session.setActionHandler("pause", () => this.el.pause());
    session.setActionHandler("seekbackward", () => this.seek(this.position - 10));
    session.setActionHandler("seekforward", () => this.seek(this.position + 10));
  }
}
