// Saved opponents remain independent: stronger levels never rewrite older ones.
import { botAction as easy } from './bot-easy.js';
import { botAction as hard, fallbackAction } from './bot-hard.js';
import { botAction as expert } from './bot-expert.js';
import { normalizeDifficulty } from './difficulty.js';
import * as E from './engine.js';
import * as D from './data.js';
export { fallbackAction };

export function botAction(state, pid, difficulty = state.players[pid].botDifficulty) {
  return rulesAdapter(state, pid) || { easy, hard, expert }[normalizeDifficulty(difficulty)](state, pid);
}

// Rules added after an opponent level was frozen. The frozen levels are never
// edited, so the few decisions those rules need are made here, the same way for
// every level, from public information only and without changing the game:
//  - only Knights can be donated, so Soldiers waiting at the kingdom's capital
//    are upgraded to Knights (every level already donates Knights it has there);
//  - a castle placed by a card goes where it guards the duke's own lands and
//    takes the richest bounty.
function rulesAdapter(state, pid) {
  if (state.phase !== 'action') return null;
  const pd = state.pending[0];
  if (pd) return pd.pid === pid && pd.kind === 'place' && pd.what === 'castle' ? placeCastle(state, pid) : null;
  if (state.turn.pid !== pid || state.turn.n >= 2) return null;
  if (state.tracks.power >= D.TRACKS.power.max) return null;
  for (const u of state.units) {
    if (u.owner !== pid || u.type !== 'soldiers' || u.at !== state.capital) continue;
    const a = { type: 'std', kind: 'knights', unit: u.id };
    if (E.check(state, pid, a) === null) return a;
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
