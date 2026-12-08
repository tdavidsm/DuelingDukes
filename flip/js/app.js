// Dueling Dukes: Flip — the page. One device: solo against computer dukes, or
// pass-and-play with a hand-over screen between people.

import { installSprite } from '../../js/ui/icons.js';
import { CARD, CARDS, RES, RES_NAME, RESOURCE_CARDS, PEOPLE_CARDS, VICTORY_CARDS, HAND_SIZE } from './cards.js';
import { newGame, useRules, apply, current, canBuy, canPay, sideWorks, ownedCards, replayTargets, gainable, STATE_VERSION, DEFAULT_TARGET } from './engine.js';
import { SETS, EXPANSION_CARDS, EXPANSION_IDS } from './expansions.js';
import { EXPERIMENTAL, EXPERIMENT, cleanRules } from './experimental.js';
import { botAction, STYLES } from './bot.js';
import { h, icon, rich, flipFace } from './faces.js';
import { startRecord, noteMove, finishRecord, savedRecords, clearRecords, download, stamp } from './recorder.js';

const SAVE_KEY = 'dd-flip.save.v' + STATE_VERSION;
const PREF_KEY = 'dd-flip.prefs';
const COLORS = ['#c0392b', '#2f6fbf', '#3c8a4b', '#b8860b'];
const DELAYS = { slow: 1100, normal: 600, fast: 180, instant: 0 };
const TARGETS = [15, 20, 25, 30];

const root = document.getElementById('app');
let state = null;
let ui = freshUi();
let prefs = loadPrefs();
let botTimer = null;

function freshUi() { return { viewer: 0, cover: null, select: null, busy: false }; }
function loadPrefs() { try { return { speed: 'normal', target: DEFAULT_TARGET, ...(JSON.parse(localStorage.getItem(PREF_KEY)) || {}) }; } catch { return { speed: 'normal', target: DEFAULT_TARGET }; } }
function savePrefs() { try { localStorage.setItem(PREF_KEY, JSON.stringify(prefs)); } catch { /* */ } }
function saveGame() {
  try {
    if (!state || state.ended) localStorage.removeItem(SAVE_KEY);
    else localStorage.setItem(SAVE_KEY, JSON.stringify({ state, viewer: ui.viewer }));
  } catch { /* */ }
}
function loadSaved() { try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); return s && s.state && s.state.v === STATE_VERSION ? s : null; } catch { return null; } }
const humans = () => state.players.map((p, i) => (p.bot ? -1 : i)).filter((i) => i >= 0);

function toast(msg, kind = '') {
  let box = document.querySelector('.toasts');
  if (!box) { box = h('div', { class: 'toasts' }); document.body.append(box); }
  const t = h('div', { class: 'toast ' + kind }, msg);
  box.append(t);
  setTimeout(() => t.classList.add('gone'), 2600);
  setTimeout(() => t.remove(), 3200);
}
function modal(title, body, { wide = false, onClose = null } = {}) {
  const close = () => { wrap.remove(); document.removeEventListener('keydown', key); if (onClose) onClose(); };
  const key = (e) => { if (e.key === 'Escape') close(); };
  const wrap = h('div', { class: 'modal-wrap', onclick: (e) => { if (e.target === wrap) close(); } },
    h('div', { class: 'modal' + (wide ? ' wide' : '') },
      h('div', { class: 'modal-head' }, h('h2', {}, title), h('button', { class: 'x', onclick: close, 'aria-label': 'Close' }, '×')),
      h('div', { class: 'modal-body' }, body)));
  document.body.append(wrap);
  document.addEventListener('keydown', key);
  return close;
}

