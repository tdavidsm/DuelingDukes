// Computer dukes for Dueling Dukes: Flip.
//
// Each decision tries every sensible next action and plays out the rest of the
// turn several times with a quick greedy policy, the draw pile reshuffled each
// time (the bot never peeks at its order). A finished turn is worth the Favor it
// made plus the long-term worth of the cards it bought.

import { CARD, RES, RESOURCE_CARDS, CARDS } from './cards.js';
import { current, apply, clone, canBuy, canPay, sideWorks, ownedCards, shuffle, replayTargets, trashable, gainable } from './engine.js';

// What a card is worth each time it shows up, in Favor, worked out from the card's
// own rules so it stays right when cards change: a resource is worth about half a
// Favor, drawing a card is worth an average card of the deck, and a side that costs
// something only counts for the share of turns you can pay for it. A card is worth
// its better side.
const RES_FAVOR = 0.45;
const CAN_PAY = 0.7;
const sum = (o) => (o ? Object.values(o).reduce((a, b) => a + b, 0) : 0);
export function sideValue(fx, avg) {
  let v = (fx.favor || 0) + sum(fx.gain) * RES_FAVOR + (fx.any || 0) * RES_FAVOR * 1.15
    + (fx.draw || 0) * avg + (fx.unlock ? 0.15 : 0) + (fx.gainResource ? RES_FAVOR * 1.1 : 0);
  if (fx.discardFor) v += fx.discardFor.favor - fx.discardFor.n * avg * 0.7;
  const cost = sum(fx.pay) + (fx.payAny || 0);
  if (cost) v = (v - cost * RES_FAVOR) * CAN_PAY;
  return v;
}
function perShow(id, avg) {
  // hand-tuned per card for the rules of 3 December; sideValue() is the general rule
  // for any other card
  switch (id) {
    case 'gold_food': case 'stone_ore': case 'rm_lux': return RES_FAVOR;
    case 'acolyte_scholar': return Math.max(avg + 0.15, (3 * avg - RES_FAVOR) * CAN_PAY);
    case 'worker_artisan': return Math.max(RES_FAVOR * 1.15 + 0.15, (1 - RES_FAVOR) * CAN_PAY);
    case 'noble_merchant': return 2 * RES_FAVOR * 0.8 + 0.1;
    case 'soldiers_knights': {
      const k = CARD.soldiers_knights.sides[1].fx; // read from the card, so a change to Knights is valued right
      const fav = (k.favor || 0) + (k.per ? 1.5 * (k.per.favor || 0) : 0); // per Knights played: about 1.5 a time
      return Math.max(2 * RES_FAVOR, (fav - sum(k.pay) * RES_FAVOR) * CAN_PAY);
    }
    case 'towns_cities': {
      // an experimental City worth more (or less) than +2 counts the difference in full
      const cityFavor = CITY_FAVOR + (CARD.towns_cities.sides[1].fx.favor - 2);
      return Math.max(RES_FAVOR * 1.2, (cityFavor - 2 * RES_FAVOR) * CAN_PAY);
    }
    case 'church_cathedral': {
      const cath = CARD.church_cathedral.sides[1].fx.discardFor; // read from the card: it has changed before
      return Math.max(3 * avg, cath.favor - cath.n * avg);
    }
    default: {
      const d = CARD[id];
      if (!d) return avg;
      // expansion cards carry their own worth per showing (v); a one-shot side counts in worth()
      if (d.group === 'expansion') return Math.max(0, ...d.sides.filter((side) => !side.once).map((side) => side.v || 0));
      return Math.max(...d.sides.map((side) => sideValue(side.fx, avg)));
    }
  }
}
// What the bot counts a City as worth. When City scored 3 the bot did best valuing it at 2 (its
// greedy turn plans rarely save Gold and Food for it); with City at 2, valuing it at 2 or 1.3 made
// no difference (48% of 80 games).
const CITY_FAVOR = 2;
function deckAvg(pl) {
  const cards = ownedCards(pl);
  let t = 0;
  for (const c of cards) t += perShow(c.id, 0.45);
  return t / Math.max(1, cards.length);
}

// Turns the bot expects to have left, assuming a game of about 9 rounds until
// the Favor race shows otherwise.
export function turnsLeft(state) {
  if (state.finalRound) return 0;
  const lead = Math.max(...state.players.map((p) => p.favor));
  const elapsed = state.round - 1 + state.turn / state.players.length;
  const prior = state.target / 9; // games under the current rules last about 9 rounds
  const rate = (lead + prior * 4) / (elapsed + 4);
  return Math.max(0, (state.target - lead) / rate);
}

