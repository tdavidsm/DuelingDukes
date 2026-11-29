// Grandmaster: adaptive production, short settlement routes, recurring trade
// income, and counter-aware scoring. Uses only information visible to its duke.

import * as E from './engine.js';
import * as D from './data.js';
import { CARD_BY_ID } from './cards.js';

const RES_VALUE = { gold: 1, stone: 2, ore: 3, food: 2, rm: 3, lux: 2.5, card: 3.5, people: 5 };

function progress(state) {
  let done = 0;
  let total = 0;
  for (const t of D.TRACK_IDS) { done += state.tracks[t]; total += D.TRACKS[t].max; }
  return done / total;
}

function distFrom(state, sources) {
  const map = E.mapOf(state);
  const dist = new Map();
  let frontier = [];
  for (const s of sources) { dist.set(s, 0); frontier.push(s); }
  while (frontier.length) {
    const next = [];
    for (const cur of frontier) {
      for (const nb of map.junctions[cur].adj) {
        if (dist.has(nb) || !map.junctions[nb].land) continue;
        dist.set(nb, dist.get(cur) + 1);
        next.push(nb);
      }
    }
    frontier = next;
  }
  return dist;
}

function productionValue(state, pid, r) {
  const p = state.players[pid];
  const targets = { gold: 20, stone: 10, food: state.year < 6 ? 8 : 4, rm: 8, ore: 3, lux: 8 };
  const values = { gold: 1.2, stone: 3.5, food: 3.3, rm: 3, ore: 2, lux: 2.5 };
  const saturation = (p.prod[r] + p.res[r] / 5) / targets[r];
  return values[r] / (1 + saturation * saturation);
}

function siteScore(state, j, pid = state.turn?.pid || state.order[state.placeIdx]) {
  const y = E.mapOf(state).junctions[j].yields;
  let s = 0;
  for (const r in y) s += productionValue(state, pid, r) * y[r] + 0.4;
  return s;
}

function fxValue(state, pid, fx, late) {
  let v = 0;
  for (const f of fx || []) {
    switch (f[0]) {
      case 'prod': v += f[2] * productionValue(state, pid, f[1]) * yearsLeft(state) * 0.9; break;
      case 'gain': v += f[2] * RES_VALUE[f[1]]; break;
      case 'track': v += state.tracks[f[1]] < D.TRACKS[f[1]].max ? 12 * Math.min(f[2], D.TRACKS[f[1]].max - state.tracks[f[1]]) : 0; break;
      case 'rf': v += 12 * f[1]; break;
      case 'draw': v += 3 * f[1]; break;
      case 'unit': v += { soldiers: 9, knights: 14, settlers: 10, caravan: 6 }[f[1]]; break;
      case 'roads': v += 3 * f[1]; break;
      case 'steal': v += f[2] * RES_VALUE[f[1]] * 0.9; break;
      case 'harm': v += f[2] * 0.5; break;
      case 'harmProd': v += 4 * f[2]; break;
      case 'harmAll': v += 2; break;
      case 'gainPer': v += f[2] * RES_VALUE[f[1]] * Math.floor(E.count(state, pid, f[3]) / (f[4] || 1)); break;
      case 'prodPer': v += f[2] * productionValue(state, pid, f[1]) * yearsLeft(state) * 0.9 * Math.floor(E.count(state, pid, f[3]) / (f[4] || 1)); break;
      case 'choose': v += f[1] * 2.3; break;
      case 'chosen': v += f[1] * 2.5; break;
      case 'counter': v += 2 * Math.max(0, f[1]); break;
      case 'gainPerToken': v += 3; break;
      case 'place': v += { church: 14, cathedral: 20, city: 34 }[f[1]]; break;
      case 'protect': v += 3; break;
      case 'advanceTrade': v += 4; break;
      default: v += 1;
    }
  }
  return v;
}

function yearsLeft(state) {
  // The slowest mandatory track determines the horizon; Culture cannot end play.
  const pace = state.order.length / 2;
  return Math.max(1, Math.min(10, Math.max(
    (D.TRACKS.power.max - state.tracks.power) / (0.9 * pace),
    (D.TRACKS.faith.max - state.tracks.faith) / (1.3 * pace),
    (D.TRACKS.wealth.max - state.tracks.wealth) / (1.8 * pace))));
}

