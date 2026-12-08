// Dueling Dukes: Flip — the rules, as pure functions on a plain state object.
//
// A turn has no phases: play any card from your hand (choosing its side), buy
// from the supply, in any order, then end your turn. The first duke to reach the
// Favor target triggers the last round; the most Favor wins.

import { CARD, RES, HAND_SIZE, STARTING_DECK, RESOURCE_CARDS, supplyCounts, setRules } from './cards.js';
import { EXPERIMENT } from './experimental.js';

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

// rules: experimental rule ids (js/experimental.js); they stay in force until the next newGame or useRules.
export function newGame({ players, seed = (Math.random() * 2 ** 31) | 0, target = DEFAULT_TARGET, handSize = HAND_SIZE, kingdom = [], deal = 0, rules = [] }) {
  const state = {
    v: STATE_VERSION, seed, rng: seed, nextUid: 1, round: 1, turn: 0, target, handSize,
    finalRound: false, ended: false, log: [], supply: null, kingdom: [], players: [], rules: setRules(rules),
  };
  // expansion cards: all those chosen, or `deal` of them at random
  let k = [...new Set(kingdom)].filter((id) => CARD[id] && CARD[id].group === 'expansion');
  if (deal > 0 && deal < k.length) k = shuffle(state, k).slice(0, deal);
  state.kingdom = k;
  state.supply = supplyCounts(players.length, k);
  for (const p of players) {
    const pl = {
      name: p.name, bot: !!p.bot, color: p.color || null, style: p.style || null,
      deck: shuffle(state, STARTING_DECK.map((id) => ({ u: state.nextUid++, id }))),
      hand: [], discard: [], play: [], aside: [], favor: 0, favorBy: {}, pool: emptyPool(), unlock: {}, turns: 0, bought: [],
      saved: {}, curse: {}, free: {}, bonusDraw: {}, discount: 0, pending: null, protected: false,
    };
    state.players.push(pl);
    draw(state, pl, handSize);
  }
  log(state, 'Round 1 begins.');
  if (state.rules.length) log(state, `Experimental rules in this game: ${state.rules.map((id) => EXPERIMENT[id].text).join('; ')}.`);
  if (k.length) log(state, `Expansion cards in this game: ${k.map((id) => CARD[id].name).join(', ')}.`);
  return state;
}

// Put a saved game's experimental rules back in force (when resuming it).
export const useRules = (state) => setRules(state.rules || []);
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
const payCost = (pool, cost) => { for (const [r, n] of Object.entries(cost)) pool[r] -= n; };

// Cards played this turn that count for a `per` effect (the played row, this card included).
const PEOPLE_SIDES = ['Acolyte', 'Scholar', 'Worker', 'Artisan', 'Noble', 'Merchant'];
export function perCount(pl, per) {
  const played = pl.play.map((c) => ({ id: c.id, name: CARD[c.id].sides[c.side].name, group: CARD[c.id].group }));
  if (per.names) return played.filter((c) => per.names.includes(c.name)).length;
  switch (per.count) {
    case 'played': return played.length;
    case 'victoryDistinct': return new Set(played.filter((c) => c.group === 'victory').map((c) => c.id)).size;
    case 'victoryPlayed': return played.filter((c) => c.group === 'victory').length;
    case 'resourcePlayed': return played.filter((c) => c.group === 'resource').length;
    case 'resourceInHand': return pl.hand.filter((c) => CARD[c.id].group === 'resource').length;
    case 'peopleDistinct': return new Set(played.filter((c) => PEOPLE_SIDES.includes(c.name)).map((c) => c.name)).size;
    default: return 0;
  }
}
function perAmount(pl, per) {
  const n = perCount(pl, per);
  return per.min ? (n >= per.min ? 1 : 0) : Math.floor(n / (per.div || 1));
}
const isFree = (pl, name) => !!(pl.free && pl.free[name]);
const sideCost = (pl, side) => (isFree(pl, side.name) ? null : side.fx.pay);

// Cards in play that a replay side may target, and the side each would be played with.
export function replayTargets(pl, fx) {
  if (!fx.replay) return [];
  return pl.play.map((c) => ({ c, s: fx.replay.flip ? 1 - c.side : c.side }))
    .filter(({ c, s }) => {
      const side = CARD[c.id].sides[s];
      if (side.fx.replay) return false;
      if (fx.replay.names && !fx.replay.names.includes(CARD[c.id].sides[c.side].name)) return false;
      return true;
    });
}
export function trashable(pl, t, selfU) {
  return pl.hand.filter((c) => c.u !== selfU && (!t.group || CARD[c.id].group === t.group));
}