// Long-term worth of one more copy: how much better it is than an average card
// of the deck, times how often it will still turn up. A card worse than the deck's
// average makes the deck worse, so its worth is negative and the bot leaves it.
// Past the style's lean size (deckCap) every further card costs a little more,
// as people who beat the computer keep their decks at about 18-21 cards.
// Tuned 3 December 2026 against the previous bot (which always bought): this one won 66-68%.
const P = { dilute: 1.0, over: 0.35, cap: 20 };
function worth(state, pl, id, bias) {
  const T = turnsLeft(state);
  const n = ownedCards(pl).length;
  const avg = deckAvg(pl);
  const showings = Math.max(0, T - 1) * 5 / (n + 1);
  let w = (perShow(id, avg) - avg * P.dilute) * showings;
  const d = CARD[id];
  if (d && d.group === 'expansion') {
    // a one-shot side is worth its Favor once (the card then leaves the deck); end-game Favor counts as it is
    const once = Math.max(0, ...d.sides.filter((side) => side.once).map((side) => side.v));
    if (once) w = Math.max(w, once * Math.min(1, showings) - 0.2);
    if (d.endFavor) w += d.endFavor;
  }
  const mult = (bias && bias[id]) || 1;
  w = w > 0 ? w * mult : w / mult;
  const cap = (bias && bias.deckCap) || P.cap;
  if (n >= cap) w -= P.over * (n - cap + 1);
  return w;
}

// Computer styles. A style biases what the bot buys (card id -> multiplier), may cap its deck
// size, and may favour sides when it plays out a turn (side name -> bonus).
// Switches for the improvements of 9 December, so they can be measured one at a time.
// next: also play out the computer's own next turn and count part of its Favor (NEXT_WEIGHT).
// Experimental search ideas. All measured even with the plain computer over 150–200 games, so they stay off.
export const SMART = { plans: false, drawFirst: false, next: false };
export const NEXT_WEIGHT = { w: 0.5 };

export const STYLES = {
  standard: { label: 'Computer', bias: { deckCap: 20 } },
  // learned from three games a person won 16-0, 21-1 and 15-2 (flip/records, 3 December 2026):
  // buy Churches, Towns and Soldiers early, stop at about 19 cards, score mostly with Cities,
  // and use Church to draw rather than Cathedral. Since Cathedral became discard 2, the same
  // person mixed Cities and Cathedrals by what their early hands offered, so it no longer
  // avoids Cathedrals (won 51% against the previous standard bot, up from 14%).
  citybuilder: {
    label: 'Computer: City builder',
    bias: {
      church_cathedral: 1.8, towns_cities: 3, soldiers_knights: 1.3,
      gold_food: 0.7, stone_ore: 0.5, rm_lux: 0.5, acolyte_scholar: 0.5, worker_artisan: 0.6, noble_merchant: 0.5,
      deckCap: 19, side: { City: 1.5, Worker: 0.6, Church: 0.4, Acolyte: 0.2, Cathedral: 0 },
    },
  },
};

// The resources most wanted for the best card not yet affordable.
function wantedRes(state, pl, n, bias) {
  const counts = Object.fromEntries(RES.map((r) => [r, 0]));
  const ids = CARDS.map((d) => d.id).filter((id) => state.supply[id] > 0)
    .sort((a, b) => worth(state, pl, b, bias) - worth(state, pl, a, bias));
  for (const id of ids) {
    const cost = CARD[id].cost;
    for (const [r, k] of Object.entries(cost)) counts[r] += Math.max(0, k - pl.pool[r]) * Math.max(0.01, worth(state, pl, id, bias));
  }
  // the costs of favoured sides on cards in hand (a City needs Gold and Food)
  if (bias && bias.side) {
    for (const c of pl.hand) CARD[c.id].sides.forEach((side) => {
      const bonus = bias.side[side.name] || 0;
      if (bonus > 0 && side.fx.pay) for (const [r, k] of Object.entries(side.fx.pay)) counts[r] += Math.max(0, k - pl.pool[r]) * bonus * 3;
    });
  }
  const order = RES.slice().sort((a, b) => counts[b] - counts[a]);
  return Array.from({ length: n }, (_, i) => order[i % Math.max(1, Math.min(order.length, n))]);
}

