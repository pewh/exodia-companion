// Minimal stand-in for Obsidian, for looking at the screens in a browser. Test use only.
import { parse } from "yaml";
export const parseYaml = (s: string) => parse(s);
const P = HTMLElement.prototype as any;
P.createEl = function (tag: string, o: any = {}) {
  const e: any = document.createElement(tag);
  if (o.cls) e.className = o.cls; if (o.text != null) e.textContent = o.text; if (o.type) e.type = o.type;
  for (const k in o.attr ?? {}) e.setAttribute(k, o.attr[k]);
  this.appendChild(e); return e;
};
P.createDiv = function (o: any) { return this.createEl("div", o); };
P.createSpan = function (o: any) { return this.createEl("span", o); };
P.empty = function () { this.replaceChildren(); };
P.setText = function (t: string) { this.textContent = t; };
P.addClass = function (c: string) { this.classList.add(c); };
P.toggleClass = function (c: string, on: boolean) { this.classList.toggle(c, on); };
export class TFile { constructor(public path: string) {} stat = { mtime: 1 }; get basename() { return this.path.split("/").pop()!.replace(/\.[^.]+$/, ""); } }
const F = DocumentFragment.prototype as any; F.createEl = P.createEl; F.createSpan = P.createSpan;
(window as any).createFragment = (cb: any) => { const f = document.createDocumentFragment(); cb(f); return f; };
export class Component { private c: (() => void)[] = []; register(f: () => void) { this.c.push(f); } registerInterval(n: number) { this.register(() => clearInterval(n)); } registerEvent() {} addChild(c: any) { return c; } removeChild(c: any) { c.unload(); } onload() {} unload() { this.c.forEach((f) => f()); } }
export class QueryController extends Component {}
export class BasesView extends Component { app: any; data: any; constructor(c: any) { super(); this.app = c.app; } }
export class Plugin extends Component { registerMarkdownCodeBlockProcessor() {} addSettingTab() {} async loadData() { return null; } async saveData() {} }
export class MarkdownRenderChild extends Component { constructor(public containerEl: HTMLElement) { super(); } }
export class PluginSettingTab { containerEl = document.createElement("div"); }
export class Setting {}
export class Notice { el = document.createElement("div"); constructor(t: any, ms = 2500) { this.el.className = "notice"; this.el.append(t); (window as any).notices.push(this.el.textContent); document.body.appendChild(this.el); setTimeout(() => this.hide(), ms); } hide() { this.el.remove(); } }
export const Platform = { isDesktopApp: true, isAndroidApp: false, isIosApp: false };
const ICON: any = { play: "M7 4l13 8-13 8z", pause: "M7 4h3v16H7zM14 4h3v16h-3z", "chevron-left": "M15 5l-7 7 7 7", "chevron-right": "M9 5l7 7-7 7" };
export function setIcon(e: HTMLElement, n: string) { e.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="${n[0] === "p" ? "currentColor" : "none"}" stroke="currentColor" stroke-width="2"><path d="${ICON[n]}"/></svg>`; }
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/`([^`]+)`/g, "<code>$1</code>");
export const MarkdownRenderer = { async render(_: any, md: string, el: HTMLElement) {
  let h = "", ul = false;
  for (const l of md.split("\n")) {
    const li = l.match(/^- (.*)/), hd = l.match(/^(#+) (.*)/);
    if (li && !ul) { h += "<ul>"; ul = true; } if (!li && ul) { h += "</ul>"; ul = false; }
    h += li ? `<li>${esc(li[1])}</li>` : hd ? `<h${hd[1].length}>${esc(hd[2])}</h${hd[1].length}>` : l.trim() ? `<p>${esc(l)}</p>` : "";
  }
  el.innerHTML = h + (ul ? "</ul>" : "");
} };