// ------------------------------------------------------------------ rules
function rulesHtml() {
  return `
<p class="lead">Every card has two sides. Play it the way up you want, and it stays that way. Gather resources, buy cards,
and turn your plays into <b>Favor</b>. Reach the target first.</p>
<h3>Your deck</h3>
<p>You start with 12 cards: two each of Gold/Food, Stone/Ore and Materials/Luxuries, and two each of Acolyte/Scholar,
Worker/Artisan and Noble/Merchant. Draw ${HAND_SIZE}. When your draw pile runs out, shuffle your discard pile.</p>
<h3>Your turn</h3>
<p>There are no phases. In any order, as often as you like:</p>
<ul>
<li><b>Play a card</b> from your hand: click the half you want. That half's name is now upright, and the card cannot be turned again.
A side with a cost (such as Scholar’s −1 Gold) does nothing at all unless you can pay it when you play it.</li>
<li><b>Buy a card</b> from the supply by paying the two resources on its banner. It goes to your discard pile.
Soldiers/Knights also need a <i>Noble</i> played this turn, Towns/Cities a <i>Worker</i>, and Church/Cathedral an <i>Acolyte</i>:
each one you play lets you buy one such card.</li>
</ul>
<p>When you end your turn, unspent resources are lost; discard everything and draw ${HAND_SIZE}.</p>
<h3>The cards</h3>
<table class="chains">
<tr><th>Card</th><th>Cost</th><th>One side</th><th>Other side</th></tr>
<tr><td>Gold / Food</td><td>Gold, Food</td><td>+1 Gold</td><td>+1 Food</td></tr>
<tr><td>Stone / Ore</td><td>Stone, Ore</td><td>+1 Stone</td><td>+1 Ore</td></tr>
<tr><td>Materials / Luxuries</td><td>Materials, Luxuries</td><td>+1 Raw Materials</td><td>+1 Luxuries</td></tr>
<tr><td>Acolyte / Scholar</td><td>Gold, Stone</td><td>Draw 1; lets you buy a Church/Cathedral</td><td>−1 Gold: draw 3</td></tr>
<tr><td>Worker / Artisan</td><td>Food, Materials</td><td>+1 resource of your choice; lets you buy a Town/City</td><td>−1 Stone: +1 Favor</td></tr>
<tr><td>Noble / Merchant</td><td>Ore, Luxuries</td><td>+2 Luxuries; lets you buy Soldiers/Knights</td><td>Give up any 2 of your resources: +2 resources of your choice</td></tr>
<tr><td>Soldiers / Knights</td><td>Food, Ore + a Noble</td><td>+2 Gold</td><td>−1 Ore: +1 Favor</td></tr>
<tr><td>Town / City</td><td>Gold, Materials + a Worker</td><td>Take a Resource card from the supply into your hand</td><td>−1 Gold, −1 Food: +2 Favor</td></tr>
<tr><td>Church / Cathedral</td><td>Stone, Luxuries + an Acolyte</td><td>Draw 3</td><td>Discard 2 other cards: +2 Favor</td></tr>
</table>
<h3>The end</h3>
<p>When a duke ends a turn with at least the target Favor (${state ? state.target : DEFAULT_TARGET} in this game), finish the round so everyone has
had the same number of turns. The most Favor wins; a tie is shared.</p>`;
}
// The expansion cards in this game, with their rules.
function kingdomRules() {
  const k = state && state.kingdom ? state.kingdom : [];
  if (!k.length) return null;
  return h('div', {},
    h('h3', {}, 'Expansion cards in this game'),
    h('p', {}, 'They cost what their banner shows; one with a person on its banner also needs that person played this turn, as for the Victory cards. ',
      '“Remove” and “set aside” take a card out of your deck for good. An attack lasts until the end of each rival’s next turn, unless they are protected.'),
    h('table', { class: 'chains' }, h('tr', {}, h('th', {}, 'Card'), h('th', {}, 'Set'), h('th', {}, 'One side'), h('th', {}, 'Other side')),
      k.map((id) => {
        const d = CARD[id];
        return h('tr', {}, h('td', {}, d.name, d.needs ? h('div', { class: 'small muted' }, '+ ' + d.needsSide) : null), h('td', { class: 'small' }, SETS.find((x) => x.id === d.set).name),
          d.sides.map((sd) => h('td', {}, h('b', {}, sd.name), ': ', rich(sd.text))));
      })));
}
// The experimental rules in this game (they replace what the card table below says).
function experimentalRules() {
  const r = state && state.rules ? state.rules : [];
  if (!r.length) return null;
  return h('div', { class: 'exp-box' }, h('h3', {}, 'Experimental rules in this game'),
    h('p', {}, 'These replace the rules for those cards in the table below; the cards themselves show the new rule.'),
    h('ul', {}, r.map((id) => h('li', {}, h('b', {}, EXPERIMENT[id].name), ': ', EXPERIMENT[id].text))));
}
function showRules() { modal('How to play Dueling Dukes: Flip', h('div', { class: 'rules' }, experimentalRules(), h('div', { html: rulesHtml() }), kingdomRules()), { wide: true }); }

