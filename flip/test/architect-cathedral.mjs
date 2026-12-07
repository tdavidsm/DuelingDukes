// Royal Architect replaying a played Church as a Cathedral should score the Cathedral's Favor.
//   node flip/test/architect-cathedral.mjs
import { newGame, apply, current } from '../js/engine.js';

let bad = 0;
for (const others of [2, 3]) {
  const s = newGame({ seed: 1, kingdom: ['architect_coin'], players: [{ name: 'A' }, { name: 'B' }] });
  const pl = current(s);
  pl.hand = [{ u: 901, id: 'church_cathedral' }, { u: 902, id: 'architect_coin' }];
  for (let i = 0; i < others; i++) pl.hand.push({ u: 910 + i, id: 'gold_food' });
  pl.deck = [];
  pl.discard = [];
  apply(s, { type: 'play', u: 901, side: 0 }); // Church: draw 3 (nothing to draw here)
  apply(s, { type: 'play', u: 902, side: 0, target: 901, discard: [910, 911] }); // Architect: the Church again, as a Cathedral
  const ok = pl.favor === 2 && pl.discard.length === 2;
  if (!ok) bad++;
  console.log(`${others} other cards in hand: Favor ${pl.favor}, discarded ${pl.discard.length} ${ok ? 'ok' : 'WRONG'}`);
}
if (bad) process.exit(1);
