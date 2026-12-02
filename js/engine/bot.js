// Saved opponents remain independent: stronger levels never rewrite older ones.
import { botAction as easy } from './bot-easy.js';
import { botAction as hard, fallbackAction } from './bot-hard.js';
import { botAction as expert } from './bot-expert.js';
import { normalizeDifficulty, BLENDS } from './difficulty.js';
import { hashSeed } from './rng.js';
import * as E from './engine.js';
import * as D from './data.js';
export { fallbackAction };

const LEVELS = { easy, hard, expert };

export function botAction(state, pid, difficulty = state.players[pid].botDifficulty) {
  const forced = rulesAdapter(state, pid);
  if (forced) return forced;
  const a = LEVELS[levelFor(state, pid, normalizeDifficulty(difficulty))](state, pid);
  // While only Power holds the game open, the regiments march under powerStall's
  // orders alone: a level that would march them home instead ends its turn.
  if (a && a.type === 'move' && stalled(state) && state.phase === 'action' && !state.pending.length) {
    const u = E.unitById(state, a.unit);
    if (u && D.UNITS[u.type].str > 0) return state.turn.n > 0 ? { type: 'endTurn' } : { type: 'pass' };
  }
  return a;
}

const stalled = (state) => state.tracks.power < D.TRACKS.power.max
  && D.END_TRACKS.filter((t) => t !== 'power').every((t) => state.tracks[t] >= D.TRACKS[t].max);

// Which frozen level plays this duke's decisions right now. An in-between level
// switches only from one year to the next, so each plan is carried through by
// one mind. The coin is a hash of things every player can see (the duke, the
// year and the map), so the choice is repeatable and uses no hidden information.
export function levelFor(state, pid, difficulty, share) {
  const blend = BLENDS[difficulty];
  if (!blend) return difficulty;
  const p = share ?? blend.share;
  const roll = ((hashSeed(`${difficulty}|${pid}|${state.year}|${state.seed}`) >>> 0) % 10000) / 10000;
  return roll < p ? blend.stronger : blend.weaker;
}

// Rules added after an opponent level was frozen. The frozen levels are never
// edited, so the few decisions those rules need are made here, the same way for
// every level, from public information only and without changing the game:
//  - only Knights can be donated, so Soldiers waiting at the kingdom's capital
//    are upgraded to Knights (every level already donates Knights it has there);
//  - a castle placed by a card goes where it guards the duke's own lands and
//    takes the richest bounty;
//  - the choices newer cards ask for (an exchange, a unit to knight or send on
//    crusade, a card to give a counter, the goods a rival loses).
function rulesAdapter(state, pid) {
  if (state.phase !== 'action') return null;
  const pd = state.pending[0];
  if (pd) {
    if (pd.pid !== pid) return null;
    if (pd.kind === 'place' && pd.what === 'castle') return placeCastle(state, pid);
    return newerChoice(state, pid, pd);
  }
  if (state.turn.pid !== pid || state.turn.n >= 2) return null;
  if (state.tracks.power >= D.TRACKS.power.max) return null;
  for (const u of state.units) {
    if (u.owner !== pid || u.type !== 'soldiers' || u.at !== state.capital) continue;
    const a = { type: 'std', kind: 'knights', unit: u.id };
    if (E.check(state, pid, a) === null) return a;
  }
  return powerStall(state, pid);
}