// ------------------------------------------------------------------ title screen
function showHome() {
  stopBots();
  state = null;
  ui = freshUi();
  const saved = loadSaved();
  const seats = prefs.seats || [
    { name: localName() || 'You', bot: false },
    { name: 'Duke Aldric', bot: true },
  ];
  const list = h('div', { class: 'seats' });
  const draw = () => {
    list.replaceChildren();
    seats.forEach((s, i) => {
      list.append(h('div', { class: 'seat' },
        h('span', { class: 'dot', style: { background: COLORS[i] } }),
        h('input', { class: 'field', value: s.name, maxlength: 20, oninput: (e) => { s.name = e.target.value; } }),
        h('select', { class: 'field sel', onchange: (e) => { s.bot = e.target.value !== 'human'; s.style = s.bot ? e.target.value : null; } },
          h('option', { value: 'human', selected: !s.bot }, 'Person'),
          Object.entries(STYLES).map(([k, st]) => h('option', { value: k, selected: s.bot && (s.style || 'standard') === k }, st.label))),
        seats.length > 2 ? h('button', { class: 'btn quiet', onclick: () => { seats.splice(i, 1); draw(); }, 'aria-label': 'Remove' }, '✕') : null));
    });
    if (seats.length < 4) list.append(h('button', { class: 'btn', onclick: () => { seats.push({ name: ['Duchess Mathilde', 'Duke Osric', 'Duchess Ysolde', 'Duke Godfrey'][seats.length] || 'Duke', bot: true }); draw(); } }, '+ Add a duke'));
  };
  draw();
  const target = h('select', { class: 'field sel', onchange: (e) => { prefs.target = +e.target.value; } }, TARGETS.map((t) => h('option', { value: t, selected: prefs.target === t }, `${t} Favor`)));
  const start = () => {
    prefs.seats = seats.map((s) => ({ ...s, name: s.name.trim() || 'Duke' }));
    savePrefs();
    startGame(prefs.seats);
  };
  root.replaceChildren(h('div', { class: 'home' }, h('div', { class: 'home-card' },
    h('div', { class: 'crest', html: '<svg viewBox="0 0 120 120" aria-hidden="true"><path d="M60 6 108 22v38c0 30-21 46-48 54C33 106 12 90 12 60V22z" fill="#7a1f1f" stroke="#e2b33c" stroke-width="4"/><path d="M108 22 12 98V22z" fill="#1f3f7a"/><path d="M60 6 108 22v38c0 30-21 46-48 54C33 106 12 90 12 60V22z" fill="none" stroke="#e2b33c" stroke-width="4"/><path d="M108 22 12 98" stroke="#e2b33c" stroke-width="4"/></svg>' }),
    h('h1', {}, 'Dueling Dukes'),
    h('div', { class: 'subtitle' }, 'Flip'),
    h('p', { class: 'tagline' }, 'Every card has two sides, and you choose one when you play it. Play, buy and score Favor in any order; first to the target wins.'),
    h('label', { class: 'label' }, 'Dukes at the table'), list,
    h('div', { class: 'target-row' }, h('label', { class: 'label', style: { margin: 0 } }, 'Play to'), target),
    h('div', { class: 'target-row kingdom-row' }, h('label', { class: 'label', style: { margin: 0 } }, 'Expansion cards'),
      h('span', { class: 'kingdom-sum' }, kingdomSummary()),
      h('button', { class: 'btn', onclick: () => showPicker(() => { prefs.seats = seats; showHome(); }) }, 'Choose…')),
    h('div', { class: 'target-row kingdom-row' }, h('label', { class: 'label', style: { margin: 0 } }, 'Experimental rules'),
      h('span', { class: 'kingdom-sum' }, rulesSummary()),
      h('button', { class: 'btn', onclick: () => showRulesPicker(() => { prefs.seats = seats; showHome(); }) }, 'Choose…')),
    h('div', { class: 'home-actions' },
      h('button', { class: 'btn primary big', onclick: start }, 'Begin the game'),
      saved ? h('button', { class: 'btn big', onclick: () => resume(saved) }, `Resume your game (round ${saved.state.round})`) : null,
      h('button', { class: 'btn quiet', onclick: showRules }, 'Read the rules'),
      h('button', { class: 'btn quiet', onclick: showRecorder }, `Game records (${savedRecords().length})`)),
    h('p', { class: 'fine' }, 'Two to four dukes on one device. ', h('a', { href: 'print.html' }, 'Print sheets'), ' · ', h('a', { href: 'ideas.html' }, 'Card ideas'), ' · ', h('a', { href: '../dominion/' }, 'Court & Coffers'), ' · ', h('a', { href: '../' }, 'the original board game'), '.'))));
}
function localName() { try { return localStorage.getItem('duelingdukes.name') || ''; } catch { return ''; } }

function startGame(seats) {
  state = newGame({ target: prefs.target || DEFAULT_TARGET, kingdom: prefs.kingdom || [], deal: prefs.deal || 0, rules: cleanRules(prefs.rules), players: seats.map((s, i) => ({ name: s.name, bot: s.bot, style: s.bot ? s.style || 'standard' : null, color: COLORS[i] })) });
  startRecord(state);
  ui = freshUi();
  const hs = humans();
  ui.viewer = hs.length ? hs[0] : 0;
  if (hs.length > 1) ui.cover = state.turn;
  afterChange();
}
function resume(saved) {
  state = saved.state;
  useRules(state); // the saved game's experimental rules, not the ones chosen now
  ui = freshUi();
  ui.viewer = saved.viewer || 0;
  if (humans().length > 1 && !current(state).bot) ui.cover = state.turn;
  afterChange();
}

// ------------------------------------------------------------------ playing
function act(a) {
  // record the move with what the player saw; drop it again if the rules refuse it
  noteMove(state, a);
  try {
    apply(state, a);
  } catch (e) {
    if (state.rec) state.rec.moves.pop();
    toast(e.message, 'bad');
    return false;
  }
  if (state.ended) finishRecord(state);
  return true;
}

function showRecorder() {
  const all = savedRecords();
  const mine = all.filter((r) => r.players.some((p) => !p.bot));
  modal('Game recorder', h('div', { class: 'rules' },
    h('p', {}, 'Every game is recorded on this device: each card you play and which side, each purchase, and what your hand and resources were at the time. Nothing is sent anywhere.'),
    h('p', {}, `${all.length} finished game${all.length === 1 ? '' : 's'} saved here (${mine.length} with a person playing). The last 50 are kept.`),
    h('p', {}, 'To show Claude how you play, download the records and attach the file in your chat, or add it to the repository under flip/records/.'),
    h('div', { class: 'btns' },
      h('button', { class: 'btn primary', disabled: !all.length, onclick: () => download({ records: all }, `flip-records-${stamp()}.json`) }, 'Download all records'),
      state && state.rec ? h('button', { class: 'btn', onclick: () => download(state.rec, `flip-game-${stamp()}.json`) }, state.ended ? 'Download this game' : 'Download this game so far') : null,
      h('button', { class: 'btn quiet', disabled: !all.length, onclick: (e) => { if (confirm('Delete all saved game records on this device?')) { clearRecords(); e.target.closest('.modal-wrap').remove(); toast('Records deleted.'); } } }, 'Delete saved records'))), { wide: false });
}
function afterChange() {
  saveGame();
  const pl = current(state);
  if (!state.ended && !pl.bot && ui.viewer !== state.turn) {
    if (humans().length > 1) ui.cover = state.turn;
    ui.viewer = state.turn;
  }
  render();
  scheduleBot();
}
function scheduleBot() {
  stopBots();
  if (!state || state.ended || ui.cover !== null || !current(state).bot) return;
  botTimer = setTimeout(() => {
    botTimer = null;
    if (!state || state.ended) return;
    act(botAction(state, { rollouts: 6, bias: (STYLES[current(state).style] || STYLES.standard).bias }));
    afterChange();
  }, DELAYS[prefs.speed] ?? 600);
}
function stopBots() { if (botTimer) { clearTimeout(botTimer); botTimer = null; } }

