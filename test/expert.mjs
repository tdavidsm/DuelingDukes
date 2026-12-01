import assert from 'node:assert/strict';
import * as E from '../js/engine/engine.js';
import * as D from '../js/engine/data.js';
import { botAction } from '../js/engine/bot-expert.js';
import { CARD_BY_ID } from '../js/engine/cards.js';
function fixture() {
  const s = E.createGame({ players: [0, 1].map(i => ({ id: 'p' + i, name: 'Bot ' + i, color: D.PLAYER_COLORS[i].id })), seed: 77 });
  while (s.phase !== 'action') {
    const pid = E.waitingOn(s)[0];
    const a = botAction(s, pid);
    if (a.type === 'chooseSetup') a.keep = [];
    assert.equal(E.apply(s, pid, a), null);
  }
  for (const p of Object.values(s.players)) {
    p.res = Object.fromEntries(D.RES.map(r => [r, 0]));
    p.hand = []; p.tableau = [];
    for (const q of s.order) p.passage[q] = true;
  }
  s.units = [];
  s.tracks = Object.fromEntries(D.TRACK_IDS.map(t => [t, D.TRACKS[t].max]));
  s.titles = D.TITLES.slice(0, 3).map(t => ({ id: t.id, pid: s.turn.pid }));
  s.honors = D.HONORS.slice(0, 3).map(h => ({ id: h.id, pid: s.turn.pid }));
  return s;
}
function choose(s) {
  const pid = E.waitingOn(s)[0];
  const before = JSON.stringify(s);
  const a = botAction(s, pid);
  assert.equal(JSON.stringify(s), before);
  assert.deepEqual(botAction(E.viewFor(s, pid), pid), a);
  assert.equal(E.check(s, pid, a), null);
  return a;
}
{
  const s = fixture(), pid = s.turn.pid;
  // No card in the deck caps its counters any more (Shipwrights lost its cap of 3),
  // so this check gives Cooper's Workshop, whose only action buys a counter, a cap of 3.
  const cooper = CARD_BY_ID.cooper_s_workshop;
  cooper.tokenMax = 3;
  s.players[pid].tableau = [{ id: 'cooper_s_workshop', counters: 3, used: false }];
  s.players[pid].res.rm = 2;
  assert.notEqual(choose(s).type, 'cardAction', 'do not pay for counters on a full card');
  delete cooper.tokenMax;
}
{
  const s = fixture(), pid = s.turn.pid;
  s.players[pid].tableau = [{ id: 'sculptor_s_workshop', counters: 0, used: false }];
  s.players[pid].res.stone = 2;
  const a = choose(s);
  assert.equal(a.type, 'cardAction');
  assert.equal(a.card, 'sculptor_s_workshop', 'turn resources into final points');
}
{
  const s = fixture(), pid = s.turn.pid, rival = s.order.find(id => id !== pid);
  s.players[pid].tableau = [
    { id: 'patron_of_the_arts', used: false },
    { id: 'tapestry_trade', counters: 0, used: true },
    { id: 'royal_monument', counters: 0, used: true },
  ];
  s.players[rival].tableau = [{ id: 'amphitheater', counters: 2, used: true }];
  s.players[pid].res.stone = 1;
  const a = choose(s);
  assert.equal(a.type, 'cardAction');
  assert.equal(a.to, 'royal_monument', 'choose the higher-scoring counter recipient');
  assert.equal(a.from, 'amphitheater', 'prefer taking a rival counter to a free new counter');
}
console.log('Grandmaster counter capacity, scoring and target-selection checks passed.');
