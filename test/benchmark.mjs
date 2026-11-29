// Frozen opponent from commit 88f84879f32c4921e885b302670395531d03b9c0.
// node test/benchmark.mjs [games=100] [seedBase=51000]
// Pairs use identical seeds/maps and exchange which seat runs the improved AI.
// Tied scores count as non-wins; no credit for the game's gold tiebreaker.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import * as E from '../js/engine/engine.js';
import * as D from '../js/engine/data.js';
import { botAction } from '../js/engine/bot.js';

const original = readFileSync(new URL('./fixtures/original-bot.txt', import.meta.url), 'utf8');
assert.equal(createHash('sha256').update(original).digest('hex'), '552e0243e2cb5777bf468336936b4a630d8c9794c2fcc35f35d863d41509e6e3', 'Original opponent fixture changed');
const source = original.replaceAll("'./", "'" + new URL('../js/engine/', import.meta.url).href);
const { botAction: originalBot } = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
const games = Number(process.argv[2] || 100);
const seedBase = Number(process.argv[3] || 51000);
assert(Number.isInteger(games) && games > 0 && games % 2 === 0, 'Use a positive even game count for paired seats');
assert(Number.isInteger(seedBase), 'Seed must be an integer');
const results = [];
const started = performance.now();
for (let g = 0; g < games; g++) {
  const improved = 'p' + (g % 2);
  const seed = seedBase + Math.floor(g / 2) * 37;
  const style = ['lake', 'coast', 'random'][Math.floor(g / 2) % 3];
  const s = E.createGame({ players: [0, 1].map(i => ({ id: 'p' + i, name: 'Bot ' + i, color: D.PLAYER_COLORS[i].id })), seed, style });
  let steps = 0;
  while (s.phase !== 'ended' && s.year <= 60 && steps++ < 60000) {
    const pid = E.waitingOn(s)[0];
    const a = (pid === improved ? botAction : originalBot)(s, pid);
    assert.equal(E.apply(s, pid, a), null, `Game ${g + 1}: illegal ${JSON.stringify(a)}`);
  }
  assert.equal(s.phase, 'ended', `Game ${g + 1} failed to finish`);
  const score = E.score(s, improved).total;
  const opponentScore = E.score(s, improved === 'p0' ? 'p1' : 'p0').total;
  results.push({ seed, style, seat: improved, score, opponentScore, years: s.year });
  console.log(`Game ${g + 1}: improved ${score}, original ${opponentScore}`);
}
const wins = results.filter(r => r.score > r.opponentScore).length;
const ties = results.filter(r => r.score === r.opponentScore).length;
console.log(JSON.stringify({ games, seedBase, wins, ties, losses: games - wins - ties,
  winRate: wins / games, originalSha256: createHash('sha256').update(original).digest('hex'),
  seconds: Math.round((performance.now() - started) / 1000),
  byMap: Object.fromEntries(['lake', 'coast', 'random'].map(style => {
    const group = results.filter(r => r.style === style);
    return [style, { games: group.length, wins: group.filter(r => r.score > r.opponentScore).length }];
  })), results }, null, 2));
// A failed target remains a failed benchmark, even if all games were legal.
process.exitCode = wins / games >= 0.9 ? 0 : 1;