// Ask for whatever a side needs, then turn the card (if needed) and play it.
// Each question is a promise; closing a question's window leaves the card in hand.
async function playSide(card, s, el) {
  if (ui.busy || ui.select) return;
  const pl = current(state);
  const sd = CARD[card.id].sides[s];
  const go = (extra) => {
    ui.busy = true;
    if (s === 1 && el) el.classList.add('flipped');
    setTimeout(() => { ui.busy = false; if (act({ type: 'play', u: card.u, side: s, ...extra })) afterChange(); else render(); }, s === 1 && el ? 470 : 0);
  };
  if (!sideWorks(pl, card.id, s, state, card.u)) { toast(whyNot(pl, sd, card.u), 'bad'); return; }
  let extra = {};
  let ask = sd;
  if (sd.fx.replay) {
    const t = await pickPlayed(replayTargets(pl, sd.fx), sd);
    if (!t) return;
    extra.target = t.c.u;
    ask = CARD[t.c.id].sides[t.s];
    if (!sideWorks(pl, t.c.id, t.s, state, card.u)) return go(extra);
  }
  const more = await askChoices(pl, ask, card, s);
  if (more) go({ ...extra, ...more });
}

function whyNot(pl, sd, selfU) {
  const fx = sd.fx;
  if (pl.curse && pl.curse.embargo && (sd.name === 'Merchant' || sd.name === 'Town')) return `The embargo stops your ${sd.name}s this turn.`;
  if ((fx.pay && !canPay(pl.pool, fx.pay)) || fx.payAny) return `You cannot pay for ${sd.name} now.`;
  if (fx.discardFor) return `You need ${fx.discardFor.n} other cards in hand.`;
  if (fx.trash) return `${sd.name} needs a ${fx.trash.group === 'resource' ? 'Resource card' : 'card'} in hand to remove.`;
  if (fx.fromDiscard) return 'Your discard pile is empty.';
  if (fx.replay) return 'There is no card in your played row it can play again.';
  if (fx.gainCard) return 'There is none left to gain.';
  void selfU;
  return `${sd.name} can do nothing now.`;
}

// The choices of one side, asked one after another; null if a question was closed.
async function askChoices(pl, sd, card, s) {
  const fx = sd.fx;
  const out = {};
  if (fx.payAny) {
    out.payRes = await askRes(fx.payAny, 'Resources to give up', { have: { ...pl.pool } });
    if (!out.payRes) return null;
  }
  if (fx.any) {
    out.res = await askRes(fx.any, fx.payAny ? 'Resources to take' : 'Resources of your choice', { same: fx.anySame });
    if (!out.res) return null;
  }
  if (fx.gainResource) { out.pick = await new Promise((done) => chooseResourceCard(done)); if (!out.pick) return null; }
  if (fx.gainCard) {
    out.pick = await pickCard('Gain a card', 'Choose a card from the supply. It goes to your discard pile, free.', gainable(state, fx.gainCard).map((id) => ({ id, count: state.supply[id] })));
    if (!out.pick) return null;
  }
  if (fx.fromDiscard) {
    const u = await pickCard('Take a card back', 'Choose a card from your discard pile to take into your hand.', pl.discard.map((c) => ({ id: c.id, key: c.u })));
    if (u == null) return null;
    out.from = u;
  }
  if (fx.keep) {
    out.keep = await askRes(fx.keep, 'Keep for your next turn', { have: { ...pl.pool }, fewer: true });
    if (!out.keep) return null;
  }
  // choices from your hand (one per side): the hand row lets you pick the cards
  const pickHand = (opts) => new Promise((done) => { ui.select = { u: card.u, s, sel: new Set(), done, ...opts }; render(); });
  if (fx.discardFor) {
    out.discard = await pickHand({ min: fx.discardFor.n, max: fx.discardFor.n, tell: `Choose ${fx.discardFor.n} other cards to discard`, btn: 'Discard for Favor' });
    if (!out.discard) return null;
  } else if (fx.trash) {
    const t = fx.trash;
    out.trash = await pickHand({
      min: t.min || 0, max: t.n, ok: (c) => !t.group || CARD[c.id].group === t.group,
      tell: `Choose ${t.min ? (t.min === t.n ? t.n : `${t.min} to ${t.n}`) : `up to ${t.n}`} ${t.group ? 'Resource card' : 'card'}${t.n > 1 ? 's' : ''} to remove from the game`, btn: 'Remove for good',
    });
    if (!out.trash) return null;
  } else if (fx.cycle) {
    out.cycle = await pickHand({ min: 0, max: 99, tell: 'Choose any other cards to discard; you draw as many', btn: 'Discard and draw' });
    if (!out.cycle) return null;
  }
  return out;
}

