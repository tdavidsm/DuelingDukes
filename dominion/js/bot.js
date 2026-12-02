// Computer dukes for Court & Coffers. Heuristic: value every card for this
// deck at this stage of the game, plan Producing so the best set of buys is
// affordable, then buy it.
//
// A bot's `style` biases it: 'military' (Soldiers, Knights), 'builder' (Towns,
// Cities), 'church' (Churches, Cathedrals), 'balanced' (whatever looks best),
// and an optional `favorite` card id it values much more (for balance tests).

import { CARD, RES, UPGRADE, BASICS, END_PILES, supplyCounts } from './cards.js';
import {
  current, def, apply, legalPlays, resourceCards, costFor, ownedCards, upgradable, score, handSize,
} from './engine.js';

const STYLE_BIAS = {
  balanced: {},
  military: { soldiers: 1.35, knights: 1.35, noble: 1.2 },
  builder: { towns: 1.35, cities: 1.35, worker: 1.2 },
  church: { churches: 1.35, cathedrals: 1.35, acolyte: 1.2 },
};

// ------------------------------------------------------------------ context
function progress(state) {
  // 0 at the start, 1 when the last end pile is empty
  const full = supplyCounts(state.players.length);
  const total = END_PILES.reduce((s, p) => s + full[p], 0);
  const left = END_PILES.reduce((s, p) => s + state.supply[p], 0);
  return 1 - left / total;
}

const resOf = (f) => (f && f.res ? Object.values(f.res).reduce((a, b) => a + b, 0) : 0);

// What a hand from this deck usually looks like.
function deckStats(pl) {
  const all = ownedCards(pl).filter((c) => def(c).kind !== 'charter');
  const n = all.length || 1;
  const hand = handSize(pl);
  let terminals = 0; let villagePlays = 0; let draw = 0; let units = 0; let fools = 0; let buys = 0;
  const count = {};
  for (const c of all) {
    const d = def(c);
    count[c.id] = (count[c.id] || 0) + 1;
    if (d.kind === 'card') {
      const f = d.fx || {};
      if ((f.plays || 0) >= 1) villagePlays += f.plays - 1; else terminals += 1;
      draw += (f.cards || 0) + (f.drawTo ? 2 : 0);
      units += resOf(f);
      buys += f.buys || 0;
    } else if (d.kind === 'resource') { units += d.produce.length; buys += d.buys || 0; }
    else if (d.kind === 'fool') fools++;
  }
  for (const c of pl.charters) {
    const p = def(c).pass || {};
    if (p.income) units += Object.values(p.income).reduce((a, b) => a + b, 0) * n / hand;
  }
  const avgU = units / n;
  const perHand = avgU * (hand + draw * hand / n);
  return {
    n, hand, terminals, villagePlays, draw, units, fools, count, avgU, perHand,
    termPerHand: terminals * hand / n, playsPerHand: 1 + villagePlays * hand / n,
    buysPerHand: 1 + buys * hand / n,
  };
}

// Resources a duke can expect to turn into one Favor Point.
const UNITS_PER_FP = 2.8;

// What an extra Buy is worth, in resources: the leftovers it lets you spend.
function buyWorth(st) {
  const spare = st.perHand - 3.2 * st.buysPerHand;
  return Math.max(0.3, Math.min(2.5, 0.7 + 0.55 * spare));
}

// The resources a card brings each time it shows up in a hand.
function contribution(state, pl, d, st) {
  if (d.kind === 'fool') return 0;
  if (d.kind === 'resource') {
    const k = d.produce.reduce((s, o) => s + (o[0] === 'any' ? 1.2 : o.length > 1 ? 1.08 : 1), 0);
    return k + (d.buys || 0) * buyWorth(st);
  }
  if (d.kind !== 'card') return 0;
  const f = d.fx || {};
  let v = (f.cards || 0) * (st.avgU + 0.08) + resOf(f) + (f.buys || 0) * buyWorth(st);
  if (f.drawTo) v += Math.max(0, f.drawTo - st.hand + 1) * st.avgU;
  if (f.fools) v += 1.3 * (state.players.length - 1) * (state.supply.fool > 0 ? 1 : 0.1);
  if (f.discard) v += 0.4 * (state.players.length - 1);
  if (f.trash) v += 0.5 * Math.min(f.trash, 0.5 + st.fools * st.hand / st.n);
  if (f.gainBasic || f.gainNoble) v += 1.1;
  if (f.upgrade) v += f.upgrade === 'any' ? 3.2 : 1.6;
  if (f.cycle) v += 0.1 * f.cycle;
  const plays = f.plays || 0;
  if (plays >= 1) {
    // a village: worth the terminals it lets you play
    const spareTerm = Math.max(0, st.termPerHand - st.playsPerHand + 0.5);
    v += Math.min(plays - 1, spareTerm) * 1.1;
  } else {
    // a terminal: only as good as the chance there is a Play left for it
    const p = Math.min(1, st.playsPerHand / Math.max(1, st.termPerHand + 0.4));
    v *= p;
  }
  return v;
}