// Can this side do anything right now? (A side you cannot pay for does nothing.)
// `state` is only needed for effects that depend on the supply.
export function sideWorks(pl, id, side, state = null, selfU = null) {
  const sd = CARD[id].sides[side];
  return fxWorks(pl, sd, state, selfU);
}
function fxWorks(pl, sd, state, selfU) {
  const fx = sd.fx;
  const pay = sideCost(pl, sd);
  if (pay && !canPay(pl.pool, pay)) return false;
  if (fx.payAny && Object.values(pl.pool).reduce((x, y) => x + y, 0) < fx.payAny) return false;
  if (fx.discardFor && pl.hand.length - 1 < fx.discardFor.n) return false;
  if (pl.curse && pl.curse.embargo && (sd.name === 'Merchant' || sd.name === 'Town')) return false;
  if (fx.trash && fx.trash.min && trashable(pl, fx.trash, selfU).length < fx.trash.min) return false;
  if (fx.fromDiscard && !pl.discard.length) return false;
  if (fx.replay && !replayTargets(pl, fx).length) return false;
  if (fx.gainCard && state && !gainable(state, fx.gainCard).length) return false;
  return true;
}
export function gainable(state, g) {
  return Object.keys(state.supply).filter((id) => state.supply[id] > 0 && (g.ids ? g.ids.includes(id) : CARD[id].group === g.group));
}

// What this duke still lacks for a card's cost, after any discount.
function shortfall(pool, cost) {
  return Object.entries(cost).reduce((t, [r, n]) => t + Math.max(0, n - pool[r]), 0);
}
const unlockKey = (d) => d.unlockKey || d.id;
export function canBuy(state, pl, id) {
  const d = CARD[id];
  if (!(state.supply[id] > 0)) return false;
  if (shortfall(pl.pool, d.cost) > (pl.discount || 0)) return false;
  if (d.needs && !(pl.unlock[unlockKey(d)] > 0) && !(pl.unlock['*'] > 0)) return false;
  return true;
}

// Actions: { type: 'play', u, side, res: [..] for 'any', payRes: [..] for 'payAny', pick: card id (gainResource,
//            gainCard), discard: [uids] (discardFor), trash: [uids], cycle: [uids], keep: [res], from: uid in the
//            discard pile (fromDiscard), target: uid in play (replay; the target side's own choices go in the
//            same action) }, { type: 'resolve', uids } after a draw that asks for cards back,
//          { type: 'buy', id }, { type: 'endTurn' }
export function apply(state, a) {
  if (state.ended) throw new Error('The game is over.');
  const pl = current(state);
  if (pl.pending && a.type !== 'resolve') throw new Error(`First choose ${pl.pending.n} card${pl.pending.n > 1 ? 's' : ''} to ${pl.pending.kind === 'discard' ? 'discard' : 'put back on your draw pile'}.`);
  if (a.type === 'play') return doPlay(state, pl, a);
  if (a.type === 'resolve') return doResolve(state, pl, a);
  if (a.type === 'buy') return doBuy(state, pl, a.id);
  if (a.type === 'endTurn') return doEnd(state, pl);
  throw new Error('Unknown action ' + a.type);
}