// Pick n resources. have: only from what you hold (paying, keeping); same: all of one kind;
// fewer: n is the most, with a Done button.
function askRes(n, title, { have = null, same = false, fewer = false } = {}) {
  return new Promise((done) => {
    const picked = [];
    const left = have ? { ...have } : null;
    const row = h('div', { class: 'picked-row' });
    let finished = false;
    const finish = (v) => { if (finished) return; finished = true; close(); setTimeout(() => done(v), 0); };
    const btns = RES.map((r) => {
      const b = h('button', { class: 'res-btn', title: RES_NAME[r] + (left ? ` (you have ${left[r]})` : ''), disabled: left && !left[r], onclick: () => {
        if (left) { if (!left[r]) return; left[r]--; if (!left[r]) b.disabled = true; }
        if (same) { finish(Array.from({ length: n }, () => r)); return; }
        picked.push(r);
        row.append(icon(r));
        if (picked.length >= n) finish(picked);
      } }, icon(r));
      return b;
    });
    const say = same ? `Choose one kind: you take ${n} of it.` : fewer ? `Choose up to ${n} of your resources.`
      : have ? `Choose ${n} of your resources to give up.` : n > 1 ? `Choose ${n} resources (the same one twice is fine).` : 'Choose a resource.';
    const body = h('div', {}, h('p', {}, say), h('div', { class: 'choice-grid' }, btns), row,
      fewer ? h('div', { class: 'btns' }, h('button', { class: 'btn primary', onclick: () => finish(picked) }, 'Done')) : null);
    const close = modal(title, body, { onClose: () => { if (!finished) { finished = true; done(null); } } });
  });
}
function chooseResourceCard(done) {
  let close;
  let picked = false;
  const body = h('div', {}, h('p', {}, 'Take one into your hand:'),
    h('div', { class: 'choice-grid' }, RESOURCE_CARDS.map((id) => flipFace(id, { size: 'md', count: state.supply[id], cls: state.supply[id] ? '' : 'gone', onclick: () => { if (state.supply[id]) { picked = true; close(); done(id); } } }))));
  close = modal('Take a Resource card', body, { onClose: () => { if (!picked) done(null); } });
}
// Choose one of some cards (each {id, key?, count?, up?}); resolves to its key (or id), or null.
function pickCard(title, say, items) {
  return new Promise((done) => {
    let picked = false;
    const body = h('div', {}, h('p', {}, say),
      h('div', { class: 'choice-grid' }, items.map((it) => flipFace(it.id, { size: 'sm', up: it.up || 0, count: it.count ?? null, onclick: () => { picked = true; close(); done(it.key ?? it.id); } }))));
    const close = modal(title, body, { wide: items.length > 4, onClose: () => { if (!picked) done(null); } });
  });
}
async function pickPlayed(targets, sd) {
  const u = await pickCard(sd.name, sd.fx.replay.flip ? 'Choose a card you played this turn: it is played again with its other side.' : 'Choose a card you played this turn to play again.',
    targets.map((t) => ({ id: t.c.id, key: t.c.u, up: t.s })));
  return u == null ? null : targets.find((t) => t.c.u === u);
}