function cardValue(state, pid, cardId) {
  const card = CARD_BY_ID[cardId];
  const years = yearsLeft(state);
  const late = progress(state);
  const point = 7;
  let v = fxValue(state, pid, card.fx, late);
  if (card.fxp) {
    const m = card.fxp;
    v += Object.values(m.discount || {}).reduce((a, n) => a + n, 0) * years * 2;
    v += Object.values(m.value || {}).reduce((a, n) => a + n, 0) * years * 1.5;
    v += (m.cardBuy ? -m.cardBuy * 2 : 0) * years;
    v += (m.std ? 3 : 0) * years;
    v += (m.tradeDiscount || 0) * years * 1.5;
    for (const trigger of m.on || []) {
      const frequency = trigger.when === 'yearEnd' ? 1 : trigger.who === 'any' ? 2 : 1;
      v += years * frequency * fxValue(state, pid, trigger.fx, late);
      if (card.fp?.counter && trigger.fx.some(f => f[0] === 'counter'))
        v += years * frequency * point / card.fp.counter;
    }
    v += m.raidImmune ? 3 : 0;
  }
  if (card.act) {
    let best = 0;
    for (const o of E.cardActs(card)) {
      let u = fxValue(state, pid, o.fx, late) + (o.token ? 4 : 0);
      if (card.fp?.counter) for (const f of o.fx || [])
        if (f[0] === 'counter') u += f[1] * point / card.fp.counter;
      if (o.each) {
        const k = o.each.max === 'tokens' ? 2 : Math.min(o.each.max, 3);
        u += k * fxValue(state, pid, o.each.fx, late);
        for (const r in o.each.pay || {}) if (r !== 'tokens') u -= k * o.each.pay[r] * RES_VALUE[r];
      }
      for (const r in o.pay || {}) if (r !== 'tokens') u -= o.pay[r] * RES_VALUE[r];
      best = Math.max(best, u);
    }
    v += Math.max(0, best) * years * 0.7;
  }
  if (typeof card.fp === 'number') v += card.fp * point;
  else if (card.fp?.per) v += Math.max(1, E.count(state, pid, card.fp.per) / (card.fp.div || 1)) * point;
  return v;
}

function cardExpense(state, pid, id) {
  const pay = E.autoPay(state, pid, id);
  if (!pay) return Infinity;
  return Object.entries(pay).reduce((sum, [r, n]) => sum +
    (r === 'gold' ? n : goodsValue(state, pid, r, n, true)), 0);
}

function tryAct(state, pid, a) {
  return E.check(state, pid, a) === null ? a : null;
}

function resolvePending(state, pid) {
  const pd = state.pending[0];
  const ch = E.pendingChoices(state);
  if (pd.kind === 'road') {
    const want = roadGoal(state, pid);
    return { type: 'resolve', edge: want !== null && ch.edges.includes(want) ? want : ch.edges[0] };
  }
  if (pd.kind === 'unit') return { type: 'resolve', junction: ch.junctions[0] };
  if (pd.kind === 'place') {
    let best = ch.junctions[0];
    if (pd.what === 'city') best = [...ch.junctions].sort((x, y) => siteScore(state, y, pid) - siteScore(state, x, pid))[0];
    const bonus = pd.what === 'city' ? E.bonusOptions(state, best).sort((x, y) => productionValue(state, pid, y) - productionValue(state, pid, x))[0] : undefined;
    return { type: 'resolve', junction: best, bonus };
  }
  if (pd.kind === 'choose') {
    const best = [...ch.res].sort((a, b) => RES_VALUE[b] - RES_VALUE[a])[0];
    return { type: 'resolve', res: best };
  }
  if (pd.kind === 'discard') {
    const worst = [...ch.cards].sort((x, y) => cardValue(state, pid, x) - cardValue(state, pid, y))[0];
    return { type: 'resolve', card: worst };
  }
  if (pd.kind === 'target') {
    const best = [...ch.players].sort((a, b) => state.players[b].rf - state.players[a].rf)[0];
    return { type: 'resolve', target: best };
  }
  return { type: 'resolve', skip: true };
}