// Check a side's choices before anything changes.
function checkChoices(state, pl, sd, a, selfU) {
  const fx = sd.fx;
  if (fx.any && (!Array.isArray(a.res) || a.res.length !== fx.any || !a.res.every((r) => RES.includes(r)))) throw new Error(`Choose ${fx.any} resource${fx.any > 1 ? 's' : ''}.`);
  if (fx.any && fx.anySame && new Set(a.res).size > 1) throw new Error('Choose resources of one kind.');
  if (fx.payAny) {
    const need = {};
    for (const r of a.payRes || []) need[r] = (need[r] || 0) + 1;
    if (!Array.isArray(a.payRes) || a.payRes.length !== fx.payAny || !canPay(pl.pool, need)) throw new Error(`Choose ${fx.payAny} resources you have to pay.`);
  }
  const inHand = (u) => u !== selfU && pl.hand.some((c) => c.u === u);
  const distinct = (xs) => new Set(xs).size === xs.length;
  if (fx.discardFor) {
    const ds = a.discard || [];
    if (ds.length !== fx.discardFor.n || !distinct(ds) || !ds.every(inHand)) throw new Error(`Choose ${fx.discardFor.n} other cards in your hand to discard.`);
  }
  if (fx.trash) {
    const ts = a.trash || [];
    const ok = trashable(pl, fx.trash, selfU).map((c) => c.u);
    if (ts.length > fx.trash.n || ts.length < (fx.trash.min || 0) || !distinct(ts) || !ts.every((u) => ok.includes(u))) {
      throw new Error(fx.trash.min ? `Choose ${fx.trash.min === fx.trash.n ? '' : 'at least '}${fx.trash.min} ${fx.trash.group ? 'Resource ' : ''}card${fx.trash.min > 1 ? 's' : ''} to remove.` : `Choose up to ${fx.trash.n} cards to remove.`);
    }
  }
  if (fx.cycle) {
    const cs = a.cycle || [];
    if (!distinct(cs) || !cs.every(inHand)) throw new Error('Choose cards in your hand to discard.');
  }
  if (fx.keep) {
    const need = {};
    for (const r of a.keep || []) need[r] = (need[r] || 0) + 1;
    if ((a.keep || []).length > fx.keep || !canPay(pl.pool, need)) throw new Error(`Choose up to ${fx.keep} of your resources to keep.`);
  }
  if (fx.fromDiscard && !pl.discard.some((c) => c.u === a.from)) throw new Error('Choose a card in your discard pile.');
  if (fx.gainCard && !gainable(state, fx.gainCard).includes(a.pick)) throw new Error('Choose a card to gain.');
}

function doPlay(state, pl, a) {
  const i = pl.hand.findIndex((c) => c.u === a.u);
  if (i < 0) throw new Error('That card is not in your hand.');
  if (a.side !== 0 && a.side !== 1) throw new Error('Choose a side.');
  const card = pl.hand[i];
  const sd = CARD[card.id].sides[a.side];
  const fx = sd.fx;
  const works = fxWorks(pl, sd, state, card.u);
  // check the choices before changing anything (resources of `any` even for a side that does nothing, as before)
  if (fx.any && !works && (!Array.isArray(a.res) || a.res.length !== fx.any)) throw new Error(`Choose ${fx.any} resource${fx.any > 1 ? 's' : ''}.`);
  let target = null;
  let targetWorks = false; // decided while the replaying card is still in hand, as when it was chosen
  if (works) {
    if (fx.replay) {
      target = replayTargets(pl, fx).find((t) => t.c.u === a.target);
      if (!target) throw new Error('Choose a card you played this turn.');
      const tsd = CARD[target.c.id].sides[target.s];
      targetWorks = fxWorks(pl, tsd, state, card.u);
      if (targetWorks) checkChoices(state, pl, tsd, a, card.u);
    } else checkChoices(state, pl, sd, a, card.u);
  }
  pl.hand.splice(i, 1);
  pl.play.push({ ...card, side: a.side });
  if (!works) {
    if (pl.curse && pl.curse.embargo && (sd.name === 'Merchant' || sd.name === 'Town')) log(state, `played ${sd.name}, but the embargo stops it.`, state.turn);
    else log(state, `played ${sd.name} (it does nothing).`, state.turn);
    return;
  }
  log(state, `played ${sd.name}.`, state.turn);
  if (target) {
    const tsd = CARD[target.c.id].sides[target.s];
    log(state, `played ${tsd.name} again.`, state.turn);
    if (targetWorks) runFx(state, pl, tsd, a, card);
  } else runFx(state, pl, sd, a, card);
  if (fx.setAside) {
    const k = pl.play.findIndex((c) => c.u === card.u);
    if (k >= 0) { pl.aside = pl.aside || []; pl.aside.push(pl.play.splice(k, 1)[0]); log(state, `set ${sd.name} aside for good.`, state.turn); }
  }
}