// The expansion cards in this game: choose sets and cards, and whether to deal a few at random.
function showPicker(onDone) {
  const chosen = new Set(prefs.kingdom || []);
  let deal = prefs.deal || 0;
  const body = h('div', { class: 'picker' });
  const count = h('b', {});
  const drawP = () => {
    count.textContent = chosen.size ? `${chosen.size} chosen` : 'none chosen: the base game';
    body.replaceChildren(
      h('p', {}, 'Pick whole sets or single cards. Each one you choose adds a pile of 10 to the supply (15 with three or four dukes). ',
        'To try a few at a time, deal some at random from the ones you chose.'),
      h('div', { class: 'btns' },
        h('button', { class: 'btn', onclick: () => { EXPANSION_IDS.forEach((id) => chosen.add(id)); drawP(); } }, 'All'),
        h('button', { class: 'btn', onclick: () => { chosen.clear(); drawP(); } }, 'None'),
        h('label', { class: 'deal' }, 'Use ',
          h('select', { class: 'field sel small', onchange: (e) => { deal = +e.target.value; } },
            [0, 4, 6, 8, 10].map((n) => h('option', { value: n, selected: deal === n }, n ? `${n} at random from them` : 'all of them'))))),
      ...SETS.map((set) => {
        const ids = EXPANSION_CARDS.filter((d) => d.set === set.id).map((d) => d.id);
        const all = ids.every((id) => chosen.has(id));
        const some = ids.some((id) => chosen.has(id));
        return h('section', { class: 'pk-set set-' + set.id },
          h('label', { class: 'pk-head' },
            h('input', { type: 'checkbox', checked: all, onchange: () => { ids.forEach((id) => (all ? chosen.delete(id) : chosen.add(id))); drawP(); } }),
            h('b', {}, set.name), h('span', { class: 'pk-rules' }, set.rules), some && !all ? h('span', { class: 'muted small' }, ` ${ids.filter((id) => chosen.has(id)).length} of ${ids.length}`) : null),
          h('div', { class: 'muted small pk-blurb' }, set.blurb),
          h('div', { class: 'pk-cards' }, ids.map((id) => h('div', { class: 'pk-card' + (chosen.has(id) ? ' on' : '') },
            flipFace(id, { size: 'sm', onclick: () => { if (chosen.has(id)) chosen.delete(id); else chosen.add(id); drawP(); } }),
            h('label', { class: 'small' }, h('input', { type: 'checkbox', checked: chosen.has(id), onchange: () => { if (chosen.has(id)) chosen.delete(id); else chosen.add(id); drawP(); } }), ' ', CARD[id].name)))));
      }),
      h('div', { class: 'btns pk-foot' }, count, h('span', { class: 'spacer' }),
        h('button', { class: 'btn primary', onclick: () => close() }, 'Done')));
  };
  drawP();
  const close = modal('Expansion cards', body, { wide: true, onClose: () => { prefs.kingdom = [...chosen]; prefs.deal = deal; savePrefs(); onDone(); } });
}
// Experimental rules: changes to base cards to try in real games (js/experimental.js).
function showRulesPicker(onDone) {
  const chosen = new Set(cleanRules(prefs.rules));
  const body = h('div', { class: 'picker exp-picker' });
  const drawR = () => {
    body.replaceChildren(
      h('p', {}, 'Rule changes being tried out. They change the base cards for your next game (the cards and the rules screen show them), and the computer dukes play by them too. ',
        'Rules on the same card replace each other. A game you resume keeps the rules it began with.'),
      ...EXPERIMENTAL.map((r) => h('label', { class: 'exp-rule' + (chosen.has(r.id) ? ' on' : '') },
        h('input', { type: 'checkbox', checked: chosen.has(r.id), onchange: () => {
          if (chosen.has(r.id)) chosen.delete(r.id);
          else { for (const o of EXPERIMENTAL) if (o.slot === r.slot) chosen.delete(o.id); chosen.add(r.id); }
          drawR();
        } }),
        h('div', {}, h('b', {}, r.name), h('div', {}, r.text), h('div', { class: 'muted small' }, 'Computer tests: ' + r.tested)))),
      h('div', { class: 'btns pk-foot' }, h('b', {}, chosen.size ? `${chosen.size} on` : 'none on: the rules as they are'), h('span', { class: 'spacer' }),
        h('button', { class: 'btn', onclick: () => { chosen.clear(); drawR(); } }, 'None'),
        h('button', { class: 'btn primary', onclick: () => close() }, 'Done')));
  };
  drawR();
  const close = modal('Experimental rules', body, { onClose: () => { prefs.rules = cleanRules([...chosen]); savePrefs(); onDone(); } });
}
const rulesSummary = () => {
  const r = cleanRules(prefs.rules);
  return r.length ? r.map((id) => EXPERIMENT[id].name).join(', ') : 'None: the rules as they are';
};
const kingdomSummary = () => {
  const k = prefs.kingdom || [];
  if (!k.length) return 'None: the base game';
  const sets = SETS.filter((set) => EXPANSION_CARDS.filter((d) => d.set === set.id).every((d) => k.includes(d.id))).map((set) => set.name);
  const loose = EXPANSION_CARDS.filter((d) => k.includes(d.id) && !sets.includes(SETS.find((x) => x.id === d.set).name)).length;
  return [...sets, loose ? `${loose} more card${loose > 1 ? 's' : ''}` : null].filter(Boolean).join(', ') + (prefs.deal && prefs.deal < k.length ? ` (${prefs.deal} dealt at random)` : '');
};

// ------------------------------------------------------------------ screen
function render() {
  if (!state) return;
  const viewer = state.players[ui.viewer];
  const me = current(state);
  const myTurn = !me.bot && state.turn === ui.viewer && !state.ended;
  root.replaceChildren(h('div', { class: 'game flip' },
    topBar(),
    h('div', { class: 'main' },
      h('div', { class: 'board' }, supplyEl(myTurn, viewer)),
      h('div', { class: 'side' }, rivalsEl(), logEl())),
    playerArea(viewer, myTurn)));
  if (ui.cover !== null && !state.ended) root.append(coverEl());
  if (state.ended) root.append(endEl());
}

function topBar() {
  const me = current(state);
  return h('div', { class: 'topbar' },
    h('div', { class: 'brand' }, h('span', { class: 'b1' }, 'Dueling Dukes: Flip')),
    h('div', { class: 'round' }, `Round ${state.round}`, state.finalRound ? h('span', { class: 'final' }, ' · final round') : null),
    h('div', { class: 'turn' }, h('span', { class: 'dot', style: { background: me.color } }), state.ended ? 'The game is over' : me.name === 'You' ? 'Your turn' : `${me.name}’s turn`),
    h('div', { class: 'muted' }, `First to ${state.target} Favor`),
    state.rules && state.rules.length ? h('button', { class: 'mini-chip exp-chip', title: state.rules.map((id) => EXPERIMENT[id].text).join('\n'), onclick: showRules }, 'Experimental rules') : null,
    h('div', { class: 'spacer' }),
    h('select', { class: 'field sel small', title: 'Computer speed', onchange: (e) => { prefs.speed = e.target.value; savePrefs(); scheduleBot(); } },
      Object.keys(DELAYS).map((k) => h('option', { value: k, selected: prefs.speed === k }, 'Speed: ' + k))),
    h('button', { class: 'btn', onclick: showRecorder, title: 'Download your game records' }, 'Records'),
    h('button', { class: 'btn', onclick: showRules }, 'Rules'),
    h('button', { class: 'btn', onclick: () => { if (confirm('Leave this game? It stays saved on this device.')) showHome(); } }, 'Menu'));
}

