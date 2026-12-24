// Runs the real plugin in a browser with sample notes, to look at the screens. Test use only.
import Trial from "../src/main";
import { TFile } from "obsidian";
declare const VAULT: Record<string, string>;
const w = window as any; w.notices = []; w.writes = []; w.events = {}; w.VAULT = VAULT;
const files = new Map(Object.keys(VAULT).map((p) => [p, new (TFile as any)(p)]));
w.files = files;
const fms = new Map<string, any>();
for (const [p, t] of Object.entries(VAULT)) {
  const m = t.match(/^---\n([\s\S]*?)\n---\n/); if (!m) continue;
  const fm: any = {}; let list = "";
  for (const l of m[1].split("\n")) {
    const kv = l.match(/^(\w+):\s?(.*)$/), li = l.match(/^\s+- (.*)$/);
    const val = (s: string) => (s === "true" ? true : s === "false" ? false : s === "null" ? null : s.replace(/^"|"$/g, ""));
    if (kv) { list = kv[1]; fm[kv[1]] = kv[2] === "" ? [] : val(kv[2]); } else if (li) fm[list].push(val(li[1]));
  }
  fms.set(p, fm);
}
const app = {
  metadataCache: { getFileCache: (f: any) => ({ frontmatter: fms.get(f.path) }), on: () => ({}) },
  vault: { cachedRead: async (f: any) => VAULT[f.path], read: async (f: any) => VAULT[f.path], on: (n: string, cb: any) => { (w.events[n] ??= []).push(cb); return {}; }, getAbstractFileByPath: (p: string) => files.get(p) ?? null,
    getResourcePath: () => w.AUDIO },
  fileManager: { processFrontMatter: async (f: any, fn: any) => { fn(fms.get(f.path)); w.writes.push([f.path, { ...fms.get(f.path) }]); setTimeout(update, 30); } },
  workspace: { getLeaf: () => ({ openFile: async (f: any) => { w.opened = f.path; } }) },
};
let view: any;
const update = () => { view.data = { data: [...fms.keys()].map((p) => ({ file: files.get(p) })) }; view.onDataUpdated(); };
w.update = update; w.fms = fms;
const plugin: any = new (Trial as any)(); plugin.app = app;
plugin.addCommand = () => {}; plugin.registerBasesView = (_: string, r: any) => { view = r.factory({ app }, document.getElementById("host")); w.view = view; return true; };
plugin.onload(); view.onload(); update();