// The next missing road on the shortest way from this duke's lands to the kingdom's capital.
function roadGoal(state, pid) {
  const map = E.mapOf(state);
  const mine = E.settlementsOf(state, pid);
  if (!mine.length || state.capital === null) return null;
  const dist = distFrom(state, [state.capital]);
  const spots = E.roadSpots(state, pid);
  let best = null;
  let bestD = Infinity;
  for (const e of spots) {
    const ed = map.edges[e];
    const d = Math.min(dist.get(ed.a) ?? 99, dist.get(ed.b) ?? 99) + Math.max(dist.get(ed.a) ?? 99, dist.get(ed.b) ?? 99) * 0.01;
    if (d < bestD) { bestD = d; best = e; }
  }
  return best;
}

function bestTownSite(state, pid, from) {
  const map = E.mapOf(state);
  const dist = distFrom(state, [from]);
  let best = null;
  let bestS = -Infinity;
  for (const J of map.junctions) {
    if (!dist.has(J.id) || E.townSiteError(state, J.id)) continue;
    const s = siteScore(state, J.id, pid) - 1.25 * dist.get(J.id);
    if (s > bestS) { bestS = s; best = J.id; }
  }
  return best;
}

function expansionSpots(state, pid) {
  return E.recruitSpots(state, pid).map(j => {
    const goal = bestTownSite(state, pid, j);
    const distance = goal === null ? 99 : distFrom(state, [j]).get(goal) ?? 99;
    return { j, value: goal === null ? -Infinity : siteScore(state, goal, pid) - 1.25 * distance };
  }).sort((a, b) => b.value - a.value).map(x => x.j);
}

function stepToward(state, unit, goal) {
  const r = E.reach(state, unit);
  if (!r.size) return null;
  if (r.has(goal)) return goal;
  const dist = distFrom(state, [goal]);
  const cur = dist.get(unit.at) ?? 99;
  let best = null;
  let bestD = cur;
  for (const j of r.keys()) {
    const d = dist.get(j) ?? 99;
    if (d < bestD) { bestD = d; best = j; }
  }
  return best;
}

// Builds a sensible, legal use of a card's once-a-year action, or null.
function counterValue(state, pid, id) {
  const c = CARD_BY_ID[id];
  let v = c.fp?.counter ? 8 / c.fp.counter : 0;
  for (const trigger of c.fxp?.on || []) for (const f of trigger.fx || []) {
    if (f[0] === 'gainPerToken') v += f[2] * productionValue(state, pid, f[1]) * yearsLeft(state) * 0.6;
  }
  if (!v) v = 2;
  return v;
}

function actionEffects(state, pid, t, fx, chosen) {
  let value = 0;
  const c = CARD_BY_ID[t.id];
  for (const f of fx || []) {
    if (f[0] === 'counter') {
      const amount = f[1] > 0 ? Math.min(f[1], E.tokenRoom(c, t)) : -Math.min(-f[1], t.counters || 0);
      value += amount * counterValue(state, pid, t.id);
    } else if (f[0] === 'gainPerToken') value += goodsValue(state, pid, f[1], f[2] * (t.counters || 0));
    else if (f[0] === 'gain') value += f[2] >= 0 ? goodsValue(state, pid, f[1], f[2]) : -goodsValue(state, pid, f[1], -f[2], true);
    else if (f[0] === 'chosen') value += goodsValue(state, pid, chosen, f[1]);
    else if (f[0] === 'draw') value += f[1] * 5;
    else if (f[0] === 'resetMove') value += state.units.some(u => u.owner === pid && u.moved > 0 && !u.done) ? 3 : 0;
    else value += fxValue(state, pid, [f], progress(state));
  }
  return value;
}