function supplyEl(myTurn, viewer) {
  const pile = (id) => {
    const n = state.supply[id];
    const ok = myTurn && canBuy(state, viewer, id);
    return flipFace(id, {
      size: 'sm', count: n, cls: (ok ? 'can-buy' : '') + (n === 0 ? ' gone' : ''),
      onclick: () => {
        if (!myTurn) return;
        if (ok) { if (act({ type: 'buy', id })) afterChange(); return; }
        const d = CARD[id];
        if (!n) toast(`No ${d.name} left.`, 'bad');
        else if (!canBuy(state, { ...viewer, unlock: { '*': 1 } }, id)) toast(`${d.name} costs ${Object.keys(d.cost).map((r) => RES_NAME[r]).join(' and ')}.`, 'bad');
        else toast(`${d.name} needs a ${d.needsSide} played this turn.`, 'bad');
      },
    });
  };
  return h('section', { class: 'supply' },
    h('div', { class: 'sec-head' }, h('h3', {}, 'Supply'), h('span', { class: 'muted' }, 'Click a glowing card to buy it.')),
    h('div', { class: 'supply-grid' },
      [['Resources', RESOURCE_CARDS], ['People', PEOPLE_CARDS], ['Victory', VICTORY_CARDS]].map(([label, ids]) =>
        h('div', { class: 'pile-group' }, h('div', { class: 'grp-label' }, label), h('div', { class: 'row' }, ids.map(pile))))),
    state.kingdom && state.kingdom.length ? h('div', { class: 'pile-group expansion-group' }, h('div', { class: 'grp-label' }, 'Expansion'),
      h('div', { class: 'row wrap' }, state.kingdom.map(pile))) : null);
}

function rivalsEl() {
  return h('section', { class: 'rivals' }, state.players.map((p, i) => h('div', { class: 'rival' + (i === state.turn ? ' active' : '') },
    h('div', { class: 'r-head' }, h('span', { class: 'dot', style: { background: p.color } }), h('b', {}, p.name),
      p.bot ? h('span', { class: 'muted small' }, p.style === 'citybuilder' ? ' (City builder)' : ' (computer)') : null, h('span', { class: 'spacer' }),
      h('span', { class: 'fp-chip', title: 'Favor' }, `${p.favor} / ${state.target}`)),
    h('div', { class: 'favor-bar' }, h('div', { style: { width: Math.min(100, 100 * p.favor / state.target) + '%' } })),
    statusChips(p),
    h('div', { class: 'r-line muted small' }, `${ownedCards(p).length} cards · hand ${p.hand.length} · draw ${p.deck.length} · discard ${p.discard.length}`),
    i === state.turn && p.play.length ? h('div', { class: 'r-charters' }, p.play.map((c) => h('span', { class: 'mini-chip' }, CARD[c.id].sides[c.side].name))) : null)));
}

function logEl() {
  return h('section', { class: 'log' }, h('div', { class: 'sec-head' }, h('h3', {}, 'Chronicle')),
    h('div', { class: 'log-list' }, state.log.slice(-60).reverse().map((l) => h('div', { class: 'log-item' + (l.who === null ? ' sys' : '') },
      l.who !== null ? h('span', { class: 'dot', style: { background: state.players[l.who].color } }) : null,
      l.who !== null ? h('b', {}, state.players[l.who].name + ' ') : null, rich(l.text)))));
}

function statusChips(p) {
  const chips = [];
  if (p.protected) chips.push(['Protected from attacks', 'good']);
  if (p.curse && p.curse.embargo) chips.push(['Embargo: Merchants and Towns do nothing', 'bad']);
  if (p.curse && p.curse.cathedral) chips.push([`Excommunicated: Cathedrals −${p.curse.cathedral} Favor`, 'bad']);
  const saved = Object.entries(p.saved || {}).filter(([, n]) => n > 0);
  if (saved.length) chips.push(['Kept for next turn: ' + saved.map(([r, n]) => `${n} ${RES_NAME[r]}`).join(', '), 'good']);
  return chips.length ? h('div', { class: 'status-chips' }, chips.map(([t, k]) => h('span', { class: 'mini-chip ' + k }, t))) : null;
}

