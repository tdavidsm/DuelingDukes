// Stable IDs are saved with games; changing labels must not change old saves.
export const DIFFICULTIES = [
  { id: 'easy', name: 'Apprentice', description: 'The original AI. A gentler opponent for learning the game.' },
  { id: 'hard', name: 'Duke', description: 'Builds its economy, plans raids and trades, and competes for titles and honors.' },
  { id: 'expert', name: 'Grandmaster', description: 'Our strongest AI. Plans its economy around scarce resources and long-term scoring.' },
];
export const DEFAULT_DIFFICULTY = 'hard';
export function normalizeDifficulty(value) {
  return DIFFICULTIES.some(d => d.id === value) ? value : DEFAULT_DIFFICULTY;
}
