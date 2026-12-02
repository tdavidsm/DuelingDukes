// Dueling Dukes: Court & Coffers — the rules. Pure functions on a plain,
// serialisable state object; no browser dependencies.

import {
  CARD, RES, HAND_SIZE, MARKET_SIZE, STARTING_DECK, BASICS, END_PILES, UPGRADE, VICTORY,
  supplyCounts, marketDeckIds,
} from './cards.js';

export const STATE_VERSION = 1;
export const MAX_ROUNDS = 60; // a safety stop; real games end long before this

// ------------------------------------------------------------------ rng
function rand(state) {
  let t = (state.rng = (state.rng + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function shuffle(state, arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand(state) * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const emptyPool = () => Object.fromEntries(RES.map((r) => [r, 0]));
export const def = (card) => CARD[card.id];

// ------------------------------------------------------------------ setup
export function newGame({ players, seed = (Math.random() * 2 ** 31) | 0, marketIds = null }) {
  const state = {
    v: STATE_VERSION, seed, rng: seed, nextUid: 1, round: 1, turn: 0, phase: 'building',
    finalRound: false, ended: false, pending: null, log: [], lastBuys: [],
    supply: supplyCounts(players.length), trash: [],
    marketDeck: [], market: [],
    players: [],
  };
  state.marketDeck = shuffle(state, marketIds ? [...marketIds] : marketDeckIds());
  for (let i = 0; i < MARKET_SIZE; i++) state.market.push(state.marketDeck.shift() || null);
  players.forEach((p, i) => {
    const pl = {
      name: p.name, bot: !!p.bot, style: p.style || null, color: p.color || null,
      deck: shuffle(state, STARTING_DECK.map((id) => mk(state, id))),
      hand: [], discard: [], play: [], charters: [],
      pool: emptyPool(), plays: 0, buys: 0, freeCycles: 0, produced: [], turns: 0,
    };
    state.players.push(pl);
    drawHand(state, pl);
    void i;
  });
  startTurn(state);
  log(state, `Round 1 begins.`);
  return state;
}

function mk(state, id) { return { u: state.nextUid++, id }; }

function log(state, text, who = null) {
  state.log.push({ r: state.round, who, text });
  if (state.log.length > 400) state.log.splice(0, state.log.length - 400);
}

export const current = (state) => state.players[state.turn];
export const ownedCards = (pl) => [...pl.deck, ...pl.hand, ...pl.discard, ...pl.play, ...pl.charters];
const passOf = (pl) => pl.charters.map((c) => def(c).pass || {});

function draw(state, pl, n) {
  let drawn = 0;
  for (let i = 0; i < n; i++) {
    if (!pl.deck.length) {
      if (!pl.discard.length) break;
      pl.deck = shuffle(state, pl.discard);
      pl.discard = [];
    }
    pl.hand.push(pl.deck.shift());
    drawn++;
  }
  return drawn;
}

export function handSize(pl) {
  return HAND_SIZE + passOf(pl).reduce((s, p) => s + (p.hand || 0), 0);
}
function drawHand(state, pl) { draw(state, pl, handSize(pl)); }

function startTurn(state) {
  const pl = current(state);
  const pass = passOf(pl);
  pl.plays = 1 + pass.reduce((s, p) => s + (p.plays || 0), 0);
  pl.buys = 1 + pass.reduce((s, p) => s + (p.buys || 0), 0);
  pl.freeCycles = pass.reduce((s, p) => s + (p.cycle || 0), 0);
  // pool may hold resources kept by Warehouses
  state.phase = 'building';
  state.pending = null;
  state.lastBuys = [];
  pl.produced = [];
  // a hand with no Building cards skips straight to Producing
  if (!pl.hand.some((c) => def(c).kind === 'card')) state.phase = 'producing';
}

// ------------------------------------------------------------------ costs
export function costFor(state, pl, id) {
  const base = CARD[id].cost || {};
  const cost = { ...base, sac: [...(base.sac || [])] };
  for (const p of passOf(pl)) {
    if (!p.discount || !p.discount.targets.includes(id)) continue;
    for (const [r, n] of Object.entries(p.discount.res)) if (cost[r]) cost[r] = Math.max(0, cost[r] - n);
  }
  return cost;
}

// Cards that can be sacrificed: played this turn, in hand, or in the discard pile.
export function sacrificeFrom(pl) { return [...pl.play, ...pl.discard, ...pl.hand, ...pl.deck]; }

// Picks cards to satisfy `sac`; prefers cards already played. Returns uids or null.
export function chooseSacrifice(pl, sac, chosen = null) {
  const pool = sacrificeFrom(pl);
  const used = new Set();
  const out = [];
  for (const need of sac) {
    let pick = null;
    if (chosen) {
      pick = chosen.map((u) => pool.find((c) => c.u === u)).find((c) => c && !used.has(c.u) && c.id === need);
    }
    if (!pick) pick = pool.find((c) => !used.has(c.u) && c.id === need);
    if (!pick) return null;
    used.add(pick.u);
    out.push(pick.u);
  }
  return out;
}

export function canPay(pool, cost) {
  let spare = 0;
  for (const r of RES) {
    const need = cost[r] || 0;
    if (pool[r] < need) return false;
    spare += pool[r] - need;
  }
  return spare >= (cost.any || 0);
}

export function affordable(state, pl, id) {
  const cost = costFor(state, pl, id);
  return canPay(pl.pool, cost) && chooseSacrifice(pl, cost.sac) !== null;
}

// ------------------------------------------------------------------ queries
export function legalPlays(state) {
  const pl = current(state);
  if (state.ended || state.pending || state.phase !== 'building' || pl.plays < 1) return [];
  return pl.hand.filter((c) => def(c).kind === 'card');
}

export function buyOptions(state) {
  const pl = current(state);
  const out = [];
  if (state.ended || state.pending || state.phase !== 'buying' || pl.buys < 1) return out;
  for (const id of Object.keys(state.supply)) {
    if (id === 'fool' || state.supply[id] < 1) continue;
    if (affordable(state, pl, id)) out.push({ from: 'supply', id });
  }
  state.market.forEach((id, slot) => {
    if (id && affordable(state, pl, id)) out.push({ from: 'market', slot, id });
  });
  return out;
}

// ------------------------------------------------------------------ actions
// Every action is { type, ... }. apply() throws on an illegal action and
// otherwise mutates the state.
export function apply(state, action) {
  if (state.ended) throw new Error('The game is over.');
  const pl = current(state);
  if (state.pending && action.type !== 'resolve') throw new Error('Finish the current choice first.');
  switch (action.type) {
    case 'play': return doPlay(state, pl, action.u);
    case 'endBuilding':
      if (state.phase !== 'building') throw new Error('Not in Building.');
      state.phase = 'producing';
      return;
    case 'produce': return doProduce(state, pl, action.choices || {});
    case 'buy': return doBuy(state, pl, action);
    case 'cycle': return doFreeCycle(state, pl, action.slot);
    case 'endTurn': return doEndTurn(state, pl);
    case 'resolve': return doResolve(state, pl, action);
    default: throw new Error('Unknown action ' + action.type);
  }
}

function doPlay(state, pl, u) {
  if (state.phase !== 'building') throw new Error('Cards are played during Building.');
  if (pl.plays < 1) throw new Error('No Plays left.');
  const i = pl.hand.findIndex((c) => c.u === u);
  if (i < 0) throw new Error('That card is not in your hand.');
  const card = pl.hand[i];
  const d = def(card);
  if (d.kind !== 'card') throw new Error(d.name + ' is not played during Building.');
  pl.hand.splice(i, 1);
  pl.play.push(card);
  pl.plays -= 1;
  log(state, `played ${d.name}.`, state.turn);
  const fx = d.fx || {};
  if (fx.plays) pl.plays += fx.plays;
  if (fx.buys) pl.buys += fx.buys;
  if (fx.res) for (const [r, n] of Object.entries(fx.res)) pl.pool[r] += n;
  if (fx.cards) draw(state, pl, fx.cards);
  if (fx.drawTo) draw(state, pl, Math.max(0, fx.drawTo - pl.hand.length));
  if (fx.gainNoble) gainFromSupply(state, pl, 'noble');
  if (fx.fools || fx.discard) attack(state, fx);
  // choices, resolved in this order
  const queue = [];
  if (fx.gainBasic) queue.push({ kind: 'gainBasic' });
  if (fx.upgrade) queue.push({ kind: 'upgrade', which: fx.upgrade });
  if (fx.trash) queue.push({ kind: 'trash', max: fx.trash });
  if (fx.cycle) queue.push({ kind: 'cycle', max: fx.cycle, left: fx.cycle });
  state.queue = queue;
  nextPending(state);
  afterBuildingStep(state);
}

function afterBuildingStep(state) {
  const pl = current(state);
  if (state.pending || state.phase !== 'building') return;
  if (pl.plays < 1 || !pl.hand.some((c) => def(c).kind === 'card')) state.phase = 'producing';
}

function nextPending(state) {
  const pl = current(state);
  while (state.queue && state.queue.length) {
    const p = state.queue.shift();
    if (p.kind === 'gainBasic' && !BASICS.some((b) => state.supply[b] > 0)) continue;
    if (p.kind === 'upgrade' && !upgradable(state, pl, p.which).length) continue;
    if (p.kind === 'trash' && !pl.hand.length) continue;
    if (p.kind === 'cycle' && !state.market.some(Boolean)) continue;
    state.pending = p;
    return;
  }
  state.pending = null;
  state.queue = null;
}

export function upgradable(state, pl, which) {
  return pl.hand.filter((c) => UPGRADE[c.id] && (which === 'any' || [].concat(which).includes(c.id)) && state.supply[UPGRADE[c.id]] > 0);
}

function doResolve(state, pl, action) {
  const p = state.pending;
  if (!p) throw new Error('Nothing to choose.');
  if (p.kind === 'gainBasic') {
    if (!BASICS.includes(action.id) || state.supply[action.id] < 1) throw new Error('Choose a Noble, Acolyte, Worker or Scholar.');
    gainFromSupply(state, pl, action.id);
  } else if (p.kind === 'upgrade') {
    if (action.u != null) {
      const card = upgradable(state, pl, p.which).find((c) => c.u === action.u);
      if (!card) throw new Error('That card cannot be upgraded.');
      sacrifice(state, pl, [card.u]);
      gainFromSupply(state, pl, UPGRADE[card.id]);
    }
  } else if (p.kind === 'trash') {
    const us = action.us || [];
    if (us.length > p.max) throw new Error(`At most ${p.max}.`);
    if (!us.every((u) => pl.hand.some((c) => c.u === u))) throw new Error('Those cards are not in your hand.');
    if (us.length) sacrifice(state, pl, us);
  } else if (p.kind === 'cycle') {
    if (action.slot != null) {
      cycleSlot(state, action.slot);
      p.left -= 1;
      if (p.left > 0 && state.market.some(Boolean)) return; // may cycle again
    }
  }
  state.pending = null;
  nextPending(state);
  afterBuildingStep(state);
}

function cycleSlot(state, slot) {
  const id = state.market[slot];
  if (!id) throw new Error('No card there.');
  state.marketDeck.push(id);
  state.market[slot] = state.marketDeck.shift() || null;
  log(state, `replaced ${CARD[id].name} in the market with ${state.market[slot] ? CARD[state.market[slot]].name : 'nothing'}.`, state.turn);
}

function doFreeCycle(state, pl, slot) {
  if (pl.freeCycles < 1) throw new Error('No free replacement left this turn.');
  cycleSlot(state, slot);
  pl.freeCycles -= 1;
}

function attack(state, fx) {
  state.players.forEach((rival, i) => {
    if (i === state.turn) return;
    if (passOf(rival).some((p) => p.ward)) { log(state, `${rival.name}’s Town Walls turn the attack aside.`, state.turn); return; }
    if (fx.fools) {
      for (let k = 0; k < fx.fools; k++) {
        if (state.supply.fool < 1) break;
        state.supply.fool -= 1;
        rival.discard.push(mk(state, 'fool'));
        log(state, `gave ${rival.name} a Fool.`, state.turn);
      }
    }
    if (fx.discard && rival.hand.length) {
      const j = Math.floor(rand(state) * rival.hand.length);
      const [c] = rival.hand.splice(j, 1);
      rival.discard.push(c);
      log(state, `made ${rival.name} discard ${def(c).name}.`, state.turn);
    }
  });
}

function gainFromSupply(state, pl, id) {
  if (!(state.supply[id] > 0)) return false;
  state.supply[id] -= 1;
  pl.discard.push(mk(state, id));
  log(state, `gained ${CARD[id].name}.`, state.turn);
  return true;
}

function sacrifice(state, pl, uids) {
  for (const u of uids) {
    for (const zone of ['play', 'discard', 'hand', 'deck']) {
      const i = pl[zone].findIndex((c) => c.u === u);
      if (i < 0) continue;
      const [c] = pl[zone].splice(i, 1);
      // people go back to their piles; everything else leaves the game
      if (BASICS.includes(c.id)) state.supply[c.id] += 1; else state.trash.push(c.id);
      log(state, `sacrificed ${def(c).name}.`, state.turn);
      break;
    }
  }
}

// Resources: every Resource card in hand is played, each choosing one option per `produce` entry.
export function resourceCards(pl) { return pl.hand.filter((c) => def(c).kind === 'resource'); }

export function validChoice(card, choice) {
  const d = def(card);
  if (!Array.isArray(choice) || choice.length !== d.produce.length) return false;
  return d.produce.every((opts, k) => RES.includes(choice[k]) && (opts[0] === 'any' || opts.includes(choice[k])));
}
export function defaultChoice(card) {
  return def(card).produce.map((opts) => (opts[0] === 'any' ? 'gold' : opts[0]));
}

function doProduce(state, pl, choices) {
  if (state.phase === 'building') state.phase = 'producing';
  if (state.phase !== 'producing') throw new Error('Not in Producing.');
  const cards = resourceCards(pl);
  const made = emptyPool();
  for (const card of cards) {
    const ch = choices[card.u] || defaultChoice(card);
    if (!validChoice(card, ch)) throw new Error('Bad choice for ' + def(card).name);
    for (const r of ch) made[r] += 1;
    if (def(card).buys) pl.buys += def(card).buys;
  }
  for (const p of passOf(pl)) if (p.income) for (const [r, n] of Object.entries(p.income)) made[r] += n;
  for (const r of RES) pl.pool[r] += made[r];
  pl.hand = pl.hand.filter((c) => !cards.includes(c));
  pl.play.push(...cards);
  pl.produced = cards.map((c) => c.u);
  const txt = RES.filter((r) => made[r]).map((r) => `${made[r]} {${r}}`).join(' ');
  log(state, txt ? `produced ${txt}.` : 'produced nothing.', state.turn);
  state.phase = 'buying';
}

function doBuy(state, pl, action) {
  if (state.phase !== 'buying') throw new Error('Cards are bought during Buying.');
  if (pl.buys < 1) throw new Error('No Buys left.');
  let id;
  if (action.from === 'supply') {
    id = action.id;
    if (!(state.supply[id] > 0) || id === 'fool') throw new Error('None left.');
  } else if (action.from === 'market') {
    id = state.market[action.slot];
    if (!id) throw new Error('No card there.');
  } else throw new Error('Buy from where?');
  const cost = costFor(state, pl, id);
  if (!canPay(pl.pool, cost)) throw new Error('You cannot afford ' + CARD[id].name + '.');
  const sac = chooseSacrifice(pl, cost.sac, action.sac || null);
  if (!sac) throw new Error(`${CARD[id].name} needs you to sacrifice ${cost.sac.map((s) => CARD[s].name).join(' and ')}.`);
  // pay: named resources first, then 'any' from what is most plentiful
  for (const r of RES) pl.pool[r] -= cost[r] || 0;
  let any = cost.any || 0;
  if (action.anyFrom) for (const r of action.anyFrom) if (any > 0 && pl.pool[r] > 0) { pl.pool[r]--; any--; }
  while (any > 0) {
    const r = RES.slice().sort((a, b) => pl.pool[b] - pl.pool[a])[0];
    pl.pool[r]--; any--;
  }
  sacrifice(state, pl, sac);
  pl.buys -= 1;
  const card = mk(state, id);
  if (action.from === 'supply') state.supply[id] -= 1;
  else {
    state.market[action.slot] = state.marketDeck.shift() || null;
  }
  if (CARD[id].kind === 'charter') pl.charters.push(card); else pl.discard.push(card);
  state.lastBuys.push(id);
  log(state, `bought ${CARD[id].name}.`, state.turn);
  checkEnd(state);
}

// A big pile counts as empty once it can never be emptied: none of the cards it
// is bought with are left in the supply or anyone's deck.
const FEEDER = { knights: 'soldiers', cities: 'towns', cathedrals: 'churches' };
export function pileDone(state, p) {
  if (state.supply[p] === 0) return true;
  const f = FEEDER[p];
  if (state.supply[f] > 0) return false;
  return !state.players.some((pl) => ownedCards(pl).some((c) => c.id === f));
}
export function endReached(state) {
  if (END_PILES.every((p) => pileDone(state, p))) return 'The last Knights, City and Cathedral are gone';
  if (VICTORY.filter((p) => state.supply[p] === 0).length >= 5) return 'Five of the six victory piles are empty';
  return null;
}
function checkEnd(state) {
  const why = !state.finalRound && endReached(state);
  if (why) {
    state.finalRound = true;
    log(state, why + ': this is the final round.');
  }
}

function doEndTurn(state, pl) {
  checkEnd(state);
  if (state.phase === 'building' || state.phase === 'producing') {
    // produce automatically with default choices if skipped
    if (state.phase === 'building') state.phase = 'producing';
    doProduce(state, pl, {});
  }
  // keep resources (Warehouses)
  const keep = passOf(pl).reduce((s, p) => s + (p.keep || 0), 0);
  const kept = emptyPool();
  let left = keep;
  for (const r of RES.slice().sort((a, b) => pl.pool[b] - pl.pool[a])) {
    const k = Math.min(left, pl.pool[r]);
    kept[r] = k; left -= k;
  }
  pl.pool = kept;
  pl.discard.push(...pl.play, ...pl.hand);
  pl.play = []; pl.hand = [];
  pl.turns += 1;
  drawHand(state, pl);
  // next player
  state.turn += 1;
  if (state.turn >= state.players.length) {
    state.turn = 0;
    if (state.finalRound || state.round >= MAX_ROUNDS) return endGame(state);
    state.round += 1;
    log(state, `Round ${state.round} begins.`);
  }
  startTurn(state);
}

// ------------------------------------------------------------------ scoring
export function score(pl) {
  const all = ownedCards(pl);
  const count = (ids) => all.filter((c) => ids.includes(c.id)).length;
  let fp = 0;
  for (const c of all) {
    const d = def(c);
    fp += d.fp || 0;
    if (d.fpPer) fp += count(d.fpPer[0]) * d.fpPer[1];
  }
  return fp;
}

export function scoreBreakdown(pl) {
  const all = ownedCards(pl);
  const rows = new Map();
  for (const c of all) {
    const d = def(c);
    let v = d.fp || 0;
    if (d.fpPer) v += all.filter((x) => d.fpPer[0].includes(x.id)).length * d.fpPer[1];
    if (!v) continue;
    const r = rows.get(d.id) || { id: d.id, n: 0, fp: 0 };
    r.n += 1; r.fp += v;
    rows.set(d.id, r);
  }
  return [...rows.values()].sort((a, b) => b.fp - a.fp);
}

function tiebreak(pl) {
  return ownedCards(pl).filter((c) => END_PILES.includes(c.id)).length;
}

function endGame(state) {
  state.ended = true;
  state.phase = 'ended';
  state.pending = null;
  const scores = state.players.map((p) => score(p));
  const best = Math.max(...scores);
  let winners = state.players.map((p, i) => i).filter((i) => scores[i] === best);
  if (winners.length > 1) {
    const tb = Math.max(...winners.map((i) => tiebreak(state.players[i])));
    winners = winners.filter((i) => tiebreak(state.players[i]) === tb);
  }
  state.winners = winners;
  state.scores = scores;
  log(state, `The game is over. ${winners.map((i) => state.players[i].name).join(' and ')} ${winners.length > 1 ? 'share' : 'wins'} the King’s favor with ${best} Favor Points.`);
}

// A view for one player: rivals' hands and decks are hidden.
export function viewFor(state, seat) {
  const s = JSON.parse(JSON.stringify(state));
  s.players.forEach((p, i) => {
    p.deckCount = p.deck.length;
    p.deck = [];
    if (i !== seat) { p.handCount = p.hand.length; p.hand = []; }
  });
  s.marketDeckCount = s.marketDeck.length;
  s.marketDeck = [];
  return s;
}