// What resources could be for: each plan is a list of resources still missing to play a paid side of
// a card in hand (a City needs Gold and Food), or to buy a card worth having. Like a person holding
// a Merchant, the computer then tries trading for each plan and keeps what works best.
function resourcePlans(state, pl, selfU, bias) {
  const plans = [];
  const missing = (cost) => {
    const out = [];
    for (const [r, k] of Object.entries(cost)) for (let i = 0; i < Math.max(0, k - pl.pool[r]); i++) out.push(r);
    return out;
  };
  const seen = new Set();
  for (const c of pl.hand) {
    if (c.u === selfU || seen.has(c.id)) continue;
    seen.add(c.id);
    for (const sd of CARD[c.id].sides) if (sd.fx.pay) { const m = missing(sd.fx.pay); if (m.length) plans.push(m); }
  }
  const buys = CARDS.filter((d) => state.supply[d.id] > 0 && worth(state, pl, d.id, bias) > 0)
    .sort((a, b) => worth(state, pl, b.id, bias) - worth(state, pl, a.id, bias)).slice(0, 3);
  for (const d of buys) { const m = missing(d.cost); if (m.length) plans.push(m); }
  return plans;
}
// Resources to give up: those no plan needs first (most of a kind first), then the least needed.
function payFor(pool, n, keep) {
  const left = { ...pool }; const out = [];
  const need = {}; for (const r of keep) need[r] = (need[r] || 0) + 1;
  while (out.length < n) {
    const r = RES.filter((x) => left[x] > 0).sort((a, b) => ((need[a] || 0) - (need[b] || 0)) || (left[b] - left[a]))[0];
    if (!r) break;
    left[r]--; out.push(r);
    if (need[r]) need[r]--;
  }
  return out.length === n ? out : null;
}

// Cards in hand least worth keeping (for discards).
function cheapest(pl, k, except) {
  const val = (c) => (CARD[c.id].group === 'resource' ? 0 : CARD[c.id].group === 'people' ? 1 : 2) + (sideWorks(pl, c.id, 0) || sideWorks(pl, c.id, 1) ? 0.5 : 0);
  return pl.hand.filter((c) => c.u !== except).sort((a, b) => val(a) - val(b)).slice(0, k).map((c) => c.u);
}

// The choices worth trying for one side: a list of partial actions (each is merged into the play action).
const cross = (opts, more) => opts.flatMap((o) => more.map((m) => ({ ...o, ...m })));
function sideChoices(state, pl, sd, selfU, bias) {
  const fx = sd.fx;
  let opts = [{}];
  if (fx.payAny) {
    // pay with what is least wanted, take what is most wanted
    const want = wantedRes(state, pl, 6, bias);
    const order = [...new Set(want)];
    const rest = RES.filter((r) => !order.includes(r));
    const leastFirst = [...rest, ...order.reverse()];
    const pool = { ...pl.pool }; const payRes = [];
    for (const r of leastFirst) while (pool[r] > 0 && payRes.length < fx.payAny) { pool[r]--; payRes.push(r); }
    if (fx.any) {
      const gain = wantedRes(state, { ...pl, pool }, fx.any, bias);
      opts = [{ payRes, res: fx.anySame ? gain.map(() => gain[0]) : gain }];
      // and a trade aimed at each plan: give up what the plan does not need, take what it lacks
      if (!fx.anySame && SMART.plans) {
        for (const plan of resourcePlans(state, pl, selfU, bias)) {
          const pay = payFor(pl.pool, fx.payAny, plan);
          if (!pay) continue;
          const after = { ...pl.pool }; for (const r of pay) after[r]--;
          const still = []; const have = { ...after };
          for (const r of plan) { if (have[r] > 0) have[r]--; else still.push(r); }
          const take = still.slice(0, fx.any);
          const fill = wantedRes(state, { ...pl, pool: after }, fx.any, bias);
          while (take.length < fx.any) take.push(fill[take.length] || fill[0]);
          opts.push({ payRes: pay, res: take });
        }
      }
    } else opts = [{ payRes }];
  } else if (fx.any) {
    const w = wantedRes(state, pl, fx.any, bias);
    opts = fx.anySame ? [{ res: w.map(() => w[0]) }] : [{ res: w }];
    if (fx.any > 1 && !fx.anySame) opts.push({ res: w.map(() => w[0]) });
    if (!fx.anySame && SMART.plans) {
      for (const plan of resourcePlans(state, pl, selfU, bias)) {
        const take = plan.slice(0, fx.any);
        while (take.length < fx.any) take.push(w[take.length] || w[0]);
        opts.push({ res: take });
      }
    }
  }
  // the same trade can come from more than one plan
  const key = (o) => JSON.stringify([(o.payRes || []).slice().sort(), (o.res || []).slice().sort()]);
  const uniq = new Map(); for (const o of opts) if (!uniq.has(key(o))) uniq.set(key(o), o);
  opts = [...uniq.values()].slice(0, 6);
  if (fx.gainResource) opts = cross(opts, RESOURCE_CARDS.filter((r) => state.supply[r] > 0).map((r) => ({ pick: r })));
  if (fx.discardFor) opts = cross(opts, [{ discard: cheapest(pl, fx.discardFor.n, selfU) }]);
  if (fx.trash) {
    // remove the cards least worth keeping
    const avg = deckAvg(pl);
    const ok = trashable(pl, fx.trash, selfU).sort((a, b) => perShow(a.id, avg) - perShow(b.id, avg));
    const ks = [...new Set([fx.trash.min || 0, Math.min(1, fx.trash.n), fx.trash.n])].filter((k) => k <= ok.length && k >= (fx.trash.min || 0));
    opts = cross(opts, ks.map((k) => ({ trash: ok.slice(0, k).map((c) => c.u) })));
  }
  if (fx.cycle) {
    const avg = deckAvg(pl);
    const low = pl.hand.filter((c) => c.u !== selfU && perShow(c.id, avg) <= avg).map((c) => c.u);
    const res = pl.hand.filter((c) => c.u !== selfU && CARD[c.id].group === 'resource').map((c) => c.u);
    opts = cross(opts, [{ cycle: low }, { cycle: res }, { cycle: [] }]);
  }
  if (fx.keep) {
    const keep = [];
    const pool = { ...pl.pool };
    for (const r of wantedRes(state, pl, 6, bias)) if (pool[r] > 0 && keep.length < fx.keep) { pool[r]--; keep.push(r); }
    for (const r of RES) while (pool[r] > 0 && keep.length < fx.keep) { pool[r]--; keep.push(r); }
    opts = cross(opts, [{ keep }]);
  }
  if (fx.fromDiscard) {
    const avg = deckAvg(pl);
    const best = pl.discard.slice().sort((a, b) => perShow(b.id, avg) - perShow(a.id, avg));
    const seen = new Set(); const picks = [];
    for (const c of best) if (!seen.has(c.id) && picks.length < 2) { seen.add(c.id); picks.push({ from: c.u }); }
    opts = cross(opts, picks);
  }
  if (fx.gainCard) opts = cross(opts, gainable(state, fx.gainCard).map((id) => ({ pick: id })));
  return opts;
}