function cardActionFor(state, pid, t) {
  const card = CARD_BY_ID[t.id];
  let best = null, bestValue = 0.1;
  const payment = (pay, n = 1) => Object.entries(pay || {}).reduce((sum, [r, k]) => sum +
    (r === 'tokens' ? k * n * counterValue(state, pid, t.id) : goodsValue(state, pid, r, k * n, true)), 0);
  const consider = (a, value) => {
    if (value > bestValue && E.check(state, pid, a) === null) { best = a; bestValue = value; }
  };
  E.cardActs(card).forEach((o, opt) => {
    const base = { type: 'cardAction', card: t.id, opt };
    const value = actionEffects(state, pid, t, o.fx) - payment(o.pay);
    if (o.token) {
      const targets = E.tokenTargets(state, pid, o.token);
      for (const to of targets.to.filter(x => x.pid === pid)) {
        if (o.token.op === 'move') {
          for (const from of targets.from.filter(x => x.pid !== pid)) {
            consider({ ...base, to: to.card, from: from.card }, value + counterValue(state, pid, to.card)
              + counterValue(state, from.pid, from.card) * 0.7);
          }
        } else consider({ ...base, to: to.card }, value + counterValue(state, pid, to.card));
      }
    } else if (o.each) {
      const max = E.eachMax(state, pid, t.id, o);
      for (let n = 1; n <= max; n++) for (const res of o.each.choose || [undefined]) {
        let gain = n * actionEffects(state, pid, t, o.each.fx, res);
        // Do not pay for counters beyond the card's storage limit.
        if ((o.each.fx || []).some(f => f[0] === 'counter' && f[1] > 0))
          gain = Math.min(n, E.tokenRoom(card, t)) * actionEffects(state, pid, t, o.each.fx, res);
        consider({ ...base, n, res }, value + gain - payment(o.each.pay, n));
      }
    } else consider(base, value);
  });
  return best;
}

// Marginal values fall as stockpiles grow; scarce construction goods can replace
// expensive gold purchases. Use the same valuation for both sides of a trade.
function goodsValue(state, pid, res, n, spending = false) {
  const p = state.players[pid];
  const reserve = { gold: 18, stone: 7, ore: 6, food: 8, rm: 6, lux: 8 };
  let value = 0;
  for (let i = 0; i < n; i++) {
    const stock = p.res[res] + (spending ? -i - 1 : i);
    const base = RES_VALUE[res];
    value += stock < reserve[res] ? base * (res === 'gold' ? 1.25 : 1.4)
      : stock < reserve[res] * 2 ? base * 0.7 : 0.65;
  }
  return value;
}

function tradePlan(state, pid, unit) {
  let best = null;
  const consider = (action, goal, value) => {
    const distance = distFrom(state, [goal]).get(unit.at) ?? 99;
    const net = value - distance * 0.7;
    if (net > 1 && (!best || net > best.value)) best = { action, goal, value: net };
  };
  if (!unit.acted) for (const marker of D.TRADE_MARKERS) {
    const m = state.trade[marker];
    if (m.traded) continue;
    const n = D.TRADE_TABLE[marker][m.pos];
    let card, benefit;
    if (marker === 'people') {
      const options = E.peopleCards(state, pid).map(id => {
        const c = CARD_BY_ID[id];
        const t = state.players[pid].tableau.find(t => t.id === id);
        return { id, value: Math.min(n, E.tokenRoom(c, t)) * (c.fp?.counter ? 10 / c.fp.counter : 2) };
      }).sort((a, b) => b.value - a.value);
      if (!options.length) continue;
      card = options[0].id; benefit = options[0].value;
    } else benefit = marker === 'card' ? n * (state.players[pid].hand.length < 5 ? 7 : 4) : goodsValue(state, pid, marker, n);
    for (const [pay, cost] of Object.entries(E.tradeCost(state, pid))) {
      if (state.players[pid].res[pay] < cost) continue;
      // A same-resource exchange must be a real gain.
      if (pay === marker && n <= cost) continue;
      consider({ type: 'tradeCapital', unit: unit.id, marker, pay, card }, state.capital,
        benefit - goodsValue(state, pid, pay, cost, true));
    }
  }
  for (const [j, settlement] of Object.entries(state.settlements)) {
    if (settlement.type !== 'capital' || settlement.owner === pid) continue;
    const rival = state.players[settlement.owner];
    for (const give of D.RES) for (const take of D.RES) {
      if (give === take) continue;
      for (let n = 1; n <= D.DUKE_TRADE_MAX; n++) {
        if (state.players[pid].res[give] < 2 * n || rival.res[take] < n) break;
        // Duke trades consume the caravan: include its replacement cost and
        // the benefit delivered to the opponent, not just the incoming goods.
        const value = goodsValue(state, pid, take, n) - goodsValue(state, pid, give, 2 * n, true)
          - 7 - Math.max(0, goodsValue(state, settlement.owner, give, 2 * n)
            - goodsValue(state, settlement.owner, take, n, true)) * 0.2;
        consider({ type: 'tradeDuke', unit: unit.id, give, take, n }, +j, value);
      }
    }
  }
  return best;
}

