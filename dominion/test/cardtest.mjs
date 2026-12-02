// Card strength: for each market card, a bot that favours it (and finds it in the
// opening market) plays a plain bot, seats swapped each game.
//   node dominion/test/cardtest.mjs [gamesPerCard] [players] [onlyIds]

import { newGame, ownedCards } from '../js/engine.js';
import { botTurn } from '../js/bot.js';
import { CARDS, marketDeckIds } from '../js/cards.js';

const per = +(process.argv[2] || 40);
const nPlayers = +(process.argv[3] || 2);
const only = process.argv[4] ? process.argv[4].split(',') : null;
const market = CARDS.filter((c) => c.group === 'market' && (!only || only.includes(c.id)));

const rows = [];
for (const card of market) {
  let wins = 0; let got = 0; let rounds = 0;
  for (let g = 0; g < per; g++) {
    const seed = 50000 + g * 104729;
    const favSeat = g % nPlayers;
    // the favoured card goes to the top of the market deck; the rest are shuffled by the game
    const ids = marketDeckIds();
    ids.splice(ids.indexOf(card.id), 1);
    const state = newGame({
      seed, marketIds: ids,
      players: Array.from({ length: nPlayers }, (_, i) => ({ name: 'P' + i, bot: true, style: 'balanced' })),
    });
    // put it face up in a random slot
    const slot = g % state.market.length;
    state.marketDeck.push(state.market[slot]);
    state.market[slot] = card.id;
    state.players[favSeat].favorite = card.id;
    let guard = 0;
    while (!state.ended && guard++ < 5000) botTurn(state);
    rounds += state.round;
    if (state.winners.includes(favSeat)) wins += state.winners.length > 1 ? 0.5 : 1;
    if (ownedCards(state.players[favSeat]).some((c) => c.id === card.id)) got++;
  }
  rows.push({ name: card.name, win: wins / per, got: got / per, rounds: rounds / per });
}
rows.sort((a, b) => b.win - a.win);
console.log(`${per} games per card, ${nPlayers} players (fair ${(100 / nPlayers).toFixed(0)}%)`);
for (const r of rows) console.log(`  ${r.name.padEnd(22)} ${(100 * r.win).toFixed(0).padStart(3)}%   bought in ${(100 * r.got).toFixed(0).padStart(3)}%   ${r.rounds.toFixed(1)} rounds`);
