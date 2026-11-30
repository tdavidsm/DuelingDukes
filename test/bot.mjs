import assert from 'node:assert/strict';
import * as E from '../js/engine/engine.js';
import * as D from '../js/engine/data.js';
import { botAction } from '../js/engine/bot.js';

function fresh() {
  const s = E.createGame({ players: [0, 1, 2].map(i => ({ id: `p${i}`, name: `Duke ${i}`, color: D.PLAYER_COLORS[i].id })), seed: 7, style: 'lake' });
  while (s.phase !== 'action') {
    const pid = E.waitingOn(s)[0];
    const a = botAction(s, pid);
    if (a.type === 'chooseSetup') a.keep = [];
    assert.equal(E.apply(s, pid, a), null);
  }
  for (const p of Object.values(s.players)) {
    p.res = { gold: 0, stone: 0, ore: 0, food: 0, rm: 0, lux: 0 };
    for (const q of s.order) p.passage[q] = true;
  }
  s.units = [];
  return s;
}
function unit(s, pid, type, at) {
  const u = { id: s.nextUnit++, owner: pid, type, at, moved: 0, acted: false, done: false };
  s.units.push(u); return u;
}
function choose(s) {
  const before = JSON.stringify(s);
  const a = botAction(s, s.turn.pid);
  assert.equal(JSON.stringify(s), before, 'planning must not mutate state');
  assert.equal(E.check(s, s.turn.pid, a), null, JSON.stringify(a));
  return a;
}
{
  const s = fresh(), pid = s.turn.pid;
  s.players[pid].rf = 32; s.players[pid].res.gold = 8;
  assert.equal(choose(s).type, 'claimTitle', 'claim a title before spending its fee');
}
{
  const s = fresh(), pid = s.turn.pid;
  s.players[pid].stats.trades = 5; s.players[pid].res.gold = 20;
  assert.deepEqual(choose(s), { type: 'fundHonor', id: 'merchant' }, 'fund a strong honor at its actual price');
}
{
  const s = fresh(), pid = s.turn.pid;
  const home = E.settlementsOf(s, pid)[0];
  const spots = E.mapOf(s).junctions.filter(j => j.land && j.id !== s.capital && j.id !== home);
  unit(s, pid, 'soldiers', spots[0].id); unit(s, pid, 'soldiers', spots[1].id);
  s.players[pid].res.gold = 10; s.players[pid].res.ore = 2; s.players[pid].res.food = 2;
  assert.equal(choose(s).kind, 'soldiers', 'recruit the third regiment for Lord Marshal');
}
{
  const s = fresh(), pid = s.turn.pid, rival = s.order.find(p => p !== pid);
  s.tracks.power = D.TRACKS.power.max;
  const j = E.mapOf(s).junctions.find(j => j.land && !j.fortified && !s.settlements[j.id] && j.id !== s.capital);
  s.settlements[j.id] = { owner: rival, type: 'town', church: 0 };
  s.players[rival].res.ore = 10;
  const u = unit(s, pid, 'knights', j.id);
  assert.equal(choose(s).type, 'raid', 'take valuable loot');
  u.at = j.adj.find(at => E.mapOf(s).junctions[at].land && at !== s.capital);
  assert.equal(choose(s).type, 'move', 'deliberately march toward a raid');
  assert.equal(choose(s).to, j.id);
  s.settlements[j.id].raided = s.year;
  assert.notEqual(choose(s).type, 'raid', 'do not raid a spent target');
}
{
  const s = fresh(), pid = s.turn.pid;
  const u = unit(s, pid, 'caravan', s.capital);
  for (const m of Object.values(s.trade)) m.traded = true;
  s.trade.ore.traded = false; s.trade.ore.pos = D.TRADE_STEPS - 1;
  s.players[pid].res.rm = 30;
  assert.equal(choose(s).type, 'tradeCapital');
  assert.equal(choose(s).pay, 'rm', 'spend surplus materials to buy scarce ore');
  u.acted = true;
  assert.notEqual(choose(s).type, 'tradeCapital');
}
{
  const s = fresh(), pid = s.turn.pid, rival = s.order.find(p => p !== pid);
  const home = E.settlementsOf(s, rival).find(j => s.settlements[j].type === 'capital');
  unit(s, pid, 'caravan', home);
  for (const m of Object.values(s.trade)) m.traded = true;
  s.players[pid].res.food = 40; s.players[rival].res.ore = 20;
  assert.equal(choose(s).type, 'tradeDuke', 'trade surplus for scarce goods when worth losing the caravan');
  s.players[pid].res.food = 2;
  assert.notEqual(choose(s).type, 'tradeDuke', 'reject uneconomic duke trades');
}
{
  const s = fresh(), pid = s.turn.pid;
  s.tracks.power = D.TRACKS.power.max;
  s.tracks.wealth = D.TRACKS.wealth.max;
  s.tracks.culture = D.TRACKS.culture.max;
  s.tracks.faith = D.TRACKS.faith.max - 1;
  s.honors = D.HONORS.slice(0, 3).map(h => ({ id: h.id, pid }));
  for (const j of E.settlementsOf(s, pid)) s.settlements[j].church = 2;
  s.players[pid].res.gold = 10; s.players[pid].res.food = 4;
  assert.equal(choose(s).kind, 'settlers', 'expand late when Faith needs new church sites');
}
{
  const s = fresh(), pid = s.turn.pid;
  s.tracks.power = D.TRACKS.power.max;
  s.players[pid].hand = ['fortress'];
  s.players[pid].res.stone = 40;
  const a = choose(s);
  assert.equal(a.type, 'playCard', 'use surplus goods for affordable scoring cards');
  assert.equal(a.card, 'fortress');
  assert.deepEqual(botAction(E.viewFor(s, pid), pid), a, 'decision must not need hidden information');
}
console.log('Strategic bot checks passed.');
