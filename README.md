# Exodia Companion

An Obsidian plugin with one review queue for new videos, finished summaries and repo drafts. It works on desktop and mobile.

It adds a **Queue** view to Obsidian Bases. The view reads and changes note properties only. It does not fetch or summarize videos itself: other tools do that and write the notes. It starts no program, unless you set one up for the button described below. The only thing it loads from the network is each video's thumbnail, from YouTube's image server (`i.ytimg.com`).

## Clickable blocks in notes

Three code blocks turn YAML into something to click through. They need nothing else in the note.

| Block | Shows |
|---|---|
| `repo-steps` | Named steps, one open at a time |
| `repo-map` | Parts in layers. Tap one to see what it does, what it uses and what uses it |
| `repo-cards` | Words with meanings, and a filter |

`fixtures/vault/30-Repos/tea-shop.md` has an example of each. A block with a mistake shows its text and what is wrong.

## A button that updates notes

The block `repo-update` draws a button, on desktop only. It is for notes that a program of yours writes.

````markdown
```repo-update
repo: tea-shop
```
````

The button is off until you enter the full path of that program under **Settings → Exodia Companion → Updater**. A click then runs `<program> update tea-shop --fetch` with your rights, without a shell, and shows the lines that it prints. A note can only choose the name after `update`, and only letters, digits, `.`, `_` and `-` are allowed in it. The program should refuse names that it does not know.

## Install

1. Install **BRAT** from Obsidian's community plugins and enable it.
2. In BRAT's settings, choose **Add beta plugin** and enter `pewh/exodia-companion`.
3. Enable **Exodia Companion** under **Community plugins**.

It needs Obsidian 1.11.4 or later.

## Try it with sample notes

```bash
npm ci && ./package.sh
```

Unzip `dist/queue-sample.zip`, open the folder as a vault and open **Review Queue**.

## Develop

```bash
npm test
```

This is a personal project, published so that BRAT can install it. Each release replaces the files here with a copy from the main project.