function charterPerTurn(state, pl, d, st) {
  const p = d.pass || {};
  let v = 0;
  if (p.income) v += Object.values(p.income).reduce((a, b) => a + b, 0) * 1.05;
  if (p.plays) v += Math.min(1.5, 0.3 + 0.6 * Math.max(0, st.termPerHand - st.playsPerHand + 0.5));
  if (p.buys) v += buyWorth(st);
  if (p.hand) v += st.avgU + 0.15;
  if (p.ward) v += 0.25 * opponentsAttack(state, pl);
  if (p.discount) v += 0.45 * p.discount.targets.filter((t) => state.supply[t] > 0).length * Object.values(p.discount.res)[0] / 2;
  if (p.cycle) v += 0.1;
  if (p.keep) v += 0.6;
  return v;
}

// My turns left, from how fast the end piles are going.
function estimateTurnsLeft(state) {
  if (state.finalRound) return 1;
  const left = END_PILES.reduce((s, p) => s + state.supply[p], 0);
  const full = supplyCounts(state.players.length);
  const taken = END_PILES.reduce((s, p) => s + full[p], 0) - left;
  const elapsed = (state.round - 1) * state.players.length + state.turn;
  const rate = (taken + 0.28 * 8) / (elapsed + 8); // end cards per player-turn, with a prior
  return Math.max(1, Math.min(30, left / (state.players.length * rate)));
}

// The worth of gaining one more of `id` right now, in Favor Points.
export function cardValue(state, pl, id, style = 'balanced', favorite = null, depth = 0) {
  const d = CARD[id];
  if (d.kind === 'fool') return -1;
  const st = deckStats(pl);
  const T = estimateTurnsLeft(state);
  const own = st.count[id] || 0;
  let v = d.fp || 0;
  if (d.fpPer) v += ownedCards(pl).filter((c) => d.fpPer[0].includes(c.id)).length * d.fpPer[1] + 0.6 * Math.min(1, T / 6);

  let units;
  if (d.kind === 'charter') units = charterPerTurn(state, pl, d, st) * (T - 0.5);
  else {
    const marginal = contribution(state, pl, d, st) - st.avgU;
    const appearances = Math.max(0, T - 1) * st.hand / (st.n + 1); // bought cards first show up after a reshuffle
    units = marginal * appearances;
  }
  v += units / UNITS_PER_FP;

  // the upgrade chains: what this card could become
  if (UPGRADE[id] && depth < 2) {
    const next = UPGRADE[id];
    if (state.supply[next] > 0) {
      const nextCost = Object.entries(CARD[next].cost).filter(([r]) => r !== 'sac').reduce((s, [, n]) => s + n, 0);
      const gain = cardValue(state, pl, next, style, favorite, depth + 1) - (d.fp || 0) - (nextCost + 1.5) / UNITS_PER_FP;
      const waiting = own; // more of the same, waiting for the same upgrade
      const pUp = Math.min(1, (T - 1) / 4) * (waiting >= 2 ? 0.15 : waiting >= 1 ? 0.45 : 0.9);
      if (gain > 0) v += gain * pUp;
    }
  }
  // the big cards end the game: worth more to a duke who is ahead
  if (END_PILES.includes(id) && depth === 0) {
    const mine = score(pl);
    const best = Math.max(...state.players.filter((p) => p !== pl).map(score));
    v += Math.max(-1, Math.min(2, 0.3 + (mine - best) / 8)) * (0.3 + progress(state));
  }
  if (depth === 0) {
    v *= (STYLE_BIAS[style] || {})[id] || 1;
    if (favorite && id === favorite) v = v * 1.5 + 1;
  }
  return v;
}

function opponentsAttack(state, pl) {
  let n = 0;
  for (const p of state.players) {
    if (p === pl) continue;
    for (const c of ownedCards(p)) if ((def(c).fx || {}).fools || (def(c).fx || {}).discard) n++;
  }
  for (const id of state.market) if (id && ((CARD[id].fx || {}).fools)) n += 0.5;
  return n;
}