function playerArea(pl, myTurn) {
  const unlocks = Object.entries(pl.unlock).filter(([, n]) => n > 0);
  const perks = [];
  if (pl.discount > 0) perks.push(`Next buy costs ${pl.discount} less`);
  for (const k of Object.keys(pl.free || {})) perks.push(`${k}s cost nothing`);
  for (const [k, n] of Object.entries(pl.bonusDraw || {})) perks.push(`Each ${k} draws ${n} more`);
  // a draw that asks for cards back is chosen from the hand, like a discard
  if (myTurn && pl.pending && !ui.select) {
    const p = pl.pending;
    ui.select = {
      u: null, sel: new Set(), min: p.n, max: p.n, pending: true,
      tell: `${p.from}: choose ${p.n} card${p.n > 1 ? 's' : ''} to ${p.kind === 'discard' ? 'discard' : 'put back on top of your draw pile'}`,
      btn: p.kind === 'discard' ? 'Discard' : 'Put back',
      done: (uids) => { if (act({ type: 'resolve', uids })) afterChange(); else render(); },
    };
  }
  const bar = h('div', { class: 'action-bar' + (myTurn ? '' : ' waiting') });
  if (!myTurn) bar.append(state.ended ? '' : `Waiting for ${current(state).name}…`);
  else if (ui.select) {
    const d = ui.select;
    const ready = d.sel.size >= d.min && d.sel.size <= d.max;
    bar.append(h('div', { class: 'tell' }, `${d.tell} (${d.sel.size} chosen).`),
      h('div', { class: 'btns' },
        d.pending ? null : h('button', { class: 'btn', onclick: () => { const done = d.done; ui.select = null; render(); done(null); } }, 'Cancel'),
        h('button', { class: 'btn primary', disabled: !ready, onclick: () => { const done = d.done; const uids = [...d.sel]; ui.select = null; if (d.pending) done(uids); else { render(); done(uids); } } }, d.btn)));
  } else {
    bar.append(h('div', { class: 'tell', html: '<b>Your turn.</b> Click the half of a card you want to play, or a glowing supply card to buy it. Play and buy in any order.' }),
      h('div', { class: 'btns' }, h('button', { class: 'btn primary', onclick: () => { if (act({ type: 'endTurn' })) afterChange(); } }, 'End turn')));
  }
  const handCard = (c) => {
    if (myTurn && ui.select) {
      const d = ui.select;
      if (c.u === d.u) return flipFace(c.id, { size: 'md', up: d.s, cls: 'choosing' });
      const sel = d.sel.has(c.u);
      const can = !d.ok || d.ok(c);
      const full = d.sel.size >= d.max;
      return flipFace(c.id, { size: 'md', cls: sel ? 'pick chosen' : full || !can ? '' : 'pick', onclick: () => {
        if (sel) d.sel.delete(c.u); else if (can && d.sel.size < d.max) d.sel.add(c.u);
        render();
      } });
    }
    if (!myTurn) return flipFace(c.id, { size: 'md' });
    let el = null;
    el = flipFace(c.id, { size: 'md', onPick: (s) => playSide(c, s, el), works: (s) => sideWorks(pl, c.id, s, state, c.u) || !!CARD[c.id].sides[s].fx.discardFor });
    return el;
  };
  return h('section', { class: 'you' + (myTurn ? ' my-turn' : '') },
    h('div', { class: 'you-head' },
      h('span', { class: 'dot', style: { background: pl.color } }), h('h3', {}, pl.name),
      h('span', { class: 'fp-chip' }, `${pl.favor} Favor`),
      h('div', { class: 'pool' }, RES.map((r) => h('span', { class: 'amt' + (pl.pool[r] ? '' : ' zero') }, icon(r), String(pl.pool[r])))),
      unlocks.length ? h('div', { class: 'unlocks' }, unlocks.map(([id, n]) => {
        const what = id === '*' ? 'any card that needs a person' : CARD[id].name;
        return h('span', { class: 'mini-chip', title: `You may buy ${n} ${what}` }, `May buy ${n} × ${what}`);
      })) : null,
      perks.length ? h('div', { class: 'unlocks' }, perks.map((t) => h('span', { class: 'mini-chip good' }, t))) : null,
      statusChips(pl),
      h('div', { class: 'spacer' }),
      h('div', { class: 'muted small' }, `Draw pile ${pl.deck.length} · discard ${pl.discard.length} · ${ownedCards(pl).length} cards`)),
    bar,
    h('div', { class: 'you-body' },
      h('div', { class: 'zone hand' }, h('div', { class: 'zone-label' }, `Your hand (${pl.hand.length})`),
        h('div', { class: 'row hand-row' }, pl.hand.length ? pl.hand.map(handCard) : h('div', { class: 'card empty md' }, 'No cards'))),
      pl.play.length ? h('div', { class: 'side-zones' }, h('div', { class: 'zone played' }, h('div', { class: 'zone-label' }, 'Played this turn'),
        h('div', { class: 'row' }, pl.play.map((c) => flipFace(c.id, { size: 'xs', up: c.side }))))) : null));
}

function coverEl() {
  const p = state.players[ui.cover];
  return h('div', { class: 'cover' }, h('div', { class: 'cover-card' },
    h('h2', {}, `Pass the device to ${p.name}`), h('p', {}, 'The other dukes should look away.'),
    h('button', { class: 'btn primary big', onclick: () => { ui.cover = null; afterChange(); } }, `I am ${p.name}: show my hand`)));
}
function endEl() {
  const order = state.players.map((p, i) => i).sort((a, b) => state.players[b].favor - state.players[a].favor);
  return h('div', { class: 'cover end' }, h('div', { class: 'cover-card wide' },
    h('h2', {}, state.winners.length > 1 ? 'A shared victory' : `${state.players[state.winners[0]].name} wins the king’s favor`),
    h('p', { class: 'muted' }, `After ${state.round} rounds, playing to ${state.target} Favor.`),
    h('div', { class: 'scores' }, order.map((i) => {
      const p = state.players[i];
      const counts = {};
      for (const c of ownedCards(p)) counts[c.id] = (counts[c.id] || 0) + 1;
      return h('div', { class: 'score-col' + (state.winners.includes(i) ? ' win' : '') },
        h('div', { class: 'sc-head' }, h('span', { class: 'dot', style: { background: p.color } }), h('b', {}, p.name), h('span', { class: 'fp-chip big' }, p.favor + ' Favor')),
        h('table', {}, CARDS.filter((d) => counts[d.id]).map((d) => h('tr', {}, h('td', {}, d.name), h('td', { class: 'num' }, String(counts[d.id]))))));
    })),
    h('div', { class: 'btns' },
      h('button', { class: 'btn primary big', onclick: () => startGame(prefs.seats || state.players.map((p) => ({ name: p.name, bot: p.bot }))) }, 'Play again'),
      h('button', { class: 'btn big', onclick: () => showHome() }, 'Back to the title'),
      h('button', { class: 'btn big', onclick: () => download(state.rec, `flip-game-${stamp()}.json`) }, 'Download game record'),
      h('button', { class: 'btn big quiet', onclick: (e) => e.target.closest('.cover').remove() }, 'Look at the table'))));
}

installSprite();
showHome();
