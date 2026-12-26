/** The blocks a note can hold, and the checks that turn a block's YAML into them. */
export type BlockKind = "repo-steps" | "repo-map" | "repo-cards" | "repo-board" | "repo-change";

export interface Step { name: string; text: string; file?: string }
export interface Steps { title: string; steps: Step[] }
/** `uses` holds the ids of other parts on the same map. */
export interface Part { id: string; name: string; text: string; folder?: string; uses?: string[] }
export interface RepoMap { title: string; layers: { name: string; parts: Part[] }[] }
export interface Card { word: string; meaning: string; more?: string }
export interface Cards { title: string; cards: Card[] }

type Fields = Record<string, unknown>;
const fields = (v: unknown): Fields => (v && typeof v === "object" && !Array.isArray(v) ? (v as Fields) : {});
const text = (v: unknown) => (typeof v === "string" || typeof v === "number" || typeof v === "boolean" ? String(v).trim() : "");

/** The text of a field that must be there. */
function need(from: Fields, field: string, where: string): string {
  const value = text(from[field]);
  if (!value) throw new Error(`${where} has no ${field}`);
  return value;
}

export function readSteps(data: unknown): Steps {
  const { title, steps } = fields(data);
  if (!Array.isArray(steps) || !steps.length) throw new Error("This block has no steps");
  return {
    title: text(title),
    steps: steps.map((s, i) => {
      const step = fields(s), where = `Step ${i + 1}`, file = text(step.file);
      return { name: need(step, "name", where), text: need(step, "text", where), ...(file && { file }) };
    }),
  };
}

export function readMap(data: unknown): RepoMap {
  const { title, layers } = fields(data);
  if (!Array.isArray(layers) || !layers.length) throw new Error("This block has no layers");
  const ids = new Set<string>();
  const map = layers.map((l, i) => {
    const layer = fields(l), name = need(layer, "name", `Layer ${i + 1}`);
    if (!Array.isArray(layer.parts) || !layer.parts.length) throw new Error(`Layer "${name}" has no parts`);
    return { name, parts: layer.parts.map((p, j): Part => {
      const part = fields(p), id = need(part, "id", `Part ${j + 1} of "${name}"`), where = `Part "${id}"`, folder = text(part.folder);
      if (ids.has(id)) throw new Error(`Two parts are called "${id}"`);
      ids.add(id);
      return { id, name: need(part, "name", where), text: need(part, "text", where), ...(folder && { folder }),
        uses: Array.isArray(part.uses) ? part.uses.map(text).filter(Boolean) : [] };
    }) };
  });
  for (const { parts } of map) for (const { id, uses } of parts) for (const other of uses!)
    if (!ids.has(other)) throw new Error(`Part "${id}" uses "${other}", which is not on the map`);
  return { title: text(title), layers: map };
}

export function readCards(data: unknown): Cards {
  const { title, cards } = fields(data);
  if (!Array.isArray(cards) || !cards.length) throw new Error("This block has no cards");
  return {
    title: text(title),
    cards: cards.map((c, i) => {
      const card = fields(c), word = need(card, "word", `Card ${i + 1}`), more = text(card.more);
      return { word, meaning: need(card, "meaning", `Card "${word}"`), ...(more && { more }) };
    }),
  };
}
