import { Notice, Plugin, TFile } from "obsidian";
import { ReviewQueueView, VIEW_TYPE } from "./view";

const QUEUE_FILE = "Review Queue.base";

export default class ExodiaCompanion extends Plugin {
  onload(): void {
    const registered = this.registerBasesView(VIEW_TYPE, {
      name: "Review queue", icon: "inbox", factory: (controller, el) => new ReviewQueueView(this.app, controller, el),
    });
    if (!registered) new Notice("Turn on the Bases core plugin to use the review queue.");
    this.addCommand({ id: "open-review-queue", name: "Open review queue", callback: () => {
      const file = this.app.vault.getAbstractFileByPath(QUEUE_FILE);
      if (file instanceof TFile) void this.app.workspace.getLeaf(false).openFile(file);
      else new Notice(`Add "${QUEUE_FILE}" to the top of your vault first.`);
    } });
  }
}
