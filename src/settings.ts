import { type App, type Plugin, PluginSettingTab, Setting } from "obsidian";

export interface Settings { updater: string }

export class SettingsTab extends PluginSettingTab {
  constructor(app: App, private owner: Plugin, private settings: Settings) { super(app, owner); }

  display(): void {
    this.containerEl.empty();
    new Setting(this.containerEl)
      .setName("Updater")
      .setDesc("The full path of the program that the button in a repo-update block starts. It runs on this computer with your rights. Leave it empty to turn the button off.")
      .addText((text) => text.setPlaceholder("/path/to/program").setValue(this.settings.updater).onChange(async (value) => {
        this.settings.updater = value.trim();
        await this.owner.saveData(this.settings);
      }));
  }
}
