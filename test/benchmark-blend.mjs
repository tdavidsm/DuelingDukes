// Measures an in-between AI level against its two neighbours, to tune how many
// years the stronger neighbour plays.
//   node test/benchmark-blend.mjs <squire|marshal> [even games=60] [share] [seedBase=731000]
// Plays the blend against its weaker neighbour, then its stronger neighbour against
// the blend, on paired seats and identical maps. A well-tuned step sits midway:
// the blend beats the weaker as often as the stronger beats the blend. Ties are
// non-wins.
import assert from 'node:assert/strict';
import * as E from '../js/engine/engine.js';
import * as D from '../js/engine/data.js';
import { BLENDS } from '../js/engine/difficulty.js';
import { botAction, fallbackAction, levelFor } from '../js/engine/bot.js';

const level = process.argv[2] || 'squire';
const blend = BLENDS[level];
assert(blend, 'Choose squire or marshal');
const games = Number(process.argv[3] || 60);
const share = process.argv[4] !== undefined ? Number(process.argv[4]) : blend.share;
const seedBase = Number(process.argv[5] || 731000);
assert(games > 0 && games % 2 === 0, 'Use a positive even game count');

// The blend's decisions with the share under test, so it can be tuned without editing the file.
const play = (state, pid, difficulty) => {
  if (difficulty !== level) return botAction(state, pid, difficulty);
  return botAction(state, pid, levelFor(state, pid, level, share));
};

function match(a, b) {
  let winsA = 0;
  for (let g = 0; g < games; g++) {
    const seatA = 'p' + (g % 2);
    const seed = seedBase + Math.floor(g / 2) * 37;
    const style = ['lake', 'coast', 'random'][Math.floor(g / 2) % 3];
    const s = E.createGame({ players: [0, 1].map((i) => ({ id: 'p' + i, name: 'Bot ' + i, color: D.PLAYER_COLORS[i].id })), seed, style });
    let steps = 0;
    while (s.phase !== 'ended' && s.year <= 60 && steps++ < 60000) {
      const pid = E.waitingOn(s)[0];
      let act = play(s, pid, pid === seatA ? a : b);
      if (!act || E.apply(s, pid, act)) { act = fallbackAction(s, pid); assert(act && !E.apply(s, pid, act), 'no legal move'); }
    }
    assert.equal(s.phase, 'ended', `game ${g + 1} did not finish`);
    if (E.score(s, seatA).total > E.score(s, seatA === 'p0' ? 'p1' : 'p0').total) winsA++;
  }
  return winsA / games;
}

const started = performance.now();
const overWeaker = match(level, blend.weaker);
const strongerOver = match(blend.stronger, level);
console.log(JSON.stringify({ level, share, games, [`${level} beats ${blend.weaker}`]: overWeaker, [`${blend.stronger} beats ${level}`]: strongerOver,
  gap: Math.round((overWeaker - strongerOver) * 100) / 100, seconds: Math.round((performance.now() - started) / 1000) }));
