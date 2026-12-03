// One biased bot against plain bots, seats alternating.
//   node flip/test/strategies.mjs [games] [rollouts]
import { newGame } from '../js/engine.js';
import { botTurn } from '../js/bot.js';
import { CARD } from '../js/cards.js';

// optional rule patch: VARIANT='{"church_cathedral":{"1":{"discardFor":{"n":3,"favor":1}}}}'
if (process.env.VARIANT) {
  for (const [id, sides] of Object.entries(JSON.parse(process.env.VARIANT))) {
    for (const [k, fx] of Object.entries(sides)) Object.assign(CARD[id].sides[+k].fx, fx);
  }
  console.log('variant', process.env.VARIANT);
}

const games = +(process.argv[2] || 30);
const rollouts = +(process.argv[3] || 4);
const STRATS = {
  knights: { soldiers_knights: 3, stone_ore: 3, noble_merchant: 1.5 },
  cities: { towns_cities: 3, gold_food: 3, worker_artisan: 1.5 },
  artisans: { worker_artisan: 3, stone_ore: 3 },
  cathedrals: { church_cathedral: 3, acolyte_scholar: 1.5, rm_lux: 1.5 },
};
for (const [name, bias] of Object.entries(STRATS)) {
  let wins = 0; let rounds = 0;
  for (let g = 0; g < games; g++) {
    const s = newGame({ seed: 9000 + g * 104729, players: [{ name: 'A', bot: true }, { name: 'B', bot: true }] });
    const me = g % 2;
    let guard = 0;
    while (!s.ended && guard++ < 2000) botTurn(s, { rollouts, bias: s.turn === me ? bias : null });
    if (s.winners.includes(me)) wins += s.winners.length > 1 ? 0.5 : 1;
    rounds += s.round;
  }
  console.log(`${name.padEnd(11)} wins ${(100 * wins / games).toFixed(0)}% against a plain bot, ${(rounds / games).toFixed(1)} rounds`);
}
