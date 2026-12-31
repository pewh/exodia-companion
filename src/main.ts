import { MarkdownRenderChild, Notice, parseYaml, Platform, Plugin, TFile } from "obsidian";
import { broken, drawBlock, KINDS } from "./blocks/draw";
import { watchAudio } from "./fetch-audio";
import { type ExecFile, runProgram } from "./program";
import { type Settings, SettingsTab } from "./settings";
import { drawUpdate, readRepo, Updates } from "./update";
import { ReviewQueueView, VIEW_TYPE } from "./view";

declare const require: (name: string) => { execFile: ExecFile };
const QUEUE_FILE = "Review Queue.base";

export default class ExodiaCompanion extends Plugin {
  settings: Settings = { updater: "" };
  updates = new Updates(
    (repo) => runProgram(require("child_process").execFile, this.settings.updater, repo),
    () => !Platform.isDesktopApp ? "Open this note on your computer to update it."
      : this.settings.updater ? "" : "To update these notes from here, choose the updater in the settings of Exodia Companion.");

  async onload(): Promise<void> {
    Object.assign(this.settings, await this.loadData());
    const registered = this.registerBasesView(VIEW_TYPE, {
      name: "Review queue", icon: "inbox", factory: (controller, el) => new ReviewQueueView(this.app, controller, el),
    });
    if (!registered) new Notice("Turn on the Bases core plugin to use the review queue.");
    for (const kind of KINDS) this.registerMarkdownCodeBlockProcessor(kind, (source, el, ctx) => {
      const child = new MarkdownRenderChild(el);
      child.register(drawBlock(kind, el, source, parseYaml, ctx.sourcePath));
      ctx.addChild(child);
    });
    this.registerMarkdownCodeBlockProcessor("repo-update", (source, el, ctx) => {
      try {
        const child = new MarkdownRenderChild(el);
        child.register(drawUpdate(el, readRepo(parseYaml(source)), this.updates));
        ctx.addChild(child);
      } catch (e) {
        broken(el, source, e instanceof Error ? e.message.split("\n")[0]! : String(e));
      }
    });
    this.addCommand({ id: "open-review-queue", name: "Open review queue", callback: () => {
      const file = this.app.vault.getAbstractFileByPath(QUEUE_FILE);
      if (file instanceof TFile) void this.app.workspace.getLeaf(false).openFile(file);
      else new Notice(`Add "${QUEUE_FILE}" to the top of your vault first.`);
    } });
    this.addSettingTab(new SettingsTab(this.app, this, this.settings));
    watchAudio(this);
  }
}
