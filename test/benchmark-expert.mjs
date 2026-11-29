// Grandmaster versus the frozen Duke AI. Paired seats, identical seeds/maps.
// node test/benchmark-expert.mjs [even game count=100] [seed base=281000]
// Ties are non-wins. A result below 90% exits with failure.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import * as E from '../js/engine/engine.js';
import * as D from '../js/engine/data.js';
import { botAction } from '../js/engine/bot.js';
const manifest = JSON.parse(readFileSync(new URL('./fixtures/ai-versions.json', import.meta.url)));
for (const [file, expected] of Object.entries(manifest.frozen)) {
  const data = readFileSync(new URL('../js/engine/' + file, import.meta.url));
  assert.equal(createHash('sha256').update(data).digest('hex'), expected, 'Frozen opponent changed: ' + file);
}
const games = Number(process.argv[2] || 100);
const seedBase = Number(process.argv[3] || 281000);
assert(Number.isInteger(games) && games > 0 && games % 2 === 0, 'Use a positive even game count');
assert(Number.isInteger(seedBase), 'Seed must be an integer');
const results = [];
let decisionMs = 0, decisions = 0, maxDecisionMs = 0;
for (let g = 0; g < games; g++) {
  const expert = 'p' + g % 2;
  const seed = seedBase + Math.floor(g / 2) * 37;
  const style = ['lake', 'coast', 'random'][Math.floor(g / 2) % 3];
  const s = E.createGame({ players: [0, 1].map(i => ({ id: 'p' + i, name: 'Bot ' + i,
    color: D.PLAYER_COLORS[i].id, botDifficulty: 'p' + i === expert ? 'expert' : 'hard' })), seed, style });
  let steps = 0;
  while (s.phase !== 'ended' && s.year <= 60 && steps++ < 60000) {
    const pid = E.waitingOn(s)[0];
    const started = performance.now();
    const a = botAction(s, pid);
    if (pid === expert) {
      const elapsed = performance.now() - started;
      decisionMs += elapsed; decisions++; maxDecisionMs = Math.max(maxDecisionMs, elapsed);
    }
    assert.equal(E.apply(s, pid, a), null, `Illegal move in game ${g + 1}: ${JSON.stringify(a)}`);
  }
  assert.equal(s.phase, 'ended', `Game ${g + 1} did not finish`);
  const expertScore = E.score(s, expert).total;
  const dukeScore = E.score(s, expert === 'p0' ? 'p1' : 'p0').total;
  results.push({ seed, style, expertSeat: expert, expertScore, dukeScore, years: s.year });
  console.log(`Game ${g + 1}: Grandmaster ${expertScore}, Duke ${dukeScore}`);
}
const wins = results.filter(r => r.expertScore > r.dukeScore).length;
const ties = results.filter(r => r.expertScore === r.dukeScore).length;
console.log(JSON.stringify({ games, seedBase, wins, ties, losses: games - wins - ties, winRate: wins / games,
  frozenVersions: manifest.frozen, meanDecisionMs: decisionMs / decisions, maxDecisionMs,
  byMap: Object.fromEntries(['lake', 'coast', 'random'].map(style => {
    const group = results.filter(r => r.style === style);
    return [style, { games: group.length, wins: group.filter(r => r.expertScore > r.dukeScore).length }];
  })), results }, null, 2));
process.exitCode = wins / games >= 0.9 ? 0 : 1;
