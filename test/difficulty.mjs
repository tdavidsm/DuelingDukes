import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import * as E from '../js/engine/engine.js';
import { botAction } from '../js/engine/bot.js';
import { botAction as easy } from '../js/engine/bot-easy.js';
import { botAction as hard } from '../js/engine/bot-hard.js';
import { botAction as expert } from '../js/engine/bot-expert.js';
import { HostSession } from '../js/net.js';
import { DIFFICULTIES, normalizeDifficulty } from '../js/engine/difficulty.js';
const storage = new Map();
globalThis.localStorage = { getItem: k => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, v), removeItem: k => storage.delete(k) };
globalThis.location = { search: '' };
const manifest = JSON.parse(readFileSync(new URL('./fixtures/ai-versions.json', import.meta.url)));
for (const [file, sha] of Object.entries(manifest.frozen)) {
  const bytes = readFileSync(new URL('../js/engine/' + file, import.meta.url));
  assert.equal(createHash('sha256').update(bytes).digest('hex'), sha, `${file} must remain unchanged`);
}
for (const level of DIFFICULTIES) {
  const session = new HostSession({ name: 'Tester', online: false });
  session.scheduleBots = () => {};
  session.addBot(); session.setDifficulty(level.id);
  assert.equal(session.lobby().difficulty, level.id);
  session.start(19);
  assert.equal(session.state.players.p1.botDifficulty, level.id);
  session.setDifficulty('easy');
  assert.equal(session.difficulty, level.id, 'difficulty is locked after starting');
  const state = session.state;
  while (state.phase !== 'action') {
    const pid = E.waitingOn(state)[0];
    const a = botAction(state, pid);
    assert.deepEqual(a, { easy, hard, expert }[level.id](state, pid));
    assert.equal(E.apply(state, pid, a), null);
  }
  for (let i = 0; i < 60; i++) {
    const pid = E.waitingOn(state)[0];
    const before = JSON.stringify(state);
    const a = botAction(state, pid);
    assert.equal(JSON.stringify(state), before, 'AI must not mutate the game');
    assert.deepEqual(botAction(E.viewFor(state, pid), pid), a, 'AI cannot depend on hidden information');
    assert.equal(E.apply(state, pid, a), null);
  }
  session.save();
  const resumed = HostSession.resume();
  assert.equal(resumed.difficulty, level.id);
  assert.equal(resumed.state.players.p1.botDifficulty, level.id);
  resumed.leave(); session.leave();
}
assert.equal(normalizeDifficulty('unknown'), 'hard');
// Old games have neither the lobby field nor per-player difficulty.
const saved = JSON.parse(storage.get('duelingdukes.host'));
delete saved.difficulty;
for (const p of Object.values(saved.state.players)) delete p.botDifficulty;
storage.set('duelingdukes.host', JSON.stringify(saved));
const legacy = HostSession.resume();
assert.equal(legacy.difficulty, 'hard');
const pid = E.waitingOn(legacy.state)[0];
assert.deepEqual(botAction(legacy.state, pid), hard(legacy.state, pid));
legacy.leave();
console.log('Difficulty selection, frozen versions, public information and save/resume checks passed.');
