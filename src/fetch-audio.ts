// The worker uploads a summary's audio to storage that Remotely Save reads on a timer. The note arrives within seconds,
// so a note that says its audio is ready, without the file here, starts the sync.
import type { Plugin, TFile } from "obsidian";

const SYNC = "remotely-save:start-sync";

export function watchAudio(plugin: Plugin): void {
  const app = plugin.app as any;
  const asked = new Set<string>();
  const timers = new Set<number>();
  const waiting = new Set<string>();
  const missing = (path: string) => !app.vault.getAbstractFileByPath(path);
  const later = (ms: number, f: () => void) => {
    const id = window.setTimeout(() => { timers.delete(id); f(); }, ms);
    timers.add(id);
  };
  // Several notes can arrive together, so wait a moment and sync once. Once more a minute later, for a sync that was
  // already running and had listed the storage before the file was there.
  const sync = (paths: string[]) => {
    app.commands.executeCommandById(SYNC);
    later(60_000, () => { if (paths.some(missing)) app.commands.executeCommandById(SYNC); });
  };
  const check = (file: TFile) => {
    const fm = app.metadataCache.getFileCache(file)?.frontmatter;
    const path = fm?.audio === "ready" && typeof fm.audio_file === "string" ? fm.audio_file : "";
    // Audio made again has the same path, so its time is part of what was asked for.
    const made = `${path} ${fm?.audio_generated_at}`;
    if (!path || asked.has(made) || !missing(path)) return;
    asked.add(made);
    if (!waiting.size) later(2000, () => { sync([...waiting]); waiting.clear(); });
    waiting.add(path);
  };
  let stopped = false;
  plugin.register(() => { stopped = true; timers.forEach((id) => window.clearTimeout(id)); });
  app.workspace.onLayoutReady(() => {
    if (stopped) return;   // Obsidian still calls this after the plugin is turned off
    plugin.registerEvent(app.metadataCache.on("changed", check));
    for (const file of app.vault.getMarkdownFiles()) check(file);
  });
}