// When every other track the game needs is full, only Power keeps the game
// going, and it can only rise through Knights donated at the kingdom's
// capital. Levels written before that rule may keep their regiments at home
// for ever (Knights and Soldiers fighting each other year after year), so here
// every level marches its regiments to the capital, knights them and donates.
function powerStall(state, pid) {
  if (!stalled(state)) return null;
  const mine = state.units.filter((u) => u.owner === pid && D.UNITS[u.type].str > 0);
  for (const u of mine) {
    if (u.type === 'knights' && u.at === state.capital) {
      const a = { type: 'donate', unit: u.id };
      if (E.check(state, pid, a) === null) return a;
    }
  }
  const map = E.mapOf(state);
  const dist = new Map([[state.capital, 0]]);
  const q = [state.capital];
  while (q.length) {
    const cur = q.shift();
    for (const nb of map.junctions[cur].adj) {
      if (dist.has(nb) || !map.edges[map.edgeOf(cur, nb)].passable) continue;
      dist.set(nb, dist.get(cur) + 1);
      q.push(nb);
    }
  }
  for (const u of mine) {
    if (u.at === state.capital) continue;
    const here = dist.get(u.at) ?? 99;
    let best = null;
    for (const j of E.reach(state, u).keys()) {
      const d = dist.get(j) ?? 99;
      if (d < here && (best === null || d < (dist.get(best) ?? 99))) best = j;
    }
    if (best !== null) {
      const a = { type: 'move', unit: u.id, to: best };
      if (E.check(state, pid, a) === null) return a;
    }
  }
  // No regiment at all: raise one, so the duke can still help end the game.
  if (!mine.length) {
    for (const j of E.recruitSpots(state, pid)) {
      const a = { type: 'std', kind: 'soldiers', junction: j };
      if (E.check(state, pid, a) === null) return a;
    }
  }
  return null;
}

const WORTH = { gold: 1, stone: 2, ore: 3, food: 2, rm: 3, lux: 2.5 };

function newerChoice(state, pid, pd) {
  const ch = E.pendingChoices(state);
  const p = state.players[pid];
  const units = (ids) => ids.map((id) => E.unitById(state, id));
  if (pd.kind === 'exchange') {
    // Swap the most plentiful goods for the scarcest building material.
    const give = [...ch.give].filter((r) => r !== 'gold').sort((a, b) => p.res[b] - p.res[a])[0] || ch.give[0];
    const take = ['stone', 'ore', 'food'].filter((r) => r !== give).sort((a, b) => p.res[a] - p.res[b] || WORTH[b] - WORTH[a])[0];
    if (!give || !take || p.res[give] <= p.res[take]) return { type: 'resolve', skip: true };
    return { type: 'resolve', give, res: take, n: Math.min(pd.n, p.res[give]) };
  }
  if (pd.kind === 'promote') {
    // Soldiers at the kingdom's capital first: as Knights they can be donated.
    const best = units(ch.units).sort((a, b) => (b.at === state.capital) - (a.at === state.capital))[0];
    return { type: 'resolve', unit: best.id };
  }
  if (pd.kind === 'sacrifice') {
    const best = units(ch.units).sort((a, b) => (a.type === 'knights') - (b.type === 'knights') || b.moved - a.moved)[0];
    return { type: 'resolve', unit: best.id };
  }
  const own = (id) => p.tableau.some((t) => t.id === id);
  // Favor Points a counter is worth on a card (by its scoring rate).
  const worth = (id) => {
    const card = E.findCard(state, id).card;
    return card.fp && card.fp.counter ? 1 / card.fp.counter : 0.05;
  };
  const byWorth = (ids, high) => [...ids].sort((a, b) => (high ? worth(b) - worth(a) : worth(a) - worth(b)) || (a < b ? -1 : 1));
  if (pd.kind === 'token') {
    const mine = byWorth(ch.cards.filter(own), true)[0];
    return mine ? { type: 'resolve', card: mine } : { type: 'resolve', skip: true };
  }
  if (pd.kind === 'moveToken') {
    // Take from a rival where possible, onto one of your own best-scoring cards.
    const to = byWorth(ch.moveTo.filter(own), true)[0];
    const from = byWorth(ch.moveFrom.filter((id) => !own(id) && id !== to), true)[0]
      || byWorth(ch.moveFrom.filter((id) => own(id) && id !== to && worth(id) < (to ? worth(to) : 0)), false)[0];
    return to && from ? { type: 'resolve', from, to } : { type: 'resolve', skip: true };
  }
  if (pd.kind === 'loseToken') {
    if (pd.victim === pid) return { type: 'resolve', card: byWorth(ch.cards, false)[0] };
    const theirs = byWorth(ch.cards.filter((id) => !own(id)), true)[0];
    return theirs ? { type: 'resolve', card: theirs } : { type: 'resolve', skip: true };
  }
  if (pd.kind === 'pick') {
    // The first option that can actually do something.
    for (let i = 0; i < pd.options.length; i++) {
      const f = pd.options[i][0];
      if (f[0] === 'removeUnit' && !state.units.some((u) => u.owner !== pid && u.at !== state.capital)) continue;
      if (f[0] === 'moveToken' && !state.order.some((o) => o !== pid && state.players[o].tableau.some((t) => t.counters > 0))) continue;
      return { type: 'resolve', opt: i };
    }
    return { type: 'resolve', opt: 0 };
  }
  if (pd.kind === 'removeUnit') {
    const best = units(ch.units).sort((a, b) => (b.type === 'knights') - (a.type === 'knights') || D.UNITS[b.type].str - D.UNITS[a.type].str)[0];
    return { type: 'resolve', unit: best.id };
  }
  if (pd.kind === 'cityUp') {
    const map = E.mapOf(state);
    const best = [...ch.junctions].sort((a, b) => Object.values(map.junctions[b].yields).reduce((x, y) => x + y, 0) - Object.values(map.junctions[a].yields).reduce((x, y) => x + y, 0))[0];
    const bonus = E.bonusOptions(state, best).sort((a, b) => WORTH[b] - WORTH[a])[0];
    return { type: 'resolve', junction: best, bonus };
  }
  if (pd.kind === 'harmRes') {
    const t = state.players[pd.target];
    const best = [...ch.res].sort((a, b) => Math.min(pd.n, t.res[b]) * WORTH[b] - Math.min(pd.n, t.res[a]) * WORTH[a])[0];
    return { type: 'resolve', res: best };
  }
  return null;
}

