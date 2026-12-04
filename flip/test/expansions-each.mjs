// Plays every side of every expansion card, with each choice the computer would try for it,
// from a hand and pool where it can work. Fails loudly on any engine error.
//   node flip/test/expansions-each.mjs
import { newGame, apply, clone, current, sideWorks } from '../js/engine.js';
import { candidates } from '../js/bot.js';
import { CARD } from '../js/cards.js';
import { EXPANSION_CARDS, EXPANSION_IDS } from '../js/expansions.js';

let ok = 0; const fails = []; const idle = [];
for (const d of EXPANSION_CARDS) {
  d.sides.forEach((sd, side) => {
    const s = newGame({ seed: 5, players: [{ name: 'A' }, { name: 'B' }], kingdom: EXPANSION_IDS });
    const pl = current(s);
    for (const r of Object.keys(pl.pool)) pl.pool[r] = 4;
    pl.hand.push({ u: 9001, id: d.id }, { u: 9002, id: 'soldiers_knights' }, { u: 9003, id: 'church_cathedral' });
    // something in play for replays, and something in the discard pile
    if (sd.fx.replay) { apply(s, { type: 'play', u: 9002, side: 1 }); }
    pl.discard.push({ u: 9004, id: 'towns_cities' });
    if (!sideWorks(pl, d.id, side, s, 9001)) { idle.push(sd.name); return; }
    const cands = candidates(s, null).filter((a) => a.type === 'play' && a.u === 9001 && a.side === side);
    if (!cands.length) { fails.push(`${sd.name}: no candidate`); return; }
    for (const a of cands) {
      const t = clone(s);
      try {
        apply(t, a);
        const p = current(t);
        if (p.pending) apply(t, candidates(t, null)[0]);
        if (sd.fx.discount || sd.fx.unlock) for (const id of EXPANSION_IDS) if (t.supply[id] > 0) { try { apply(t, { type: 'buy', id }); break; } catch { /* not affordable */ } }
        apply(t, { type: 'endTurn' });
        apply(t, { type: 'endTurn' });
        ok++;
      } catch (e) { fails.push(`${sd.name} ${JSON.stringify(a)}: ${e.message}`); }
    }
  });
}
console.log(`${ok} plays fine; ${fails.length} failed; sides that could not work in the test hand: ${idle.join(', ') || 'none'}`);
for (const f of fails) console.log('  FAIL', f);
void CARD;
if (fails.length) process.exit(1);