export function candidates(state, bias) {
  const pl = current(state);
  if (pl.pending) {
    // after a draw that asks for cards back: give up the least useful ones (or, onto the deck, try the best too)
    const n = pl.pending.n;
    const low = cheapest(pl, n);
    const out = [{ type: 'resolve', uids: low }];
    if (pl.pending.kind === 'topdeck') {
      const high = cheapest(pl, pl.hand.length).slice(-n);
      if (high.join() !== low.join()) out.push({ type: 'resolve', uids: high });
    }
    return out;
  }
  const out = [];
  const seen = new Set();
  for (const c of pl.hand) {
    if (seen.has(c.id)) continue; // identical cards are interchangeable
    seen.add(c.id);
    CARD[c.id].sides.forEach((side, s) => {
      if (!sideWorks(pl, c.id, s, state, c.u)) return;
      const a = { type: 'play', u: c.u, side: s };
      if (side.fx.replay) {
        const tseen = new Set();
        for (const t of replayTargets(pl, side.fx)) {
          const key = t.c.id + ':' + t.s;
          if (tseen.has(key)) continue;
          tseen.add(key);
          const tsd = CARD[t.c.id].sides[t.s];
          const ch = sideWorks(pl, t.c.id, t.s, state, c.u) ? sideChoices(state, pl, tsd, c.u, bias) : [{}];
          for (const o of ch) out.push({ ...a, target: t.c.u, ...o });
        }
        return;
      }
      for (const o of sideChoices(state, pl, side, c.u, bias)) out.push({ ...a, ...o });
    });
  }
  for (const d of CARDS) if (canBuy(state, pl, d.id)) out.push({ type: 'buy', id: d.id });
  out.push({ type: 'endTurn' });
  return out;
}

