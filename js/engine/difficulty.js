// Stable IDs are saved with games; changing labels must not change old saves.
export const DIFFICULTIES = [
  { id: 'easy', name: 'Apprentice', description: 'The original AI. A gentler opponent for learning the game.' },
  { id: 'squire', name: 'Squire', description: 'Between Apprentice and Duke: some years it plays like one, some years like the other.' },
  { id: 'hard', name: 'Duke', description: 'Builds its economy, plans raids and trades, and competes for titles and honors.' },
  { id: 'marshal', name: 'Marshal', description: 'Between Duke and Grandmaster: some years it plays like one, some years like the other.' },
  { id: 'expert', name: 'Grandmaster', description: 'Our strongest AI. Plans its economy around scarce resources and long-term scoring.' },
];
// The in-between levels: each year, a weighted coin decides which of two
// neighbouring levels plays that whole year for that duke. `stronger` is the
// share of years the stronger level plays, tuned by test/benchmark-blend.mjs.
export const BLENDS = {
  squire: { weaker: 'easy', stronger: 'hard', share: 0.4 },
  marshal: { weaker: 'hard', stronger: 'expert', share: 0.25 },
};
export const DEFAULT_DIFFICULTY = 'hard';
export function normalizeDifficulty(value) {
  return DIFFICULTIES.some(d => d.id === value) ? value : DEFAULT_DIFFICULTY;
}
