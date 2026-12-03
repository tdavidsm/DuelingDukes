// Game length for a rule variant at several player counts.
//   VARIANT='{...}' node flip/test/lengths.mjs [games] [target]
import { newGame } from '../js/engine.js';
import { botTurn } from '../js/bot.js';
import { CARD } from '../js/cards.js';
if (process.env.VARIANT) {
  for (const [id, sides] of Object.entries(JSON.parse(process.env.VARIANT))) {
    for (const [k, fx] of Object.entries(sides)) for (const [key, val] of Object.entries(fx)) {
      if (val === null) delete CARD[id].sides[+k].fx[key]; else CARD[id].sides[+k].fx[key] = val;
    }
  }
}
const games = +(process.argv[2] || 20); const target = +(process.argv[3] || 12);
for (const n of [2, 3, 4]) {
  const rounds = []; let first = 0;
  for (let g = 0; g < games; g++) {
    const s = newGame({ seed: 123 + g * 7919, target, handSize: +(process.env.HAND || 5), players: Array.from({ length: n }, (_, i) => ({ name: 'P' + i, bot: true })) });
    let guard = 0;
    while (!s.ended && guard++ < 4000) botTurn(s, { rollouts: 4 });
    rounds.push(s.round);
    if (s.winners.length === 1 && s.winners[0] === 0) first++;
  }
  rounds.sort((a, b) => a - b);
  console.log(`${n} players, target ${target}: ${(rounds.reduce((a, b) => a + b, 0) / games).toFixed(1)} rounds (${rounds[Math.floor(games * 0.1)]}-${rounds[Math.floor(games * 0.9)]}), first seat wins ${(100 * first / games).toFixed(0)}% (fair ${(100 / n).toFixed(0)}%)`);
}
