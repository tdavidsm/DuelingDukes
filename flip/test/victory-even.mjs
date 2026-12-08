// Are the three Victory cards about even? Base game only (no expansion cards).
//   node flip/test/victory-even.mjs [now|knights2|knights1to2|cath3|knights1to2+cath3] [games per pairing] [plain games]
// 1. Plain games between two standard computer dukes: Favor from each Victory side, and how
//    many of each Victory card get bought.
// 2. Three specialists, each pushing one Victory card, play each other in both seats.
//    If the cards are even, each specialist wins about half its games.
import { newGame } from '../js/engine.js';
import { botTurn, STYLES } from '../js/bot.js';
import { CARD } from '../js/cards.js';

const variant = process.argv[2] || 'now';
const perPair = +(process.argv[3] || 20);
const plain = +(process.argv[4] || 40);
// variants, joined with + (e.g. knights1to2+cath3)
for (const v of variant.split('+')) {
  if (v === 'knights2') CARD.soldiers_knights.sides[1].fx = { pay: { ore: 2 }, favor: 2 };
  if (v === 'knights1to2') CARD.soldiers_knights.sides[1].fx = { pay: { ore: 1 }, favor: 2 };
  if (v === 'cath3') CARD.church_cathedral.sides[1].fx = { discardFor: { n: 3, favor: 2 } };
}
const C = CARD.church_cathedral.sides[1].fx.discardFor;
const K = CARD.soldiers_knights.sides[1].fx;
console.log(`Knights: -${K.pay.ore} Ore, +${K.favor} Favor | Cathedral: discard ${C.n}, +${C.favor} Favor`);

const play = (styles, seed) => {
  const s = newGame({ seed, players: styles.map((st, i) => ({ name: 'P' + i, bot: true, style: st })) });
  while (!s.ended) botTurn(s, { rollouts: 3, bias: SPEC[s.players[s.turn].style].bias });
  return s;
};
const SPEC = {
  standard: STYLES.standard,
  knights: { bias: { soldiers_knights: 3, noble_merchant: 1.5, church_cathedral: 0.5, towns_cities: 0.5, deckCap: 19, side: { Knights: 1.5, Noble: 0.6, Cathedral: 0, City: 0 } } },
  cities: { bias: { towns_cities: 3, worker_artisan: 1.5, church_cathedral: 0.5, soldiers_knights: 0.5, deckCap: 19, side: { City: 1.5, Worker: 0.6, Cathedral: 0, Knights: 0 } } },
  cathedrals: { bias: { church_cathedral: 3, acolyte_scholar: 1.5, towns_cities: 0.5, soldiers_knights: 0.5, deckCap: 19, side: { Cathedral: 1.5, Acolyte: 0.6, City: 0, Knights: 0 } } },
};
const VSIDES = ['Knights', 'City', 'Cathedral'];
const VCARDS = ['soldiers_knights', 'towns_cities', 'church_cathedral'];

// 1. plain games
const by = {}; let total = 0; const bought = {}; let rounds = 0;
for (let g = 0; g < plain; g++) {
  const s = newGame({ seed: 9000 + g * 13, players: [{ name: 'A', bot: true, style: 'standard' }, { name: 'B', bot: true, style: 'standard' }] });
  const start = { ...s.supply };
  while (!s.ended) botTurn(s, { rollouts: 3, bias: STYLES.standard.bias });
  rounds += s.round;
  for (const p of s.players) for (const [k, v] of Object.entries(p.favorBy)) { by[k] = (by[k] || 0) + v; total += v; }
  for (const id of VCARDS) bought[id] = (bought[id] || 0) + start[id] - s.supply[id];
}
console.log(`Plain games (${plain}, two standard computers): ${(rounds / plain).toFixed(1)} rounds`);
console.log('  Favor from: ' + Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${(100 * v / total).toFixed(0)}%`).join(', '));
console.log('  Victory cards bought per game: ' + VCARDS.map((id) => `${CARD[id].name} ${(bought[id] / plain).toFixed(1)}`).join(', '));

// 2. specialists
const wins = { knights: 0, cities: 0, cathedrals: 0 }; const games = { knights: 0, cities: 0, cathedrals: 0 };
const favorOf = { knights: [], cities: [], cathedrals: [] };
const pairs = [['knights', 'cities'], ['knights', 'cathedrals'], ['cities', 'cathedrals']];
const lines = [];
for (const [a, b] of pairs) {
  let aw = 0;
  for (let g = 0; g < perPair; g++) {
    const order = g % 2 ? [b, a] : [a, b]; // swap seats every game
    const s = play(order, 5000 + g * 101 + a.length * 7 + b.length);
    s.players.forEach((p, i) => {
      const st = order[i];
      games[st]++; favorOf[st].push(p.favor);
      const share = s.winners.includes(i) ? 1 / s.winners.length : 0;
      wins[st] += share;
      if (st === a) aw += share;
    });
  }
  lines.push(`  ${a} vs ${b}: ${(100 * aw / perPair).toFixed(0)}% / ${(100 - 100 * aw / perPair).toFixed(0)}%`);
}
console.log(`Specialists (${perPair} games per pairing, seats swapped):`);
for (const l of lines) console.log(l);
console.log('  overall: ' + Object.keys(wins).map((k) => `${k} ${(100 * wins[k] / games[k]).toFixed(0)}% wins, ${(favorOf[k].reduce((x, y) => x + y, 0) / favorOf[k].length).toFixed(1)} Favor`).join(' | '));
