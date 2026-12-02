// Bot-against-bot games for balance testing.
//   node dominion/test/sim.mjs [games] [players] [mode]
// modes: mixed (random styles), styles (style win rates), cards (owner win rates per market card),
//        favorites (a bot that loves one card against plain bots)

import { newGame, score, ownedCards, apply } from '../js/engine.js';
import { botTurn } from '../js/bot.js';
import { CARD, CARDS } from '../js/cards.js';

const games = +(process.argv[2] || 200);
const nPlayers = +(process.argv[3] || 2);
const mode = process.argv[4] || 'mixed';
const STYLES = ['balanced', 'military', 'builder', 'church'];

export function playGame(seed, seats) {
  const state = newGame({ seed, players: seats.map((s, i) => ({ name: 'P' + i, bot: true, style: s.style })) });
  state.players.forEach((p, i) => { p.favorite = seats[i].favorite || null; });
  let guard = 0;
  while (!state.ended && guard++ < 5000) botTurn(state);
  if (!state.ended) throw new Error('stuck at seed ' + seed);
  return state;
}

function invariants(state) {
  // every card accounted for
  const counts = {};
  for (const p of state.players) for (const c of ownedCards(p)) counts[c.id] = (counts[c.id] || 0) + 1;
  for (const id of ['knights', 'cities', 'cathedrals']) if ((counts[id] || 0) + state.supply[id] !== (nPlayers >= 3 ? 6 : 4)) throw new Error('lost ' + id);
}

const rounds = [];
const fpAll = [];
const margin = [];
const styleWins = {}; const styleGames = {};
const own = {}; // id -> { games, wins }
const buysPerTurn = [];
const firstWins = { n: 0 };
const favWins = {};

for (let g = 0; g < games; g++) {
  let seats;
  if (mode === 'favorites') {
    const market = CARDS.filter((c) => c.group === 'market');
    const fav = market[g % market.length].id;
    seats = Array.from({ length: nPlayers }, (_, i) => ({ style: 'balanced', favorite: i === g % nPlayers ? fav : null }));
  } else if (mode === 'styles') {
    seats = Array.from({ length: nPlayers }, (_, i) => ({ style: STYLES[(g + i) % 4] }));
  } else {
    seats = Array.from({ length: nPlayers }, () => ({ style: STYLES[Math.floor(Math.random() * 4)] }));
  }
  const s = playGame(1000 + g * 7919, seats);
  invariants(s);
  rounds.push(s.round);
  const scores = s.players.map(score);
  fpAll.push(...scores);
  const sorted = [...scores].sort((a, b) => b - a);
  margin.push(sorted[0] - sorted[1]);
  if (s.winners.length === 1 && s.winners[0] === 0) firstWins.n++;
  s.players.forEach((p, i) => {
    const win = s.winners.length === 1 && s.winners[0] === i ? 1 : s.winners.includes(i) ? 0.5 : 0;
    const st = seats[i].style;
    styleGames[st] = (styleGames[st] || 0) + 1;
    styleWins[st] = (styleWins[st] || 0) + win;
    const ids = new Set(ownedCards(p).map((c) => c.id));
    for (const id of ids) {
      if (CARD[id].group !== 'market') continue;
      own[id] = own[id] || { games: 0, wins: 0 };
      own[id].games++; own[id].wins += win;
    }
    if (seats[i].favorite) {
      const f = seats[i].favorite;
      favWins[f] = favWins[f] || { games: 0, wins: 0, owned: 0 };
      favWins[f].games++; favWins[f].wins += win; if (ids.has(f)) favWins[f].owned++;
    }
  });
  void apply; void buysPerTurn;
}

const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const pct = (a, p) => [...a].sort((x, y) => x - y)[Math.floor(p * (a.length - 1))];
console.log(`${games} games, ${nPlayers} players, mode ${mode}`);
console.log(`rounds: avg ${avg(rounds).toFixed(1)}, 10%-90% ${pct(rounds, 0.1)}-${pct(rounds, 0.9)}, min ${Math.min(...rounds)}, max ${Math.max(...rounds)}`);
console.log(`FP per player: avg ${avg(fpAll).toFixed(1)}; winning margin avg ${avg(margin).toFixed(1)}`);
console.log(`first seat wins (outright): ${(100 * firstWins.n / games).toFixed(0)}% (fair: ${(100 / nPlayers).toFixed(0)}%)`);
if (mode !== 'favorites') {
  console.log('style win rates: ' + Object.keys(styleGames).map((s) => `${s} ${(100 * styleWins[s] / styleGames[s]).toFixed(0)}% (${styleGames[s]})`).join(', '));
}
if (mode === 'cards' || mode === 'mixed') {
  const rows = Object.entries(own).map(([id, o]) => [id, o.games, o.wins / o.games]).sort((a, b) => b[2] - a[2]);
  console.log('owner win rate by market card (fair ' + (100 / nPlayers).toFixed(0) + '%):');
  for (const [id, n, w] of rows) console.log(`  ${CARD[id].name.padEnd(22)} ${(100 * w).toFixed(0).padStart(3)}%  owned in ${n}`);
}
if (mode === 'favorites') {
  const rows = Object.entries(favWins).map(([id, o]) => [id, o.games, o.wins / o.games, o.owned / o.games]).sort((a, b) => b[2] - a[2]);
  console.log('a bot that favours one card, against plain bots (fair ' + (100 / nPlayers).toFixed(0) + '%):');
  for (const [id, n, w, o] of rows) console.log(`  ${CARD[id].name.padEnd(22)} ${(100 * w).toFixed(0).padStart(3)}%  (${n} games, got it in ${(100 * o).toFixed(0)}%)`);
}