function placeCastle(state, pid) {
  const sites = E.pendingChoices(state).junctions || [];
  if (!sites.length) return { type: 'resolve', skip: true };
  const map = E.mapOf(state);
  const mine = E.settlementsOf(state, pid);
  // Edges between two junctions, ignoring roads: a castle two or three steps
  // from home guards the duchy; one beside a bounty pays at once.
  const dist = (from) => {
    const d = new Map([[from, 0]]);
    const q = [from];
    while (q.length) {
      const cur = q.shift();
      if (d.get(cur) >= 6) continue;
      for (const nb of map.junctions[cur].adj) if (!d.has(nb)) { d.set(nb, d.get(cur) + 1); q.push(nb); }
    }
    return d;
  };
  const near = new Map();
  for (const j of mine) for (const [k, n] of dist(j)) near.set(k, Math.min(near.get(k) ?? 99, n));
  const toCapital = state.capital !== null ? dist(state.capital) : new Map();
  const VALUE = { gold: 1, stone: 2, ore: 3, food: 2, rm: 3, lux: 2.5, card: 3.5 };
  const score = (j) => {
    let s = 0;
    for (const h of map.junctions[j].hexes) {
      const b = state.bounties[h];
      if (b) s += b.n * (VALUE[b.res] || 1) * 1.5;
    }
    const n = near.get(j) ?? 9;
    s += n === 2 ? 6 : n === 3 ? 4 : n <= 5 ? 1 : -3;
    // between home and the kingdom's capital, where rivals march
    const c = toCapital.get(j);
    if (c !== undefined && n + c <= (Math.min(...mine.map((m) => toCapital.get(m) ?? 99)) + 1)) s += 3;
    return s;
  };
  const best = [...sites].sort((a, b) => score(b) - score(a) || a - b)[0];
  return { type: 'resolve', junction: best };
}
