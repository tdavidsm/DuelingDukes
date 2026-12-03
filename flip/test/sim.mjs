// Bot-against-bot games of Dueling Dukes: Flip.
//   node flip/test/sim.mjs [games] [players] [target] [rollouts]
import { newGame, ownedCards } from '../js/engine.js';
import { botTurn } from '../js/bot.js';
import { CARD, CARDS } from '../js/cards.js';

const games = +(process.argv[2] || 50);
const nPlayers = +(process.argv[3] || 2);
const target = +(process.argv[4] || 15);
const rollouts = +(process.argv[5] || 6);

const rounds = []; const firstWins = []; const deckSizes = []; const plays = {}; const buys = {};
const favorFrom = {};
for (let g = 0; g < games; g++) {
  const s = newGame({ seed: 4000 + g * 7919, target, players: Array.from({ length: nPlayers }, (_, i) => ({ name: 'P' + i, bot: true })) });
  let guard = 0;
  while (!s.ended && guard++ < 2000) {
    const before = s.log.length;
    botTurn(s, { rollouts });
    for (const l of s.log.slice(before)) {
      let m = /^played (.+?)\.?( \(|$)/.exec(l.text);
      if (m) plays[m[1]] = (plays[m[1]] || 0) + 1;
      m = /^bought (.+)\.$/.exec(l.text);
      if (m) buys[m[1]] = (buys[m[1]] || 0) + 1;
    }
  }
  rounds.push(s.round);
  firstWins.push(s.winners.length === 1 && s.winners[0] === 0 ? 1 : 0);
  for (const p of s.players) deckSizes.push(ownedCards(p).length);
}
const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const pct = (a, q) => [...a].sort((x, y) => x - y)[Math.floor(q * (a.length - 1))];
console.log(`${games} games, ${nPlayers} players, target ${target}, rollouts ${rollouts}`);
console.log(`rounds: avg ${avg(rounds).toFixed(1)}, 10-90% ${pct(rounds, 0.1)}-${pct(rounds, 0.9)}, min ${Math.min(...rounds)}, max ${Math.max(...rounds)}`);
console.log(`first seat wins outright: ${(100 * avg(firstWins)).toFixed(0)}%   final deck size avg ${avg(deckSizes).toFixed(1)}`);
const per = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${(v / games / nPlayers).toFixed(1)}`).join(', ');
console.log('plays per player per game: ' + per(plays));
console.log('buys per player per game:  ' + per(buys));
void CARD; void CARDS; void favorFrom;