// Quick greedy policy for rollouts.
function quickPick(state, cands, bias, rnd) {
  const pl = current(state);
  let best = null; let bv = -Infinity;
  for (const a of cands) {
    let v;
    if (a.type === 'endTurn') v = 0;
    else if (a.type === 'resolve') v = 0;
    else if (a.type === 'buy') v = worth(state, pl, a.id, bias) * 0.9;
    else {
      const sd = CARD[pl.hand.find((c) => c.u === a.u).id].sides[a.side];
      const fx = sd.fx;
      if (sd.v !== undefined) v = 0.4 + sd.v * 1.2 - (fx.pay || fx.payAny ? 0.2 : 0);
      else v = 0.4 + (fx.favor || 0) * 1.2 + (fx.draw || 0) * 0.5 + (fx.discardFor ? fx.discardFor.favor : 0)
        + (fx.gain ? 0.3 : 0) + (fx.any ? 0.3 : 0) + (fx.unlock ? 0.3 : 0) + (fx.gainResource ? 0.5 : 0) - (fx.pay ? 0.2 : 0);
      if (SMART.drawFirst) {
        const left = pl.deck.length + pl.discard.length;
        if (fx.draw && left > 0) v += 0.6 * Math.min(fx.draw, left); // more cards now means more to play this turn
        // a Cathedral throws away cards: wait while there are still draws in hand to play
        if (fx.discardFor && left > 0 && pl.hand.some((c) => c.u !== a.u && CARD[c.id].sides.some((x, i) => x.fx.draw && sideWorks(pl, c.id, i)))) v -= 1.5;
        if (fx.per) v += 0.6; // a side that counts what was played: better later in the turn
      }
      if (bias && bias.side) v += bias.side[CARD[pl.hand.find((c) => c.u === a.u).id].sides[a.side].name] || 0;
    }
    v += rnd() * 0.6;
    if (v > bv) { bv = v; best = a; }
  }
  return best;
}

// Always the deciding duke's own gains, even if the simulated turn has passed to a rival.
function turnValue(before, after, bias) {
  const me = before.turn;
  const pb = before.players[me]; const pa = after.players[me];
  let v = pa.favor - pb.favor;
  for (const id of pa.bought.slice(pb.bought.length)) v += worth(before, pb, id, bias);
  // removing a card is worth what the deck no longer has to carry; resources kept wait for next turn
  for (const id of (pa.trashed || []).slice((pb.trashed || []).length)) v -= worth(before, pb, id, bias);
  for (const n of Object.values(pa.saved || {})) v += n * RES_FAVOR * 0.9;
  // a style's favourite sides count a little in themselves
  if (bias && bias.side) for (const c of pa.play.slice(pb.play.length)) v += 0.5 * (bias.side[CARD[c.id].sides[c.side].name] || 0);
  return v;
}

// Play out the computer's own next turn from the end of this one (rivals' turns skipped) and return
// the Favor it makes: what this turn leaves behind (cards bought, where the deck stands, resources
// kept) shows up there. Never during the final round, which has no next turn.
function nextTurnFavor(s, me, bias, rnd) {
  if (s.ended || s.finalRound) return 0;
  if (s.turn === me) {
    if (current(s).pending) return 0;
    apply(s, { type: 'endTurn' });
    if (s.ended || s.finalRound) return 0;
  }
  s.turn = me;
  shuffle(s, s.players[me].deck);
  const f0 = s.players[me].favor;
  for (let step = 0; step < 25 && !s.ended; step++) {
    const b = quickPick(s, candidates(s, bias), bias, rnd);
    if (b.type === 'endTurn') break;
    apply(s, b);
  }
  return s.players[me].favor - f0;
}

function makeRnd(seed) {
  let s = seed | 0;
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function botAction(state, { rollouts = 8, bias = null } = {}) {
  const pl = current(state);
  const cands = candidates(state, bias);
  if (cands.length === 1) return cands[0];
  const rnd = makeRnd(state.rng ^ (pl.turns * 7919) ^ pl.hand.length);
  let best = cands[cands.length - 1]; let bv = -Infinity;
  for (const a of cands) {
    let total = 0;
    const n = a.type === 'endTurn' && !SMART.next ? 1 : rollouts;
    for (let k = 0; k < n; k++) {
      const s = clone(state);
      s.rng = (rnd() * 2 ** 31) | 0;
      const me = current(s);
      shuffle(s, me.deck); // the bot does not know its draw order
      apply(s, a);
      for (let step = 0; step < 25 && a.type !== 'endTurn'; step++) {
        const c2 = candidates(s, bias);
        const b = quickPick(s, c2, bias, rnd);
        if (b.type === 'endTurn') break;
        apply(s, b);
      }
      let v = turnValue(state, s, bias);
      if (SMART.next && !s.ended) v += NEXT_WEIGHT.w * nextTurnFavor(s, state.turn, bias, rnd);
      total += v;
    }
    const v = total / n;
    if (v > bv + 1e-9) { bv = v; best = a; }
  }
  return best;
}

export function botTurn(state, opts) {
  const who = state.turn;
  for (let i = 0; i < 80 && !state.ended && state.turn === who; i++) apply(state, botAction(state, opts));
}

export { canPay };