// ------------------------------------------------------------------ planning
// Kuhn matching: can these option sets cover these demands?
function coverable(units, demands) {
  if (demands.length > units.length) return false;
  const matchU = new Array(units.length).fill(-1);
  const tryD = (di, seen) => {
    for (let ui = 0; ui < units.length; ui++) {
      if (seen[ui]) continue;
      const opts = units[ui];
      const r = demands[di];
      if (r !== 'any' && opts[0] !== 'any' && !opts.includes(r)) continue;
      seen[ui] = true;
      if (matchU[ui] < 0 || tryD(matchU[ui], seen)) { matchU[ui] = di; return true; }
    }
    return false;
  };
  for (let di = 0; di < demands.length; di++) if (!tryD(di, new Array(units.length).fill(false))) return null;
  return matchU;
}

function demandsFor(pool, costs) {
  const total = Object.fromEntries(RES.map((r) => [r, 0]));
  let any = 0;
  for (const c of costs) { for (const r of RES) total[r] += c[r] || 0; any += c.any || 0; }
  const demands = [];
  let surplus = 0;
  for (const r of RES) {
    const d = total[r] - pool[r];
    if (d > 0) for (let i = 0; i < d; i++) demands.push(r); else surplus -= d;
  }
  for (let i = 0; i < any - surplus; i++) demands.push('any');
  return demands;
}

function sacOk(pl, costs, buying) {
  const avail = {};
  for (const c of [...pl.play, ...pl.discard, ...pl.hand, ...pl.deck]) avail[c.id] = (avail[c.id] || 0) + 1;
  for (const c of costs) for (const s of c.sac || []) {
    if (!avail[s]) return false;
    avail[s]--;
  }
  void buying;
  return true;
}

function candidates(state, pl, style, favorite) {
  const out = [];
  for (const id of Object.keys(state.supply)) {
    if (id === 'fool' || state.supply[id] < 1) continue;
    out.push({ from: 'supply', id });
  }
  state.market.forEach((id, slot) => { if (id) out.push({ from: 'market', slot, id }); });
  for (const o of out) {
    o.cost = costFor(state, pl, o.id);
    o.base = cardValue(state, pl, o.id, style, favorite);
    // sacrificing an owned card loses what it was worth
    o.loss = Object.fromEntries(o.cost.sac.map((x) => [x, sacrificeLoss(state, pl, x)]));
    o.value = o.base - o.cost.sac.reduce((t, x) => t + o.loss[x], 0);
  }
  return out.filter((o) => o.base > 0.05).sort((a, b) => b.value - a.value);
}

// What giving up a card costs: its points and what it would have done.
function sacrificeLoss(state, pl, id) {
  const d = CARD[id];
  const st = deckStats(pl);
  const T = estimateTurnsLeft(state);
  const marginal = contribution(state, pl, d, st) - st.avgU;
  return (d.fp || 0) + Math.max(0, marginal) * Math.max(0, T - 1) * st.hand / st.n / UNITS_PER_FP;
}

// Best affordable set of buys given the pool and the resource units still to be chosen.
// Best affordable sequence of buys given the pool and the resource units still to be chosen.
// A card bought earlier in the sequence can be sacrificed by a later one (buy a Noble, then
// Soldiers), since a sacrifice may come from the discard pile.
export function planBuys(state, pl, units, style, favorite) {
  const all = candidates(state, pl, style, favorite)
    .filter((cd) => coverable(units.list, demandsFor(pl.pool, [cd.cost])));
  const owned = {};
  for (const c of [...pl.play, ...pl.discard, ...pl.hand, ...pl.deck]) owned[c.id] = (owned[c.id] || 0) + 1;
  const buyable = new Set(all.map((cd) => cd.id));
  const cands = all.filter((cd) => cd.cost.sac.every((x) => owned[x] || buyable.has(x))).slice(0, 13);
  const maxBuys = Math.min(3, pl.buys + units.extraBuys);
  let best = { value: 0, set: [], match: null };
  const pool = pl.pool;
  const seen = new Set();
  const rec = (set, costs, value, avail, fresh) => {
    if (set.length) {
      const key = set.map((x) => x.from + (x.slot ?? x.id)).join(',');
      if (seen.has(key)) return;
      seen.add(key);
      const demands = demandsFor(pool, costs);
      const m = coverable(units.list, demands);
      if (!m) return;
      if (value > best.value) best = { value, set: [...set], match: m, demands };
    }
    if (set.length >= maxBuys) return;
    for (const cd of cands) {
      if (cd.from === 'market' && set.some((x) => x.from === 'market' && x.slot === cd.slot)) continue;
      if (cd.from === 'supply' && set.filter((x) => x.id === cd.id).length >= state.supply[cd.id]) continue;
      // pay the sacrifices: a card just bought this turn first, then one already owned
      let v = cd.base * (set.some((x) => x.id === cd.id) ? 0.8 : 1);
      const av = { ...avail };
      const fr = [...fresh];
      let ok = true;
      for (const x of cd.cost.sac) {
        const k = fr.findIndex((f) => f.id === x);
        if (k >= 0) { v -= fr[k].v; fr.splice(k, 1); } else if (av[x] > 0) { av[x]--; v -= cd.loss[x]; } else { ok = false; break; }
      }
      if (!ok) continue;
      fr.push({ id: cd.id, v: cd.base });
      set.push(cd); costs.push(cd.cost);
      rec(set, costs, value + v, av, fr);
      set.pop(); costs.pop();
    }
  };
  rec([], [], 0, owned, []);
  return best;
}

