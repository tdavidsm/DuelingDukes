// Game recorder for Dueling Dukes: Flip. Every move is written into the game
// (state.rec), with what the player could see when they made it: hand, resources,
// Favor, what they may buy. Finished games are kept on this device (the last 50)
// and can be downloaded as a JSON file to study how people play.

import { CARDS, CARD } from './cards.js';
import { current, ownedCards } from './engine.js';

export const RECORD_VERSION = 1;
// Which computer duke played: records without this field come from before the fix of
// 3 December 2026, when computer dukes gave up once they fell behind.
export const BOT_VERSION = 'lean-2026-12-03';
const STORE_KEY = 'dd-flip.records';
const KEEP = 50;

export function startRecord(state) {
  state.rec = {
    v: RECORD_VERSION, game: 'Dueling Dukes: Flip', started: new Date().toISOString(),
    seed: state.seed, target: state.target, handSize: state.handSize, botVersion: BOT_VERSION,
    players: state.players.map((p) => ({ name: p.name, bot: p.bot, style: p.style || null })),
    // the rules in force, so a record still makes sense after the cards change
    kingdom: [...(state.kingdom || [])], experimental: [...(state.rules || [])],
    rules: CARDS.filter((d) => d.group !== 'expansion' || (state.kingdom || []).includes(d.id)).map((d) => ({ id: d.id, cost: d.cost, needs: d.needs || null, sides: d.sides.map((s) => ({ name: s.name, fx: s.fx })) })),
    moves: [],
  };
}

// Call just before applying an action that passed the rules.
export function noteMove(state, a) {
  if (!state.rec) return;
  const pl = current(state);
  const card = a.u != null ? pl.hand.find((c) => c.u === a.u) : null;
  const move = {
    r: state.round, seat: state.turn, bot: pl.bot,
    favor: pl.favor, pool: { ...pl.pool }, unlock: { ...pl.unlock },
    hand: pl.hand.map((c) => c.id), played: pl.play.map((c) => CARD[c.id].sides[c.side].name),
    draw: pl.deck.length, discard: pl.discard.length, owned: ownedCards(pl).length,
    rivals: state.players.filter((p, i) => i !== state.turn).map((p) => p.favor),
    a: a.type,
  };
  if (a.type === 'play') {
    move.card = card.id;
    move.side = CARD[card.id].sides[a.side].name;
    if (a.res) move.res = a.res;
    if (a.payRes) move.payRes = a.payRes;
    if (a.pick) move.pick = a.pick;
    const ids = (us) => us.map((u) => (pl.hand.find((c) => c.u === u) || {}).id);
    if (a.discard) move.discarded = ids(a.discard);
    if (a.trash) move.removed = ids(a.trash);
    if (a.cycle) move.cycled = ids(a.cycle);
    if (a.keep) move.keep = a.keep;
    if (a.from != null) move.fromDiscard = (pl.discard.find((c) => c.u === a.from) || {}).id;
    if (a.target != null) { const t = pl.play.find((c) => c.u === a.target); if (t) move.target = CARD[t.id].sides[t.side].name; }
  }
  if (a.type === 'resolve') move.cards = (a.uids || []).map((u) => (pl.hand.find((c) => c.u === u) || {}).id);
  if (a.type === 'buy') move.card = a.id;
  state.rec.moves.push(move);
}

export function finishRecord(state) {
  const rec = state.rec;
  if (!rec || rec.result) return;
  rec.result = {
    ended: new Date().toISOString(), rounds: state.round,
    favor: state.players.map((p) => p.favor), favorBy: state.players.map((p) => p.favorBy || {}),
    decks: state.players.map((p) => ownedCards(p).map((c) => c.id)),
    winners: state.winners,
  };
  const all = savedRecords();
  all.push(rec);
  try { localStorage.setItem(STORE_KEY, JSON.stringify(all.slice(-KEEP))); } catch { /* storage full or blocked */ }
}

export function savedRecords() {
  try { return JSON.parse(localStorage.getItem(STORE_KEY)) || []; } catch { return []; }
}
export function clearRecords() { try { localStorage.removeItem(STORE_KEY); } catch { /* */ } }

export function download(obj, filename) {
  const blob = new Blob([JSON.stringify(obj, null, 1)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.append(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
export const stamp = () => new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
