// Saved opponents remain independent: stronger levels never rewrite older ones.
import { botAction as easy } from './bot-easy.js';
import { botAction as hard, fallbackAction } from './bot-hard.js';
import { botAction as expert } from './bot-expert.js';
import { normalizeDifficulty } from './difficulty.js';
export { fallbackAction };
export function botAction(state, pid, difficulty = state.players[pid].botDifficulty) {
  return { easy, hard, expert }[normalizeDifficulty(difficulty)](state, pid);
}
