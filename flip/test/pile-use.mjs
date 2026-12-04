// How many of each card computer games buy, to size a printed set.
//   node flip/test/pile-use.mjs [games] [players]
import { newGame } from '../js/engine.js';
import { botTurn, STYLES } from '../js/bot.js';
import { CARDS } from '../js/cards.js';

const games = +(process.argv[2] || 20);
const n = +(process.argv[3] || 2);
const max = {}; const sum = {}; const over = {};
for (let g = 0; g < games; g++) {
  const s = newGame({ seed: 4242 + g * 7, players: Array.from({ length: n }, (_, i) => ({ name: 'P' + i, bot: true, style: i % 2 ? 'citybuilder' : 'standard' })) });
  const start = { ...s.supply };
  while (!s.ended) botTurn(s, { rollouts: 3, bias: STYLES[s.players[s.turn].style].bias });
  for (const id of Object.keys(start)) {
    const used = start[id] - s.supply[id];
    max[id] = Math.max(max[id] || 0, used); sum[id] = (sum[id] || 0) + used;
  }
  void over;
}
for (const d of CARDS.filter((x) => x.group !== 'expansion')) console.log(d.name.padEnd(24), 'bought: average', (sum[d.id] / games).toFixed(1), ' most', max[d.id]);