function raidPlan(state, pid, unit) {
  if (unit.acted || unit.done) return null;
  // Keep a regiment marching for Power while one conducts raids.
  if (state.tracks.power < D.TRACKS.power.max) {
    const army = state.units.filter(u => u.owner === pid && D.UNITS[u.type].str > 0);
    if (army.length < 2 || army[0].id !== unit.id) return null;
  }
  let best = null;
  const distances = distFrom(state, [unit.at]);
  for (const [j, s] of Object.entries(state.settlements)) {
    if (s.owner === pid || s.type === 'capital') continue;
    const info = E.raidInfo(state, { ...unit, at: +j });
    if (!info || info.error) continue;
    const distance = distances.get(+j) ?? 99;
    if (distance > E.moveLimit(state, unit) * 2) continue;
    const stock = { ...state.players[s.owner].res };
    const loot = [];
    let value = 0;
    for (let i = 0; i < info.points; i++) {
      const choices = D.RES.filter(r => stock[r] > 0).map(r => ({ r,
        n: Math.min(stock[r], r === 'gold' ? 2 : 1) }));
      choices.sort((a, b) => goodsValue(state, pid, b.r, b.n) - goodsValue(state, pid, a.r, a.n));
      if (!choices.length) break;
      const { r, n } = choices[0]; loot.push(r); stock[r] -= n;
      value += goodsValue(state, pid, r, n) * 1.35;
    }
    // Avoid marching into a regiment that can destroy us next turn.
    const threatened = state.units.some(enemy => enemy.owner !== pid && D.UNITS[enemy.type].str > 0
      && E.mapOf(state).junctions[+j].adj.includes(enemy.at)
      && E.strength(state, enemy, false) >= E.strength(state, { ...unit, at: +j }, true));
    value -= distance * 1.5 + (threatened ? 16 : 0);
    if (loot.length && value > 3 && (!best || value > best.value)) best = { goal: +j, loot, value };
  }
  return best;
}

function prestigeAction(state, pid) {
  const p = state.players[pid];
  for (const t of D.TITLES) {
    const a = tryAct(state, pid, { type: 'claimTitle', id: t.id });
    if (a) return a;
  }
  // Complete nearby milestones while retaining the eight gold claim fee.
  if (state.titles.length < D.MAX_TITLES) for (const t of D.TITLES) {
    if (state.titles.some(x => x.id === t.id)) continue;
    const missing = t.n - E.count(state, pid, t.what);
    if (missing < 1 || missing > 2) continue;
    let candidates = [];
    if (t.id === 'marshal') candidates = E.recruitSpots(state, pid).map(junction => ({ type: 'std', kind: 'soldiers', junction }));
    if (t.id === 'warden') candidates = E.roadSpots(state, pid).map(edge => ({ type: 'std', kind: 'road', edge }));
    if (t.id === 'mayor' || t.id === 'patron') candidates = E.settlementsOf(state, pid).map(junction => ({ type: 'std',
      kind: t.id === 'mayor' ? 'city' : 'church', junction, bonus: E.bonusOptions(state, junction)[0] }));
    for (const a of candidates) {
      const payment = E.stdPayment(state, pid, a.kind);
      if (payment && p.res.gold - (payment.gold || 0) >= D.TITLE_COST && tryAct(state, pid, a)) return a;
    }
  }
  const cost = D.HONOR_COSTS[state.honors.length];
  if (cost === undefined || p.res.gold < cost + (progress(state) < 0.65 ? 12 : 0)) return null;
  const honors = D.HONORS.map(h => {
    const own = E.count(state, pid, h.what);
    const rival = Math.max(...state.order.filter(id => id !== pid).map(id => E.count(state, id, h.what)));
    return { h, lead: own - rival, own };
  }).filter(x => x.lead >= (progress(state) < 0.65 ? 2 : 1) && x.own > 0)
    .sort((a, b) => b.lead - a.lead);
  for (const { h } of honors) {
    const a = tryAct(state, pid, { type: 'fundHonor', id: h.id });
    if (a) return a;
  }
  return null;
}