// Carry out a side's effect (its choices were checked already).
function runFx(state, pl, sd, a, self) {
  const fx = sd.fx;
  const pay = sideCost(pl, sd);
  if (pay) payCost(pl.pool, pay);
  if (fx.payAny) for (const r of a.payRes) pl.pool[r] -= 1;
  if (fx.gain) for (const [r, n] of Object.entries(fx.gain)) pl.pool[r] += n;
  if (fx.any) for (const r of a.res) pl.pool[r] += 1;
  const fromHand = (uids) => uids.map((u) => pl.hand.splice(pl.hand.findIndex((c) => c.u === u), 1)[0]);
  if (fx.trash && (a.trash || []).length) {
    const gone = fromHand(a.trash);
    pl.trashed = [...(pl.trashed || []), ...gone.map((c) => c.id)];
    log(state, `removed ${gone.map((c) => CARD[c.id].name).join(', ')} from the game.`, state.turn);
  }
  if (fx.cycle && (a.cycle || []).length) {
    pl.discard.push(...fromHand(a.cycle));
    draw(state, pl, a.cycle.length);
  }
  if (fx.reshuffle) { pl.deck = shuffle(state, [...pl.deck, ...pl.discard]); pl.discard = []; }
  if (fx.draw) draw(state, pl, fx.draw + ((pl.bonusDraw && pl.bonusDraw[sd.name]) || 0));
  if (fx.drawTo) draw(state, pl, Math.max(0, fx.drawTo - pl.hand.length));
  if (fx.fromDiscard) {
    const k = pl.discard.findIndex((c) => c.u === a.from);
    const c = pl.discard.splice(k, 1)[0];
    pl.hand.push(c);
    log(state, `took ${CARD[c.id].name} back from the discard pile.`, state.turn);
  }
  if (fx.favor) gainFavor(state, pl, fx.favor, sd.name);
  if (fx.per) {
    const k = perAmount(pl, fx.per);
    if (k && fx.per.favor) gainFavor(state, pl, k * fx.per.favor, sd.name);
    if (k && fx.per.gain) pl.pool[fx.per.gain] += k;
  }
  if (fx.ifLast && !pl.hand.length) gainFavor(state, pl, fx.ifLast.favor, sd.name);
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
    pl.discard.push(...fromHand(a.discard));
    gainFavor(state, pl, fx.discardFor.favor, sd.name);
  }
  if (fx.gainCard) {
    state.supply[a.pick] -= 1;
    pl.discard.push({ u: state.nextUid++, id: a.pick });
    pl.bought.push(a.pick);
    log(state, `gained ${CARD[a.pick].name}.`, state.turn);
  }
  if (fx.rivalsDraw) state.players.forEach((r, i) => { if (i !== state.turn) draw(state, r, fx.rivalsDraw); });
  if (fx.attack) {
    state.players.forEach((r, i) => {
      if (i === state.turn) return;
      if (r.protected) { log(state, `${r.name} is protected.`, state.turn); return; }
      r.curse = r.curse || {};
      if (fx.attack.discardRandom) for (let n = 0; n < fx.attack.discardRandom && r.hand.length; n++) {
        const k = Math.floor(rand(state) * r.hand.length);
        const c = r.hand.splice(k, 1)[0];
        r.discard.push(c);
        log(state, `${r.name} discards ${CARD[c.id].name}.`, state.turn);
      }
      if (fx.attack.cathedralMinus) r.curse.cathedral = (r.curse.cathedral || 0) + fx.attack.cathedralMinus;
      if (fx.attack.embargo) r.curse.embargo = true;
    });
  }
  if (fx.protect) pl.protected = true;
  if (fx.keep && (a.keep || []).length) {
    pl.saved = pl.saved || {};
    for (const r of a.keep) { pl.pool[r] -= 1; pl.saved[r] = (pl.saved[r] || 0) + 1; }
  }
  if (fx.discount) pl.discount = (pl.discount || 0) + fx.discount;
  if (fx.freeSide) { pl.free = pl.free || {}; pl.free[fx.freeSide] = true; }
  if (fx.bonusDraw) { pl.bonusDraw = pl.bonusDraw || {}; for (const [k, n] of Object.entries(fx.bonusDraw)) pl.bonusDraw[k] = (pl.bonusDraw[k] || 0) + n; }
  if (fx.then) {
    const kind = fx.then.discard ? 'discard' : 'topdeck';
    const n = Math.min(fx.then.discard || fx.then.topdeck, pl.hand.length);
    if (n > 0) pl.pending = { kind, n, from: sd.name };
  }
  void self;
}

function doResolve(state, pl, a) {
  const p = pl.pending;
  if (!p) throw new Error('Nothing to choose.');
  const us = a.uids || [];
  if (us.length !== p.n || new Set(us).size !== us.length || !us.every((u) => pl.hand.some((c) => c.u === u))) throw new Error(`Choose ${p.n} card${p.n > 1 ? 's' : ''} in your hand.`);
  const cards = us.map((u) => pl.hand.splice(pl.hand.findIndex((c) => c.u === u), 1)[0]);
  if (p.kind === 'discard') pl.discard.push(...cards);
  else pl.deck.unshift(...cards);
  log(state, p.kind === 'discard' ? `discarded ${cards.length} card${cards.length > 1 ? 's' : ''}.` : `put ${cards.length} card${cards.length > 1 ? 's' : ''} back on the draw pile.`, state.turn);
  pl.pending = null;
}