function unitsOf(pl) {
  const list = []; const owner = []; let extraBuys = 0;
  for (const c of resourceCards(pl)) {
    const d = def(c);
    d.produce.forEach((opts, k) => { list.push(opts); owner.push([c.u, k]); });
    if (d.buys) extraBuys += d.buys;
  }
  return { list, owner, extraBuys };
}

// ------------------------------------------------------------------ decisions
export function botAction(state) {
  const pl = current(state);
  const style = pl.style || 'balanced';
  const favorite = pl.favorite || null;
  if (state.pending) return resolvePending(state, pl, style, favorite);
  if (state.phase === 'building') {
    if (pl.freeCycles > 0) {
      const slot = worstMarketSlot(state, pl, style, favorite);
      if (slot != null) return { type: 'cycle', slot };
    }
    const card = choosePlay(state, pl, style);
    return card ? { type: 'play', u: card.u } : { type: 'endBuilding' };
  }
  if (state.phase === 'producing') return { type: 'produce', choices: chooseProduction(state, pl, style, favorite) };
  if (state.phase === 'buying') {
    if (pl.buys > 0) {
      const plan = planBuys(state, pl, { list: [], owner: [], extraBuys: 0 }, style, favorite);
      if (plan.set.length) {
        // buy the most valuable first (the set is affordable as a whole)
        const b = plan.set[0];
        return b.from === 'supply' ? { type: 'buy', from: 'supply', id: b.id } : { type: 'buy', from: 'market', slot: b.slot };
      }
    }
    return { type: 'endTurn' };
  }
  return { type: 'endTurn' };
}

function playScore(state, pl, c, style) {
  const d = def(c);
  const f = d.fx || {};
  const village = (f.plays || 0) >= 1;
  let s = 0;
  if (village) s += 100 + (f.cards || 0) * 5 + (f.plays || 0) + (f.res ? 2 : 0) + (f.buys || 0);
  else {
    s += (f.cards || 0) * 6 + (f.drawTo ? Math.max(0, f.drawTo - pl.hand.length) * 5 : 0);
    const handUnits = resourceCards(pl).reduce((n, x) => n + def(x).produce.length, 0) + Object.values(pl.pool).reduce((a, b) => a + b, 0);
    s += (f.buys || 0) * (handUnits >= 4 ? 7 : handUnits >= 3 ? 4 : 1.5) + (f.res ? Object.values(f.res).reduce((a, b) => a + b, 0) * 4 : 0);
    if (f.fools) s += 8;
    if (f.discard) s += 3;
    if (f.upgrade && upgradable(state, pl, f.upgrade).length) s += 9;
    if (f.gainBasic || f.gainNoble) s += 4;
    if (f.trash && pl.hand.some((x) => x.id === 'fool')) s += 5;
    if (f.cycle) s += 0.5;
  }
  void style;
  return s;
}

function choosePlay(state, pl, style) {
  const plays = legalPlays(state);
  if (!plays.length) return null;
  // a Worker on its own is pointless; play it only to reach another card
  const scored = plays.map((c) => ({ c, s: playScore(state, pl, c, style) })).sort((a, b) => b.s - a.s);
  const top = scored[0];
  if (def(top.c).id === 'worker' && plays.length === 1) return null;
  return top.c;
}