function chooseAction(state, pid) {
  const p = state.players[pid];
  const late = progress(state);
  const my = state.units.filter((u) => u.owner === pid);
  const settlements = E.settlementsOf(state, pid);
  let a;

  if ((a = prestigeAction(state, pid))) return a;
  if ((a = tryAct(state, pid, { type: 'supply' }))) return a;
  for (const u of my) {
    if (D.UNITS[u.type].str === 0) continue;
    const plan = raidPlan(state, pid, u);
    if (plan?.goal === u.at && (a = tryAct(state, pid, { type: 'raid', unit: u.id, loot: plan.loot }))) return a;
    for (const target of E.attackTargets(state, u)) {
      const enemy = E.unitById(state, target);
      if (E.strength(state, u, false) > E.strength(state, enemy, true)
        && (a = tryAct(state, pid, { type: 'attack', unit: u.id, target }))) return a;
    }
    if ((a = tryAct(state, pid, { type: 'donate', unit: u.id }))) return a;
    if (plan) {
      const to = stepToward(state, u, plan.goal);
      if (to !== null && (a = tryAct(state, pid, { type: 'move', unit: u.id, to }))) return a;
    }
    if (u.type === 'soldiers' && p.res.ore >= 2 && p.res.gold >= 11
      && raidPlan(state, pid, { ...u, type: 'knights' })
      && (a = tryAct(state, pid, { type: 'std', kind: 'knights', unit: u.id }))) return a;
  }
  for (const u of my.filter(u => u.type === 'caravan')) {
    const plan = tradePlan(state, pid, u);
    if (!plan) continue;
    if (plan.goal === u.at && (a = tryAct(state, pid, plan.action))) return a;
    const to = stepToward(state, u, plan.goal);
    if (to !== null && (a = tryAct(state, pid, { type: 'move', unit: u.id, to }))) return a;
  }

  if (yearsLeft(state) > 3) {
    for (const j of settlements) {
      if (state.settlements[j].type !== 'town') continue;
      const bonus = E.bonusOptions(state, j).sort((x, y) => productionValue(state, pid, y) - productionValue(state, pid, x))[0];
      if (productionValue(state, pid, bonus) > 2 && p.res.stone >= 4
        && (a = tryAct(state, pid, { type: 'std', kind: 'city', junction: j, bonus }))) return a;
    }
  }

  // A caravan is a reusable engine, and a second one can harvest another
  // profitable row instead of leaving income and scoring cards to rivals.
  const caravans = my.filter(u => u.type === 'caravan');
  if (yearsLeft(state) > 2 && p.res.gold >= 12 && caravans.length < (settlements.length >= 4 ? 2 : 1)) {
    const distances = distFrom(state, [state.capital]);
    const spots = E.recruitSpots(state, pid).sort((a, b) => (distances.get(a) ?? 99) - (distances.get(b) ?? 99));
    for (const junction of spots) {
      if ((a = tryAct(state, pid, { type: 'std', kind: 'caravan', junction }))) return a;
    }
  }

  // Expansion compounds: establish production before spending on ranks.
  if (progress(state) < 0.7 && settlements.length < 12) {
    for (const u of my.filter(u => u.type === 'settlers')) {
      const goal = bestTownSite(state, pid, u.at);
      if (goal === u.at && (a = tryAct(state, pid, { type: 'std', kind: 'town', unit: u.id }))) return a;
      if (goal !== null) {
        const to = stepToward(state, u, goal);
        if (to !== null && (a = tryAct(state, pid, { type: 'move', unit: u.id, to }))) return a;
      }
    }
    if (!my.some(u => u.type === 'settlers')) {
      for (const junction of expansionSpots(state, pid)) {
        if (p.res.gold < 6 || bestTownSite(state, pid, junction) === null) continue;
        if ((a = tryAct(state, pid, { type: 'std', kind: 'settlers', junction }))) return a;
      }
    }
  }

  if (p.res.gold >= 50 && p.res.lux >= 3 && (a = tryAct(state, pid, { type: 'patronage' }))) return a;

  // Settlers found a town once they stand on a good site.
  for (const u of my) {
    if (u.type !== 'settlers') continue;
    const goal = bestTownSite(state, pid, u.at);
    if (goal === u.at || (E.movesLeft(state, u) === 0 && !E.townSiteError(state, u.at) && siteScore(state, u.at, pid) >= 3.5)) {
      if ((a = tryAct(state, pid, { type: 'std', kind: 'town', unit: u.id }))) return a;
    }
  }

  // Best playable card.
  let bestCard = null;
  let bestNet = -1;
  for (const c of p.hand) {
    if (E.check(state, pid, { type: 'playCard', card: c }) !== null) continue;
    const net = cardValue(state, pid, c) - cardExpense(state, pid, c);
    if (net > bestNet) { bestNet = net; bestCard = c; }
  }
  if (bestCard) return { type: 'playCard', card: bestCard, pay: E.autoPay(state, pid, bestCard) };

  // Card actions.
  for (const t of p.tableau) {
    if (t.used) continue;
    if ((a = cardActionFor(state, pid, t))) return a;
  }

  // Churches and cathedrals.
  if (state.tracks.faith < D.TRACKS.faith.max) {
    for (const j of settlements) {
      if ((a = tryAct(state, pid, { type: 'std', kind: 'church', junction: j }))) return a;
      if (p.res.gold >= 16 && (a = tryAct(state, pid, { type: 'std', kind: 'cathedral', junction: j }))) return a;
    }
  }

  // March.
  for (const u of my) {
    let goal = null;
    if (u.type === 'settlers') goal = bestTownSite(state, pid, u.at);
    else if (u.type === 'caravan') goal = tradePlan(state, pid, u)?.goal ?? state.capital;
    else goal = raidPlan(state, pid, u)?.goal ?? (state.tracks.power < D.TRACKS.power.max ? state.capital : null);
    if (goal === null || goal === u.at) continue;
    const to = stepToward(state, u, goal);
    if (to !== null && (a = tryAct(state, pid, { type: 'move', unit: u.id, to }))) return a;
  }

  // Recruit.
  const free = expansionSpots(state, pid);
  if (free.length) {
    const spot = free[0];
    const hasSettlers = my.some((u) => u.type === 'settlers');
    // If existing settlements cannot raise Faith any further, expansion is
    // necessary even late in the game; otherwise a table can never finish.
    const needFaithSites = state.tracks.faith < D.TRACKS.faith.max
      && settlements.every(j => state.settlements[j].church === 2);
    const wantTowns = needFaithSites ? settlements.length + 1 : Math.min(12, 3 + state.year);
    if (!hasSettlers && settlements.length < wantTowns && (late < 0.85 || needFaithSites) && bestTownSite(state, pid, spot) !== null && p.res.gold >= 10) {
      if ((a = tryAct(state, pid, { type: 'std', kind: 'settlers', junction: spot }))) return a;
    }
    if (!my.some((u) => u.type === 'caravan') && p.res.gold >= 12) {
      if ((a = tryAct(state, pid, { type: 'std', kind: 'caravan', junction: spot }))) return a;
    }
    const military = my.filter((u) => D.UNITS[u.type].str > 0).length;
    if (military < 2 && p.res.gold >= 8 && (state.tracks.power < D.TRACKS.power.max
      || raidPlan(state, pid, { owner: pid, type: 'soldiers', at: spot, moved: 0 }))) {
      if ((a = tryAct(state, pid, { type: 'std', kind: 'soldiers', junction: spot }))) return a;
    }
  }

  // Cities, roads, tribute.
  if (p.res.gold >= 22) {
    for (const j of settlements) {
      if (state.settlements[j].type !== 'town') continue;
      const opts = E.bonusOptions(state, j).sort((x, y) => productionValue(state, pid, y) - productionValue(state, pid, x));
      if ((a = tryAct(state, pid, { type: 'std', kind: 'city', junction: j, bonus: opts[0] }))) return a;
    }
  }
  if (p.res.gold >= 16 && E.count(state, pid, 'roads') < 8 && late < 0.8) {
    const e = roadGoal(state, pid);
    if (e !== null && (a = tryAct(state, pid, { type: 'std', kind: 'road', edge: e }))) return a;
  }
  if (p.res.lux >= 3 && p.res.lux < 8 && p.res.gold >= (late > 0.6 ? 18 : 26) && (a = tryAct(state, pid, { type: 'patronage' }))) return a;
  if (p.res.gold >= (late > 0.6 ? 22 : 30) && (a = tryAct(state, pid, { type: 'std', kind: 'tribute' }))) return a;
  // Granaries and stockpiles overflowing: take the surplus to market.
  for (const [r, keep] of [['food', 14], ['stone', 14], ['ore', 12]]) {
    if (p.res[r] >= keep + 8 && (a = tryAct(state, pid, { type: 'sellGoods', res: r, n: p.res[r] - keep }))) return a;
  }
  return null;
}

