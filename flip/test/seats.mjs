// Seat fairness: who wins from each seat, with an optional head start for later seats.
//   [CATH=1] node flip/test/seats.mjs none|favor|gentle|card|card2|four|gold [games] [players]
//   CATH=1 makes the Cathedral cost 1 Luxuries and 1 Stone.
import { newGame, draw } from '../js/engine.js';
import { botTurn } from '../js/bot.js';
import { CARD } from '../js/cards.js';
const [fix, games, n] = [process.argv[2], +process.argv[3] || 40, +process.argv[4] || 2];
if (process.env.CATH) CARD.church_cathedral.sides[1].fx.pay = { lux: 1, stone: 1 };
const wins = new Array(n).fill(0); let rounds = 0; let trigWins = 0;
for (let g = 0; g < games; g++) {
  const s = newGame({ seed: 4242 + g * 7919, target: 15, players: Array.from({ length: n }, (_, i) => ({ name: 'P' + i, bot: true })) });
  s.players.forEach((p, i) => {
    if (fix === 'favor') p.favor = i;                 // later seats start with 1, 2, 3 Favor
    if (fix === 'four' && i === 0) p.deck.unshift(p.hand.pop()); // the first player starts with 4 cards
    if (fix === 'gold' && i > 0) p.pool.gold += 1;     // later players start their first turn with 1 Gold
    if (fix === 'gentle') p.favor = [0, 1, 1, 2][i];  // 0, 1, 1, 2
    if (fix === 'card') draw(s, p, i ? 1 : 0);        // later seats draw a 6th card for their first turn
    if (fix === 'card2') draw(s, p, i);               // later seats draw 1, 2, 3 extra cards for their first turn
  });
  let trig = null;
  while (!s.ended) { const who = s.turn; botTurn(s, { rollouts: 3 }); if (trig === null && s.finalRound) trig = who; }
  rounds += s.round;
  for (const w of s.winners) wins[w] += 1 / s.winners.length;
  if (s.winners.includes(trig)) trigWins++;
}
console.log(`${fix}${process.env.CATH ? ' +cathedral cost' : ''}, ${n}p: seat wins ${wins.map((w) => (100 * w / games).toFixed(0) + '%').join(' / ')}, ${(rounds / games).toFixed(1)} rounds, trigger wins ${(100 * trigWins / games).toFixed(0)}%`);
