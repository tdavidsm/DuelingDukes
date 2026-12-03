// Rebalance tests for Flip: one rule variant per run.
//   VARIANT='{"church_cathedral":{"1":{"pay":{"lux":1}}}}' node flip/test/rebalance.mjs [name] [games]
// Reports game length and where Favor comes from (plain bots), and how a bot that
// commits to one line does against a plain bot.
import { newGame } from '../js/engine.js';
import { botTurn } from '../js/bot.js';
import { CARD } from '../js/cards.js';

const name = process.argv[2] || 'baseline';
const games = +(process.argv[3] || 24);
const rollouts = 4;
if (process.env.VARIANT) {
  for (const [id, sides] of Object.entries(JSON.parse(process.env.VARIANT))) {
    for (const [k, fx] of Object.entries(sides)) {
      for (const [key, val] of Object.entries(fx)) {
        if (val === null) delete CARD[id].sides[+k].fx[key]; else CARD[id].sides[+k].fx[key] = val;
      }
    }
  }
}
const STRATS = {
  Knights: { soldiers_knights: 3, stone_ore: 2, noble_merchant: 1.5 },
  Cities: { towns_cities: 3, gold_food: 2, worker_artisan: 1.5 },
  Artisans: { worker_artisan: 3, stone_ore: 2 },
  Cathedrals: { church_cathedral: 3, acolyte_scholar: 1.5, rm_lux: 1.5 },
};

function play(seed, biasFor) {
  const s = newGame({ seed, target: +(process.env.TARGET || 15), handSize: +(process.env.HAND || 5), players: [{ name: 'A', bot: true }, { name: 'B', bot: true }] });
  let guard = 0;
  while (!s.ended && guard++ < 3000) botTurn(s, { rollouts, bias: biasFor ? biasFor(s.turn) : null });
  return s;
}

const rounds = []; const by = {}; let total = 0;
for (let g = 0; g < games; g++) {
  const s = play(70000 + g * 7919);
  rounds.push(s.round);
  for (const p of s.players) for (const [k, v] of Object.entries(p.favorBy || {})) { by[k] = (by[k] || 0) + v; total += v; }
}
const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const sorted = [...rounds].sort((a, b) => a - b);
const out = [`${name}: ${avg(rounds).toFixed(1)} rounds (${sorted[Math.floor(games * 0.1)]}-${sorted[Math.floor(games * 0.9)]}, max ${sorted[games - 1]})`];
out.push('  Favor from: ' + Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${(100 * v / total).toFixed(0)}%`).join(', '));
const strat = [];
for (const [sname, bias] of Object.entries(STRATS)) {
  let wins = 0;
  for (let g = 0; g < games; g++) {
    const me = g % 2;
    const s = play(90000 + g * 104729, (turn) => (turn === me ? bias : null));
    if (s.winners.includes(me)) wins += s.winners.length > 1 ? 0.5 : 1;
  }
  strat.push(`${sname} ${(100 * wins / games).toFixed(0)}%`);
}
out.push('  committed bot vs plain: ' + strat.join(', '));
console.log(out.join('\n'));
