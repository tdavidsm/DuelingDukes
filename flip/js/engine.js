// Dueling Dukes: Flip — the rules, as pure functions on a plain state object.
//
// A turn has no phases: play any card from your hand (choosing its side), buy
// from the supply, in any order, then end your turn. The first duke to reach the
// Favor target triggers the last round; the most Favor wins.

import { CARD, RES, HAND_SIZE, STARTING_DECK, RESOURCE_CARDS, supplyCounts } from './cards.js';

export const STATE_VERSION = 1;
export const DEFAULT_TARGET = 15;
export const MAX_ROUNDS = 80;

function rand(state) {
  let t = (state.rng = (state.rng + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export function shuffle(state, arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand(state) * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
const emptyPool = () => Object.fromEntries(RES.map((r) => [r, 0]));

export function newGame({ players, seed = (Math.random() * 2 ** 31) | 0, target = DEFAULT_TARGET, handSize = HAND_SIZE }) {
  const state = {
    v: STATE_VERSION, seed, rng: seed, nextUid: 1, round: 1, turn: 0, target, handSize,
    finalRound: false, ended: false, log: [], supply: supplyCounts(players.length), players: [],
  };
  for (const p of players) {
    const pl = {
      name: p.name, bot: !!p.bot, color: p.color || null, style: p.style || null,
      deck: shuffle(state, STARTING_DECK.map((id) => ({ u: state.nextUid++, id }))),
      hand: [], discard: [], play: [], favor: 0, favorBy: {}, pool: emptyPool(), unlock: {}, turns: 0, bought: [],
    };
    state.players.push(pl);
    draw(state, pl, handSize);
  }
  log(state, 'Round 1 begins.');
  return state;
}

export const current = (state) => state.players[state.turn];
export const ownedCards = (pl) => [...pl.deck, ...pl.hand, ...pl.discard, ...pl.play];
function log(state, text, who = null) {
  state.log.push({ r: state.round, who, text });
  if (state.log.length > 400) state.log.splice(0, state.log.length - 400);
}

export function draw(state, pl, n) {
  for (let i = 0; i < n; i++) {
    if (!pl.deck.length) {
      if (!pl.discard.length) return;
      pl.deck = shuffle(state, pl.discard);
      pl.discard = [];
    }
    pl.hand.push(pl.deck.shift());
  }
}

export const canPay = (pool, cost) => Object.entries(cost).every(([r, n]) => pool[r] >= n);
const pay = (pool, cost) => { for (const [r, n] of Object.entries(cost)) pool[r] -= n; };

// Can this side do anything right now? (A side you cannot pay for does nothing.)
export function sideWorks(pl, id, side) {
  const fx = CARD[id].sides[side].fx;
  if (fx.pay && !canPay(pl.pool, fx.pay)) return false;
  if (fx.payAny && Object.values(pl.pool).reduce((x, y) => x + y, 0) < fx.payAny) return false;
  if (fx.discardFor && pl.hand.length - 1 < fx.discardFor.n) return false;
  return true;
}

export function canBuy(state, pl, id) {
  const d = CARD[id];
  if (!(state.supply[id] > 0)) return false;
  if (!canPay(pl.pool, d.cost)) return false;
  if (d.needs && !(pl.unlock[id] > 0)) return false;
  return true;
}

// Actions: { type: 'play', u, side, res: [..] for 'any', pick: resource card id for gainResource,
//            discard: [uids] for discardFor }, { type: 'buy', id }, { type: 'endTurn' }
export function apply(state, a) {
  if (state.ended) throw new Error('The game is over.');
  const pl = current(state);
  if (a.type === 'play') return doPlay(state, pl, a);
  if (a.type === 'buy') return doBuy(state, pl, a.id);
  if (a.type === 'endTurn') return doEnd(state, pl);
  throw new Error('Unknown action ' + a.type);
}

function doPlay(state, pl, a) {
  const i = pl.hand.findIndex((c) => c.u === a.u);
  if (i < 0) throw new Error('That card is not in your hand.');
  if (a.side !== 0 && a.side !== 1) throw new Error('Choose a side.');
  const card = pl.hand[i];
  const side = CARD[card.id].sides[a.side];
  const fx = side.fx;
  // check the choices before changing anything
  if (fx.any && (!Array.isArray(a.res) || a.res.length !== fx.any || !a.res.every((r) => RES.includes(r)))) throw new Error(`Choose ${fx.any} resource${fx.any > 1 ? 's' : ''}.`);
  const works = sideWorks(pl, card.id, a.side);
  if (works && fx.payAny) {
    const need = {};
    for (const r of a.payRes || []) need[r] = (need[r] || 0) + 1;
    if (!Array.isArray(a.payRes) || a.payRes.length !== fx.payAny || !canPay(pl.pool, need)) throw new Error(`Choose ${fx.payAny} resources you have to pay.`);
  }
  if (works && fx.discardFor) {
    const ds = a.discard || [];
    if (ds.length !== fx.discardFor.n || new Set(ds).size !== ds.length || ds.includes(card.u) || !ds.every((u) => pl.hand.some((c) => c.u === u))) {
      throw new Error(`Choose ${fx.discardFor.n} other cards in your hand to discard.`);
    }
  }
  if (works && fx.gainResource && !RESOURCE_CARDS.some((r) => state.supply[r] > 0)) { /* nothing left to gain */ }
  pl.hand.splice(i, 1);
  pl.play.push({ ...card, side: a.side });
  if (!works) { log(state, `played ${side.name} (it does nothing).`, state.turn); return; }
  log(state, `played ${side.name}.`, state.turn);
  if (fx.pay) pay(pl.pool, fx.pay);
  if (fx.payAny) for (const r of a.payRes) pl.pool[r] -= 1;
  if (fx.gain) for (const [r, n] of Object.entries(fx.gain)) pl.pool[r] += n;
  if (fx.any) for (const r of a.res) pl.pool[r] += 1;
  if (fx.draw) draw(state, pl, fx.draw);
  if (fx.favor) gainFavor(state, pl, fx.favor, side.name);
  if (fx.unlock) pl.unlock[fx.unlock] = (pl.unlock[fx.unlock] || 0) + 1;
  if (fx.gainResource) {
    const pick = RESOURCE_CARDS.includes(a.pick) && state.supply[a.pick] > 0 ? a.pick : RESOURCE_CARDS.find((r) => state.supply[r] > 0);
    if (pick) {
      state.supply[pick] -= 1;
      pl.hand.push({ u: state.nextUid++, id: pick });
      log(state, `took ${CARD[pick].name} into hand.`, state.turn);
    }
  }
  if (fx.discardFor) {
    for (const u of a.discard) {
      const k = pl.hand.findIndex((c) => c.u === u);
      pl.discard.push(...pl.hand.splice(k, 1));
    }
    gainFavor(state, pl, fx.discardFor.favor, side.name);
  }
}

function gainFavor(state, pl, n, from) {
  pl.favor += n;
  pl.favorBy = pl.favorBy || {};
  pl.favorBy[from] = (pl.favorBy[from] || 0) + n;
  log(state, `gained ${n} Favor (${pl.favor}).`, state.turn);
}

function doBuy(state, pl, id) {
  const d = CARD[id];
  if (!d) throw new Error('No such card.');
  if (!(state.supply[id] > 0)) throw new Error(`No ${d.name} left.`);
  if (!canPay(pl.pool, d.cost)) throw new Error(`You cannot afford ${d.name}.`);
  if (d.needs && !(pl.unlock[id] > 0)) throw new Error(`${d.name} needs a ${d.needsSide} played this turn.`);
  pay(pl.pool, d.cost);
  if (d.needs) pl.unlock[id] -= 1;
  state.supply[id] -= 1;
  pl.discard.push({ u: state.nextUid++, id });
  pl.bought.push(id);
  log(state, `bought ${d.name}.`, state.turn);
}

function doEnd(state, pl) {
  pl.discard.push(...pl.play.map(({ u, id }) => ({ u, id })), ...pl.hand);
  pl.play = []; pl.hand = [];
  pl.pool = emptyPool(); pl.unlock = {}; pl.bought = [];
  pl.turns += 1;
  draw(state, pl, state.handSize || HAND_SIZE);
  if (!state.finalRound && pl.favor >= state.target) {
    state.finalRound = true;
    log(state, `${pl.name} has reached ${state.target} Favor: this is the final round.`);
  }
  state.turn += 1;
  if (state.turn >= state.players.length) {
    state.turn = 0;
    if (state.finalRound || state.round >= MAX_ROUNDS) return endGame(state);
    state.round += 1;
    log(state, `Round ${state.round} begins.`);
  }
}

function endGame(state) {
  state.ended = true;
  const best = Math.max(...state.players.map((p) => p.favor));
  state.winners = state.players.map((p, i) => i).filter((i) => state.players[i].favor === best);
  log(state, `The game is over. ${state.winners.map((i) => state.players[i].name).join(' and ')} ${state.winners.length > 1 ? 'share' : 'wins'} with ${best} Favor.`);
}

export function clone(state) {
  return {
    ...state, log: [], supply: { ...state.supply },
    players: state.players.map((p) => ({
      ...p, deck: [...p.deck], hand: [...p.hand], discard: [...p.discard], play: [...p.play],
      pool: { ...p.pool }, unlock: { ...p.unlock }, bought: [...p.bought], favorBy: { ...(p.favorBy || {}) },
    })),
  };
}