export function botAction(state, pid) {
  const p = state.players[pid];
  switch (state.phase) {
    case 'capitalVote':
      return { type: 'voteCapital', approve: true };
    case 'setup': {
      const house = [...p.houseChoices].sort((a, b) =>
        ({ lapidar: 10, verdane: 9, sapiens: 7, regalis: 6, sanctus: 5, aurelis: 4, ferrum: 3, viator: 3, opulus: 2, martel: 1 }[b]
          - { lapidar: 10, verdane: 9, sapiens: 7, regalis: 6, sanctus: 5, aurelis: 4, ferrum: 3, viator: 3, opulus: 2, martel: 1 }[a]))[0];
      const ranked = p.draft
        .map((c) => ({ c, net: cardValue(state, pid, c) - (state.phase === 'research' ? Math.min(CARD_BY_ID[c].cost, cardExpense(state, pid, c)) : CARD_BY_ID[c].cost) }))
        .filter((x) => x.net >= 2 && !CARD_BY_ID[x.c].req)
        .sort((x, y) => y.net - x.net)
        .slice(0, 4)
        .map((x) => x.c);
      return { type: 'chooseSetup', house, keep: ranked };
    }
    case 'placeCapitals': {
      if (state.pending.length) return resolvePending(state, pid);
      const map = E.mapOf(state);
      const dist = distFrom(state, [state.capital]);
      let best = null, bestBonus, bestS = -Infinity;
      const targets = { food: 3, stone: 3, rm: 2, ore: 1, gold: 2 };
      const weights = { food: 5, stone: 5, rm: 3, ore: 1.5, gold: 1.5 };
      const houseProd = {};
      for (const f of D.HOUSE_BY_ID[p.house].start || []) if (f[0] === 'prod') houseProd[f[1]] = f[2];
      for (const J of map.junctions) {
        if (E.capitalSiteError(state, J.id)) continue;
        for (const bonus of E.bonusOptions(state, J.id)) {
          let value = 0;
          for (const r of Object.keys(targets)) {
            const n = (J.yields[r] || 0) + (houseProd[r] || 0) + (bonus === r ? 2 : 0);
            value += weights[r] * targets[r] * Math.log1p(n / targets[r]);
          }
          value -= 0.3 * (dist.get(J.id) ?? 20);
          if (value > bestS) { bestS = value; best = J.id; bestBonus = bonus; }
        }
      }
      return { type: 'placeCapital', junction: best, bonus: bestBonus };
    }
    case 'research': {
      const each = E.cardBuyCost(state, pid);
      const max = Math.min(p.res.gold >= 40 ? 4 : 3, Math.floor(Math.max(0, p.res.gold - 8) / Math.max(1, each)));
      const keep = p.draft
        .map((c) => ({ c, net: cardValue(state, pid, c) - (state.phase === 'research' ? Math.min(CARD_BY_ID[c].cost, cardExpense(state, pid, c)) : CARD_BY_ID[c].cost) }))
        .filter((x) => x.net >= 3)
        .sort((x, y) => y.net - x.net)
        .slice(0, Math.max(0, max))
        .map((x) => x.c);
      return { type: 'buyCards', keep };
    }
    case 'action': {
      if (state.pending.length) return resolvePending(state, pid);
      // Computer dukes let everyone's units through, so the roads never jam.
      const closed = state.order.find((o) => o !== pid && !state.players[pid].passage[o]);
      if (closed) return { type: 'setPassage', pid: closed, allow: true };
      const a = chooseAction(state, pid);
      if (a) return a;
      return state.turn.n > 0 ? { type: 'endTurn' } : { type: 'pass' };
    }
    default:
      return null;
  }
}

// A move that is always legal, used if a bot's first choice is somehow refused.
export function fallbackAction(state, pid) {
  if (state.pending.length) return { type: 'resolve', skip: true };
  if (state.phase === 'action') return state.turn.n > 0 ? { type: 'endTurn' } : { type: 'pass' };
  if (state.phase === 'research') return { type: 'buyCards', keep: [] };
  if (state.phase === 'setup') return { type: 'chooseSetup', house: state.players[pid].houseChoices[0], keep: [] };
  return null;
}
