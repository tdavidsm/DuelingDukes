// One computer style against another, seats alternating.
//   node flip/test/styles.mjs citybuilder standard [games]
import { newGame } from '../js/engine.js';
import { botTurn, STYLES } from '../js/bot.js';
const [a, b] = [process.argv[2] || 'citybuilder', process.argv[3] || 'standard'];
const games = +(process.argv[4] || 60);
let wins = 0; let rounds = 0; const by = {}; let margin = 0;
for (let g = 0; g < games; g++) {
  const me = g % 2;
  const s = newGame({ seed: 8080 + g * 7919, players: [{ name: 'X', bot: true }, { name: 'Y', bot: true }] });
  while (!s.ended) botTurn(s, { rollouts: 4, bias: STYLES[s.turn === me ? a : b].bias });
  if (s.winners.includes(me)) wins += s.winners.length > 1 ? 0.5 : 1;
  rounds += s.round; margin += s.players[me].favor - s.players[1 - me].favor;
  for (const [k, v] of Object.entries(s.players[me].favorBy || {})) by[k] = (by[k] || 0) + v;
}
const tot = Object.values(by).reduce((x, y) => x + y, 0);
console.log(`${a} vs ${b}: ${a} wins ${(100 * wins / games).toFixed(0)}% of ${games}, ${(rounds / games).toFixed(1)} rounds, average lead ${(margin / games).toFixed(1)}`);
console.log(`  ${a}'s Favor from: ` + Object.entries(by).sort((x, y) => y[1] - x[1]).map(([k, v]) => `${k} ${(100 * v / tot).toFixed(0)}%`).join(', '));
