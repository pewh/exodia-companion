// Puts the browser test page into one file, page.html, that opens without a server. First: npm run build -- --harness. Then: node harness/inline.ts
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const file = (name: string) => join(import.meta.dirname, name), text = (name: string) => readFileSync(file(name), "utf8");
const audio = `data:audio/mpeg;base64,${readFileSync(file("../fixtures/vault/90-Attachments/tts/sample.mp3")).toString("base64")}`;
const script = text("bundle.js").replaceAll("</script", "<\\/script");
writeFileSync(file("page.html"), text("index.html")
  .replaceAll('<link rel="stylesheet" href="../styles.css">', () => `<style>${text("../styles.css")}</style>`)
  .replaceAll('<script src="bundle.js"></script>', () => `<script>window.AUDIO='${audio}'</script><script>${script}</script>`));