export function chooseProduction(state, pl, style = 'balanced', favorite = null) {
  const units = unitsOf(pl);
  const plan = planBuys(state, pl, units, style, favorite);
  const choice = {};
  for (const c of resourceCards(pl)) choice[c.u] = def(c).produce.map((o) => (o[0] === 'any' ? null : o[0]));
  const assigned = new Array(units.list.length).fill(null);
  if (plan.match) plan.match.forEach((di, ui) => { if (di >= 0) assigned[ui] = plan.demands[di]; });
  // leftovers: whatever the next most valuable card would want
  const want = leftoverWants(state, pl, style, favorite);
  units.list.forEach((opts, ui) => {
    let r = assigned[ui];
    if (!r || r === 'any') r = want.find((w) => opts[0] === 'any' || opts.includes(w)) || (opts[0] === 'any' ? 'gold' : opts[0]);
    const [u, k] = units.owner[ui];
    choice[u][k] = r;
  });
  for (const u of Object.keys(choice)) choice[u] = choice[u].map((r) => r || 'gold');
  return choice;
}

function leftoverWants(state, pl, style, favorite) {
  const score = Object.fromEntries(RES.map((r) => [r, 0]));
  for (const cd of candidates(state, pl, style, favorite).slice(0, 6)) for (const r of RES) score[r] += (cd.cost[r] || 0) * cd.value;
  return RES.slice().sort((a, b) => score[b] - score[a]);
}

function worstMarketSlot(state, pl, style, favorite) {
  let worst = null; let wv = Infinity;
  state.market.forEach((id, slot) => {
    if (!id) return;
    const v = cardValue(state, pl, id, style, favorite);
    if (v < wv) { wv = v; worst = slot; }
  });
  return wv < 0.6 ? worst : null;
}

function resolvePending(state, pl, style, favorite) {
  const p = state.pending;
  if (p.kind === 'gainBasic') {
    const opts = BASICS.filter((b) => state.supply[b] > 0);
    opts.sort((a, b) => cardValue(state, pl, b, style, favorite) - cardValue(state, pl, a, style, favorite));
    return { type: 'resolve', id: opts[0] };
  }
  if (p.kind === 'upgrade') {
    const order = ['churches', 'towns', 'soldiers', 'acolyte', 'worker', 'noble'];
    const ups = upgradable(state, pl, p.which).sort((a, b) => {
      const va = cardValue(state, pl, UPGRADE[a.id], style, favorite) - sacrificeLoss(state, pl, a.id);
      const vb = cardValue(state, pl, UPGRADE[b.id], style, favorite) - sacrificeLoss(state, pl, b.id);
      return vb - va || order.indexOf(a.id) - order.indexOf(b.id);
    });
    return { type: 'resolve', u: ups.length ? ups[0].u : null };
  }
  if (p.kind === 'trash') {
    const st = deckStats(pl);
    const us = [];
    for (const c of pl.hand) {
      if (us.length >= p.max) break;
      if (c.id === 'fool') us.push(c.u);
      else if (c.id === 'scholar' && (st.count.scholar || 0) > 0) us.push(c.u);
    }
    return { type: 'resolve', us };
  }
  if (p.kind === 'cycle') {
    return { type: 'resolve', slot: worstMarketSlot(state, pl, style, favorite) };
  }
  return { type: 'resolve' };
}

// Play one whole turn for the current (bot) player. Returns the actions taken.
export function botTurn(state, maxSteps = 200) {
  const who = state.turn;
  const actions = [];
  for (let i = 0; i < maxSteps && !state.ended && state.turn === who; i++) {
    const a = botAction(state);
    apply(state, a);
    actions.push(a);
  }
  return actions;
}

export { progress, score };

// For the page: resource choices that make `cost` affordable, keeping `current`
// choices where it can. Returns a new choice map, or null if no choice works.
export function aimFor(state, pl, cost, currentChoice = {}) {
  const units = unitsOf(pl);
  const demands = demandsFor(pl.pool, [cost]);
  const m = coverable(units.list, demands);
  if (!m) return null;
  const choice = {};
  for (const c of resourceCards(pl)) choice[c.u] = [...(currentChoice[c.u] || def(c).produce.map((o) => (o[0] === 'any' ? 'gold' : o[0])))];
  m.forEach((di, ui) => {
    if (di < 0) return;
    const [u, k] = units.owner[ui];
    const r = demands[di];
    if (r !== 'any') choice[u][k] = r;
  });
  return choice;
}