function gainFavor(state, pl, n, from) {
  if (from === 'Cathedral' && pl.curse && pl.curse.cathedral) {
    n = Math.max(0, n - pl.curse.cathedral);
    log(state, 'is excommunicated: the Cathedral gives less.', state.turn);
  }
  if (!n) return;
  pl.favor += n;
  pl.favorBy = pl.favorBy || {};
  pl.favorBy[from] = (pl.favorBy[from] || 0) + n;
  log(state, `gained ${n} Favor (${pl.favor}).`, state.turn);
}

function doBuy(state, pl, id) {
  const d = CARD[id];
  if (!d) throw new Error('No such card.');
  if (!(state.supply[id] > 0)) throw new Error(`No ${d.name} left.`);
  if (shortfall(pl.pool, d.cost) > (pl.discount || 0)) throw new Error(`You cannot afford ${d.name}.`);
  const key = unlockKey(d);
  if (d.needs && !(pl.unlock[key] > 0) && !(pl.unlock['*'] > 0)) throw new Error(`${d.name} needs a ${d.needsSide} played this turn.`);
  if (pl.discount > 0) {
    // the discount covers what is missing, or else saves the last resource of the cost
    let left = 1;
    const cost = { ...d.cost };
    for (const r of Object.keys(cost)) { const miss = Math.max(0, cost[r] - pl.pool[r]); if (miss && left) { cost[r] -= Math.min(miss, left); left -= Math.min(miss, left); } }
    if (left) { const r = Object.keys(cost).filter((k) => cost[k] > 0).pop(); if (r) cost[r] -= 1; }
    payCost(pl.pool, cost);
    pl.discount -= 1;
  } else payCost(pl.pool, d.cost);
  if (d.needs) { if (pl.unlock[key] > 0) pl.unlock[key] -= 1; else pl.unlock['*'] -= 1; }
  state.supply[id] -= 1;
  pl.discard.push({ u: state.nextUid++, id });
  pl.bought.push(id);
  log(state, `bought ${d.name}.`, state.turn);
}

function doEnd(state, pl) {
  pl.discard.push(...pl.play.map(({ u, id }) => ({ u, id })), ...pl.hand);
  pl.play = []; pl.hand = [];
  pl.pool = emptyPool(); pl.unlock = {}; pl.bought = [];
  // resources kept by Warehouses wait for the next turn
  for (const [r, n] of Object.entries(pl.saved || {})) pl.pool[r] += n;
  pl.saved = {}; pl.curse = {}; pl.free = {}; pl.bonusDraw = {}; pl.discount = 0; pl.pending = null;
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
  // protection lasts until your next turn begins
  state.players[state.turn].protected = false;
}

function endGame(state) {
  state.ended = true;
  // cards worth Favor at the end (Fortress)
  for (const pl of state.players) for (const c of ownedCards(pl)) {
    const d = CARD[c.id];
    if (d.endFavor) { pl.favor += d.endFavor; pl.favorBy[d.sides[0].name] = (pl.favorBy[d.sides[0].name] || 0) + d.endFavor; }
  }
  const best = Math.max(...state.players.map((p) => p.favor));
  state.winners = state.players.map((p, i) => i).filter((i) => state.players[i].favor === best);
  log(state, `The game is over. ${state.winners.map((i) => state.players[i].name).join(' and ')} ${state.winners.length > 1 ? 'share' : 'wins'} with ${best} Favor.`);
}

export function clone(state) {
  return {
    ...state, log: [], supply: { ...state.supply },
    kingdom: [...(state.kingdom || [])], rules: [...(state.rules || [])],
    players: state.players.map((p) => ({
      ...p, deck: [...p.deck], hand: [...p.hand], discard: [...p.discard], play: [...p.play], aside: [...(p.aside || [])],
      pool: { ...p.pool }, unlock: { ...p.unlock }, bought: [...p.bought], favorBy: { ...(p.favorBy || {}) },
      saved: { ...(p.saved || {}) }, curse: { ...(p.curse || {}) }, free: { ...(p.free || {}) }, bonusDraw: { ...(p.bonusDraw || {}) },
      pending: p.pending ? { ...p.pending } : null, trashed: [...(p.trashed || [])],
    })),
  };
}
