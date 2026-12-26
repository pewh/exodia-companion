import type { Action, PickBoard, Rule } from "./data";
import { answer, type Kind, noRule, onlyKnown, pick as choose, switches } from "./kind";
import { ask, type Facts, holds, look } from "./rules";

/** In the order in which they were made. `made` counts them, so a name is never used twice. */
export interface PickState { rules: Record<string, Rule>; made: number }

/** What a rule says about itself. */
export const factsOf = (rule: Rule): Facts => ({ ...rule.facts, replace: !!rule.replace });
/** The best rank on which a rule stands, -1 for none. */
export const rankOf = (board: PickBoard, rule: Rule): number => board.ranks.findIndex(({ when }) => holds(when, factsOf(rule)));

/** The rule that gives a field its value: the best rank first, then the newest. */
export function winner(board: PickBoard, state: PickState, field: string): { rule: string; rank: number; by: "rank" | "newest" } | undefined {
  const all = Object.entries(state.rules).filter(([, r]) => board.states[r.state]!.wins && Object.hasOwn(r.sets, field)).map(([rule, r]) => ({ rule, rank: rankOf(board, r) })).filter((r) => r.rank >= 0);
  const rank = Math.min(...all.map((r) => r.rank)), best = all.filter((r) => r.rank === rank);
  return best.length ? { ...best.at(-1)!, by: best.length > 1 ? "newest" : "rank" } : undefined;
}

const names = (board: PickBoard) => Object.keys(Object.values(board.rules)[0]!.facts);
export const inputsOf = (board: PickBoard, action: Action): Facts => Object.fromEntries(Object.entries(board.inputs ?? {}).map(([name, { start }]) => [name, action[name] ?? start]));

/** The rule that an action would make, or nothing if the board has no line for this case. */
function made(board: PickBoard, action: Action, flag: boolean): Rule | undefined {
  const act = board.actions[String(action.do)], given = inputsOf(board, action);
  const line = act?.does === "add" ? choose(act.to, { ...switches(board, action), ...given }, flag) : undefined;
  return line && {
    facts: Object.fromEntries(names(board).map((name) => [name, line.set?.[name] ?? given[name]!])),
    sets: { [String(given.field)]: given.value! }, replace: given.replace === true, state: line.state,
  };
}

/** Rules that all say something about one thing, and the best one wins for each field. */
export const pick: Kind<PickBoard, PickState> = {
  start: (board) => ({ rules: Object.fromEntries(Object.entries(board.rules).map(([name, r]) => [name, { ...r, replace: !!r.replace }])), made: Object.keys(board.rules).length }),

  facts(board, state, action, flag) {
    onlyKnown(action, ["do", "by", "anyway", "rule", ...Object.keys(board.inputs ?? {}), ...Object.keys(board.switches ?? {})]);
    const id = String(action.rule ?? ""), given = inputsOf(board, action);
    if (given.field !== undefined) look(board.fields, String(given.field), "field");
    const rule = id ? look(state.rules, id, "rule") : made(board, action, flag);
    const clash = rule && Object.keys(state.rules).find((other) => other !== id && board.states[state.rules[other]!.state]!.holds && board.same.every((name) => state.rules[other]!.facts[name] === rule.facts[name]));
    return { ...switches(board, action), ...Object.values(board.rules)[0]!.facts, replace: false, ...given, ...(rule && factsOf(rule)), rule: id, state: id ? rule!.state : "", clash: clash ?? "" };
  },

  act(board, state, action, flag) {
    // On the other side of the flag, an earlier step may not have made this rule.
    if (action.rule && !Object.hasOwn(state.rules, String(action.rule))) return noRule(state);
    const act = look(board.actions, String(action.do), "action"), facts = this.facts(board, state, action, flag), id = String(facts.rule);
    const problems = ask(board.refusals, act.asks, facts, flag, !!action.anyway);
    const add = act.does === "add", rule = add ? made(board, action, flag) : state.rules[id], line = choose(act.to, facts, flag);
    if (!rule && !add) return noRule(state);
    if (!problems.length && (!rule || !line || rankOf(board, rule) < 0)) return noRule(state);
    if (problems.length) return answer(board.refusals, act, problems, facts, flag, state, state);
    let count = state.made + (add ? 1 : 0);
    while (add && Object.hasOwn(state.rules, `R${count}`)) count++;
    const next = { rules: { ...state.rules, [add ? `R${count}` : id]: add ? rule! : { ...rule!, state: line!.state } }, made: count };
    const said = answer(board.refusals, act, problems, facts, flag, state, next);
    if (said.nothing) return said;
    const news = Object.entries(board.fields).flatMap(([field, { say }]) => {
      const before = winner(board, state, field), now = winner(board, next, field);
      return before?.rule === now?.rule ? [] : [now ? `${say}: ${now.rule} wins${now.by === "newest" ? ", the newest on its rank" : ""}` : `${say}: no rule`];
    });
    return { ...said, note: [said.note, ...news].filter(Boolean).join(". ") };
  },

  got: (board, state, want) => ({
    ...(want.wins && { wins: Object.fromEntries(Object.keys(want.wins).map((field) => [field, winner(board, state, field)?.rule ?? ""])) }),
    ...(want.rule && { rule: Object.fromEntries(Object.keys(want.rule).map((name) => [name, state.rules[name]?.state ?? ""])) }),
  }),
};
