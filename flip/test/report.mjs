// Pace and decision report for Flip, with optional rule changes.
//   [VARIANT='{…}'] [HAND=5] [TARGET=15] node flip/test/report.mjs [name] [games] [players]
// Measures: rounds, cards played and bought per turn, how often a played card had
// two usable sides (a real choice), options open per decision, Favor sources,
// and how far behind the loser finished.
import { newGame, current, sideWorks, apply } from '../js/engine.js';
import { botAction, candidates } from '../js/bot.js';
import { CARD } from '../js/cards.js';

const name = process.argv[2] || 'rules';
const games = +(process.argv[3] || 30);
const nPlayers = +(process.argv[4] || 2);
if (process.env.VARIANT) {
  for (const [id, sides] of Object.entries(JSON.parse(process.env.VARIANT))) {
    for (const [k, fx] of Object.entries(sides)) for (const [key, val] of Object.entries(fx)) {
      if (key === 'cost') { CARD[id].cost = val; continue; }
      if (val === null) delete CARD[id].sides[+k].fx[key]; else CARD[id].sides[+k].fx[key] = val;
    }
  }
}
const target = +(process.env.TARGET || 15);
const hand = +(process.env.HAND || 5);

const rounds = []; const by = {}; let favorTotal = 0;
let turns = 0; let plays = 0; let buys = 0; let twoSided = 0; let decisions = 0; let options = 0; let scoringTurns = 0;
const margins = []; let firstWins = 0;
for (let g = 0; g < games; g++) {
  const s = newGame({ seed: 31337 + g * 7919, target, handSize: hand, players: Array.from({ length: nPlayers }, (_, i) => ({ name: 'P' + i, bot: true })) });
  let guard = 0;
  let turnFavor = current(s).favor; let who = s.turn;
  while (!s.ended && guard++ < 6000) {
    const pl = current(s);
    const cands = candidates(s);
    decisions++; options += new Set(cands.map((c) => c.type + (c.type === 'play' ? CARD[pl.hand.find((x) => x.u === c.u).id].id + c.side : c.id || ''))).size;
    const a = botAction(s, { rollouts: 4 });
    if (a.type === 'play') {
      plays++;
      const id = pl.hand.find((x) => x.u === a.u).id;
      if (sideWorks(pl, id, 0) && sideWorks(pl, id, 1)) twoSided++;
    }
    if (a.type === 'buy') buys++;
    if (a.type === 'endTurn') { turns++; if (pl.favor > turnFavor) scoringTurns++; }
    apply(s, a);
    if (s.turn !== who) { who = s.turn; turnFavor = current(s).favor; }
  }
  rounds.push(s.round);
  for (const p of s.players) for (const [k, v] of Object.entries(p.favorBy || {})) { by[k] = (by[k] || 0) + v; favorTotal += v; }
  const f = s.players.map((p) => p.favor).sort((a, b) => b - a);
  margins.push(f[0] - f[1]);
  if (s.winners.length === 1 && s.winners[0] === 0) firstWins++;
}
const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const sr = [...rounds].sort((a, b) => a - b);
console.log(`${name} (${nPlayers}p, target ${target}, hand ${hand}): ${avg(rounds).toFixed(1)} rounds (${sr[Math.floor(games * 0.1)]}-${sr[Math.floor(games * 0.9)]})` +
  ` | per turn: ${(plays / turns).toFixed(1)} plays, ${(buys / turns).toFixed(1)} buys, Favor on ${(100 * scoringTurns / turns).toFixed(0)}% of turns` +
  ` | two-way choices ${(100 * twoSided / plays).toFixed(0)}% of plays, ${(options / decisions).toFixed(1)} options per decision` +
  ` | margin ${avg(margins).toFixed(1)}, first seat ${(100 * firstWins / games).toFixed(0)}%`);
console.log('  Favor from: ' + Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${(100 * v / favorTotal).toFixed(0)}%`).join(', '));
