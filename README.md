# Exodia Companion

An Obsidian plugin with one review queue for new videos, finished summaries and repo drafts. It works on desktop and mobile.

It adds a **Queue** view to Obsidian Bases. The view reads and changes note properties only. It does not fetch or summarize videos itself: other tools do that and write the notes. The only thing it loads from the network is each video's thumbnail, from YouTube's image server (`i.ytimg.com`).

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
