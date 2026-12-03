// Dueling Dukes: Court & Coffers — the page. One device: solo against computer
// dukes, or pass-and-play with a hand-over screen between people.

import { installSprite } from '../../js/ui/icons.js';
import { CARD, RES, RES_NAME, BASICS, VICTORY, pluralName } from './cards.js';
import { h, icon, rich, cardFace } from './faces.js';
import {
  newGame, apply, current, def, legalPlays, costFor, canPay, chooseSacrifice,
  resourceCards, validChoice, ownedCards, score, scoreBreakdown, upgradable, STATE_VERSION, endReached,
} from './engine.js';
import { botAction, chooseProduction, aimFor } from './bot.js';
import { rulesHtml } from './rules.js';

const SAVE_KEY = 'dd-court-coffers.save.v' + STATE_VERSION;
const PREF_KEY = 'dd-court-coffers.prefs';
const COLORS = ['#c0392b', '#2f6fbf', '#3c8a4b', '#b8860b'];
const STYLE_NAMES = { balanced: 'Balanced', military: 'Military', builder: 'Builder', church: 'Church' };

const root = document.getElementById('app');
let state = null;       // the game
let ui = freshUi();
let prefs = loadPrefs();
let botTimer = null;

function freshUi() {
  return { viewer: 0, cover: null, choices: null, aim: null, inspect: null, trashSel: new Set(), logOpen: false, flash: null, freeCycle: false };
}

// ------------------------------------------------------------------ helpers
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
function loadPrefs() {
  try { return { speed: 'normal', ...(JSON.parse(localStorage.getItem(PREF_KEY)) || {}) }; } catch { return { speed: 'normal' }; }
}
function savePrefs() { try { localStorage.setItem(PREF_KEY, JSON.stringify(prefs)); } catch { /* no storage */ } }
function saveGame() {
  try {
    if (!state || state.ended) localStorage.removeItem(SAVE_KEY);
    else localStorage.setItem(SAVE_KEY, JSON.stringify({ state, viewer: ui.viewer }));
  } catch { /* no storage */ }
}
function loadSaved() {
  try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); return s && s.state && s.state.v === STATE_VERSION ? s : null; } catch { return null; }
}
const humans = () => state.players.map((p, i) => (p.bot ? -1 : i)).filter((i) => i >= 0);

// ------------------------------------------------------------------ title screen
function showHome() {
  stopBots();
  state = null;
  ui = freshUi();
  const saved = loadSaved();
  const seats = prefs.seats || [
    { name: localName() || 'You', bot: false, style: 'balanced' },
    { name: 'Duke Aldric', bot: true, style: 'balanced' },
  ];
  const list = h('div', { class: 'seats' });
  const draw = () => {
    list.replaceChildren();
    seats.forEach((s, i) => {
      list.append(h('div', { class: 'seat' },
        h('span', { class: 'dot', style: { background: COLORS[i] } }),
        h('input', { class: 'field', value: s.name, maxlength: 20, oninput: (e) => { s.name = e.target.value; } }),
        h('select', { class: 'field sel', onchange: (e) => { s.bot = e.target.value !== 'human'; if (s.bot) s.style = e.target.value; draw(); } },
          h('option', { value: 'human', selected: !s.bot }, 'Person'),
          Object.entries(STYLE_NAMES).map(([k, v]) => h('option', { value: k, selected: s.bot && s.style === k }, 'Computer: ' + v))),
        seats.length > 2 ? h('button', { class: 'btn quiet', onclick: () => { seats.splice(i, 1); draw(); }, 'aria-label': 'Remove' }, '✕') : null));
    });
    if (seats.length < 4) {
      list.append(h('button', { class: 'btn', onclick: () => {
        const names = ['Duchess Mathilde', 'Duke Osric', 'Duchess Ysolde', 'Duke Godfrey'];
        seats.push({ name: names[seats.length] || 'Duke', bot: true, style: ['military', 'builder', 'church'][seats.length % 3] });
        draw();
      } }, '+ Add a duke'));
    }
  };
  draw();
  const start = () => {
    prefs.seats = seats.map((s) => ({ ...s, name: s.name.trim() || 'Duke' }));
    savePrefs();
    const first = seats.find((s) => !s.bot);
    if (first) try { localStorage.setItem('duelingdukes.name', first.name); } catch { /* */ }
    startGame(prefs.seats);
  };
  root.replaceChildren(h('div', { class: 'home' },
    h('div', { class: 'home-card' },
      h('div', { class: 'crest', html: crestSvg() }),
      h('h1', {}, 'Dueling Dukes'),
      h('div', { class: 'subtitle' }, 'Court & Coffers'),
      h('p', { class: 'tagline' }, 'The card game: no board, just your deck. Gather people and resources, raise Soldiers to Knights, Towns to Cities and Churches to Cathedrals, and win the king’s favor.'),
      h('label', { class: 'label' }, 'Dukes at the table'),
      list,
      h('div', { class: 'home-actions' },
        h('button', { class: 'btn primary big', onclick: start }, 'Begin the game'),
        saved ? h('button', { class: 'btn big', onclick: () => resume(saved) }, `Resume your game (round ${saved.state.round})`) : null,
        h('button', { class: 'btn quiet', onclick: showRules }, 'Read the rules')),
      h('p', { class: 'fine' }, 'Two to four dukes on one device. With more than one person, hands are hidden behind a hand-over screen. ',
        h('a', { href: '../' }, 'Play the original board game'), ' or ', h('a', { href: '../flip/' }, 'try Flip'), '.'))));
}
function localName() { try { return localStorage.getItem('duelingdukes.name') || ''; } catch { return ''; } }
function crestSvg() {
  return `<svg viewBox="0 0 120 120" aria-hidden="true"><path d="M60 6 108 22v38c0 30-21 46-48 54C33 106 12 90 12 60V22z" fill="#7a1f1f" stroke="#e2b33c" stroke-width="4"/>
<path d="M60 6v108C33 106 12 90 12 60V22z" fill="#1f3f7a"/><path d="M60 6 108 22v38c0 30-21 46-48 54C33 106 12 90 12 60V22z" fill="none" stroke="#e2b33c" stroke-width="4"/>
<g transform="translate(60 62) rotate(-12)"><rect x="-17" y="-24" width="30" height="42" rx="4" fill="#f4e9cd" stroke="#7a5a12" stroke-width="2.5"/></g>
<g transform="translate(60 62) rotate(10)"><rect x="-13" y="-24" width="30" height="42" rx="4" fill="#fbf4df" stroke="#7a5a12" stroke-width="2.5"/>
<path d="M-7 4-5-12l6 6 4-9 4 9 6-6 2 16z" fill="#e2b33c" stroke="#7a5a12" stroke-width="1.6" stroke-linejoin="round"/></g></svg>`;
}
function showRules() { modal('How to play Court & Coffers', h('div', { class: 'rules', html: rulesHtml() }), { wide: true }); }

function startGame(seats) {
  state = newGame({ players: seats.map((s, i) => ({ name: s.name, bot: s.bot, style: s.style, color: COLORS[i] })) });
  ui = freshUi();
  const hs = humans();
  ui.viewer = hs.length ? hs[0] : 0;
  if (hs.length > 1) ui.cover = state.turn;
  afterChange();
}
function resume(saved) {
  state = saved.state;
  ui = freshUi();
  ui.viewer = saved.viewer || 0;
  if (humans().length > 1 && !current(state).bot) ui.cover = state.turn;
  afterChange();
}

// ------------------------------------------------------------------ playing
function act(action) {
  try {
    apply(state, action);
  } catch (e) {
    toast(e.message, 'bad');
    return false;
  }
  return true;
}

function humanAct(action) {
  const before = state.turn;
  if (!act(action)) return;
  if (action.type === 'endTurn' || state.turn !== before) { ui.choices = null; ui.aim = null; ui.trashSel = new Set(); ui.freeCycle = false; }
  afterChange();
}

function afterChange() {
  saveGame();
  const pl = current(state);
  if (!state.ended && !pl.bot) {
    // whose hand to show; with several people, hand the device over first
    if (ui.viewer !== state.turn) {
      if (humans().length > 1) ui.cover = state.turn;
      ui.viewer = state.turn;
    }
    // Producing with nothing to choose happens by itself
    if (state.phase === 'producing' && !state.pending && ui.cover === null) {
      const rc = resourceCards(pl);
      if (!rc.some((c) => def(c).produce.some((o) => o[0] === 'any' || o.length > 1))) {
        act({ type: 'produce', choices: {} });
      } else if (!ui.choices) {
        ui.choices = chooseProduction(state, pl, 'balanced');
      }
    }
  }
  render();
  scheduleBot();
}

const DELAYS = { slow: 1100, normal: 550, fast: 160, instant: 0 };
function scheduleBot() {
  stopBots();
  if (!state || state.ended || ui.cover !== null) return;
  const pl = current(state);
  if (!pl.bot) return;
  botTimer = setTimeout(() => {
    botTimer = null;
    if (!state || state.ended) return;
    const a = botAction(state);
    const who = state.turn;
    act(a);
    if (a.type === 'buy') ui.flash = { who, id: state.lastBuys[state.lastBuys.length - 1] };
    afterChange();
  }, DELAYS[prefs.speed] ?? 550);
}
function stopBots() { if (botTimer) { clearTimeout(botTimer); botTimer = null; } }

// ------------------------------------------------------------------ game screen
function render() {
  if (!state) return;
  const viewer = state.players[ui.viewer];
  const me = current(state);
  const myTurn = !me.bot && state.turn === ui.viewer && !state.ended;
  const screen = h('div', { class: 'game' },
    topBar(),
    h('div', { class: 'main' },
      h('div', { class: 'board' },
        supplyEl(myTurn),
        marketEl(myTurn)),
      h('div', { class: 'side' }, rivalsEl(), logEl())),
    playerArea(viewer, myTurn));
  root.replaceChildren(screen);
  if (ui.cover !== null && !state.ended) root.append(coverEl());
  if (state.ended) root.append(endEl());
  if (ui.inspect) root.append(inspector(myTurn));
}

function topBar() {
  const me = current(state);
  const phase = state.ended ? 'The game is over'
    : state.pending ? 'Choosing' : { building: 'Building', producing: 'Producing', buying: 'Buying' }[state.phase];
  return h('div', { class: 'topbar' },
    h('div', { class: 'brand' }, h('span', { class: 'b1' }, 'Court & Coffers')),
    h('div', { class: 'round' }, `Round ${state.round}`, state.finalRound ? h('span', { class: 'final' }, ' · final round') : null),
    h('div', { class: 'turn' }, h('span', { class: 'dot', style: { background: me.color } }), `${me.name}: `, h('b', {}, phase)),
    h('div', { class: 'spacer' }),
    h('select', { class: 'field sel small', title: 'Computer speed', onchange: (e) => { prefs.speed = e.target.value; savePrefs(); scheduleBot(); } },
      Object.keys(DELAYS).map((k) => h('option', { value: k, selected: prefs.speed === k }, 'Speed: ' + k))),
    h('button', { class: 'btn', onclick: showRules }, 'Rules'),
    h('button', { class: 'btn', onclick: () => { if (confirm('Leave this game? It stays saved on this device.')) showHome(); } }, 'Menu'));
}

function supplyEl(myTurn) {
  const viewer = state.players[ui.viewer];
  const pile = (id) => {
    const n = state.supply[id];
    const ok = myTurn && state.phase === 'buying' && n > 0 && affordableNow(id);
    return cardFace(id, { count: n, size: 'sm', cls: (ok ? 'can-buy' : '') + (n === 0 ? ' gone' : '') + (aimCls({ from: 'supply', id })), cost: costFor(state, viewer, id), pl: viewer, onclick: () => openInspect({ from: 'supply', id }) });
  };
  return h('section', { class: 'supply' },
    h('div', { class: 'sec-head' }, h('h3', {}, 'Supply'), h('span', { class: 'muted' }, `Fools left: ${state.supply.fool}`)),
    h('div', { class: 'supply-grid' },
      h('div', { class: 'pile-group people' }, h('div', { class: 'grp-label' }, 'People'), h('div', { class: 'row' }, BASICS.map(pile))),
      h('div', { class: 'pile-group chains' }, h('div', { class: 'grp-label' }, 'Victory: each step sacrifices the card above it'),
        h('div', { class: 'row' },
          [['soldiers', 'knights'], ['towns', 'cities'], ['churches', 'cathedrals']].map(([a, b]) => h('div', { class: 'chain' }, pile(a), h('div', { class: 'arrow' }, '▶'), pile(b)))))));
}

function marketEl(myTurn) {
  const viewer = state.players[ui.viewer];
  const cycling = myTurn && ((state.pending && state.pending.kind === 'cycle') || ui.freeCycle);
  return h('section', { class: 'market' + (cycling ? ' cycling' : '') },
    h('div', { class: 'sec-head' }, h('h3', {}, 'Market'), h('span', { class: 'muted' }, `${state.marketDeck.length} cards in the market deck`)),
    h('div', { class: 'market-grid' }, state.market.map((id, slot) => {
      if (!id) return h('div', { class: 'card empty sm' }, 'Empty');
      const ok = myTurn && state.phase === 'buying' && affordableNow(id);
      return cardFace(id, {
        size: 'sm', cost: costFor(state, viewer, id), pl: viewer,
        cls: (ok ? 'can-buy' : '') + (cycling ? ' pick' : '') + aimCls({ from: 'market', slot }),
        onclick: () => (!cycling ? openInspect({ from: 'market', slot })
          : ui.freeCycle ? (ui.freeCycle = false, humanAct({ type: 'cycle', slot })) : humanAct({ type: 'resolve', slot })),
      });
    })));
}

function affordableNow(id) {
  const pl = state.players[ui.viewer];
  const cost = costFor(state, pl, id);
  return canPay(pl.pool, cost) && chooseSacrifice(pl, cost.sac) !== null && pl.buys > 0;
}
function aimCls(target) {
  if (!ui.aim) return '';
  return ui.aim.from === target.from && (target.from === 'market' ? ui.aim.slot === target.slot : ui.aim.id === target.id) ? ' aimed' : '';
}

function rivalsEl() {
  return h('section', { class: 'rivals' }, state.players.map((p, i) => {
    const cards = ownedCards(p).filter((c) => def(c).kind !== 'charter').length;
    const flash = ui.flash && ui.flash.who === i ? ui.flash.id : null;
    return h('div', { class: 'rival' + (i === state.turn ? ' active' : '') },
      h('div', { class: 'r-head' }, h('span', { class: 'dot', style: { background: p.color } }), h('b', {}, p.name),
        p.bot ? h('span', { class: 'muted small' }, ` (${STYLE_NAMES[p.style] || 'computer'})`) : null,
        h('span', { class: 'spacer' }), h('span', { class: 'fp-chip', title: 'Favor Points' }, String(score(p)), ' FP')),
      h('div', { class: 'r-line muted small' }, `${cards} cards · hand ${p.hand.length} · draw ${p.deck.length} · discard ${p.discard.length}`),
      p.charters.length ? h('div', { class: 'r-charters' }, p.charters.map((c) => h('span', { class: 'mini-chip charter', onclick: () => openInspect({ from: 'view', id: c.id }) }, def(c).name))) : null,
      h('div', { class: 'r-owned' }, VICTORY.map((v) => {
        const n = ownedCards(p).filter((c) => c.id === v).length;
        return n ? h('span', { class: 'mini-chip v', title: pluralName(v) }, icon(v), '×' + n) : null;
      })),
      flash ? h('div', { class: 'r-flash' }, 'bought ', h('b', {}, CARD[flash].name)) : null);
  }));
}

function logEl() {
  const items = state.log.slice(-60).reverse();
  return h('section', { class: 'log' }, h('div', { class: 'sec-head' }, h('h3', {}, 'Chronicle')),
    h('div', { class: 'log-list' }, items.map((l) => h('div', { class: 'log-item' + (l.who === null ? ' sys' : '') },
      l.who !== null ? h('span', { class: 'dot', style: { background: state.players[l.who].color } }) : null,
      l.who !== null ? h('b', {}, state.players[l.who].name + ' ') : null, rich(l.text)))));
}

// ------------------------------------------------------------------ your area
function previewPool(pl) {
  const pool = { ...pl.pool };
  if (state.phase === 'producing' && ui.choices) {
    for (const c of resourceCards(pl)) for (const r of ui.choices[c.u] || []) pool[r] += 1;
    for (const ch of pl.charters) { const inc = (def(ch).pass || {}).income; if (inc) for (const [r, n] of Object.entries(inc)) pool[r] += n; }
  }
  return pool;
}

function playerArea(pl, myTurn) {
  const pool = previewPool(pl);
  const buysPreview = pl.buys + (state.phase === 'producing' ? resourceCards(pl).reduce((s, c) => s + (def(c).buys || 0), 0) : 0);
  const stat = (label, val, cls = '') => h('div', { class: 'stat ' + cls }, h('span', { class: 'v' }, String(val)), h('span', { class: 'l' }, label));
  return h('section', { class: 'you' + (myTurn ? ' my-turn' : '') },
    h('div', { class: 'you-head' },
      h('span', { class: 'dot', style: { background: pl.color } }), h('h3', {}, pl.name),
      h('span', { class: 'fp-chip' }, `${score(pl)} FP`),
      h('div', { class: 'stats' },
        stat('Plays', myTurn ? pl.plays : '–', state.phase === 'building' && myTurn ? 'hot' : ''),
        stat('Buys', myTurn ? buysPreview : '–', state.phase === 'buying' && myTurn ? 'hot' : ''),
        h('div', { class: 'pool', title: state.phase === 'producing' ? 'What your choices will make' : 'Resources to spend' },
          RES.map((r) => h('span', { class: 'amt' + (pool[r] ? '' : ' zero') }, icon(r), String(pool[r]))))),
      h('div', { class: 'spacer' }),
      h('div', { class: 'piles' },
        h('button', { class: 'btn small', onclick: () => showPile(pl, 'deck') }, `Draw pile ${pl.deck.length}`),
        h('button', { class: 'btn small', onclick: () => showPile(pl, 'discard') }, `Discard ${pl.discard.length}`),
        h('button', { class: 'btn small', onclick: () => showPile(pl, 'all') }, 'Whole deck'))),
    myTurn ? actionBar(pl) : h('div', { class: 'action-bar waiting' }, state.ended ? '' : `Waiting for ${current(state).name}…`),
    h('div', { class: 'you-body' },
      h('div', { class: 'zone hand' }, h('div', { class: 'zone-label' }, `Your hand (${pl.hand.length})`),
        h('div', { class: 'row hand-row' }, pl.hand.length ? pl.hand.map((c) => handCard(pl, c, myTurn)) : h('div', { class: 'card empty md' }, 'No cards'))),
      pl.charters.length || pl.play.length ? h('div', { class: 'side-zones' },
        pl.play.length ? h('div', { class: 'zone played' }, h('div', { class: 'zone-label' }, 'Played this turn'),
          h('div', { class: 'row' }, pl.play.map((c) => cardFace(c.id, { size: 'xs', onclick: () => openInspect({ from: 'view', id: c.id }) })))) : null,
        pl.charters.length ? h('div', { class: 'zone charters' }, h('div', { class: 'zone-label' }, 'Your Charters'),
          h('div', { class: 'row' }, pl.charters.map((c) => cardFace(c.id, { size: 'xs', onclick: () => openInspect({ from: 'view', id: c.id }) })))) : null) : null));
}

function handCard(pl, c, myTurn) {
  const d = def(c);
  const p = state.pending;
  let cls = ''; let onclick = () => openInspect({ from: 'hand', u: c.u, id: c.id }); let choice = null;
  if (myTurn && !p && state.phase === 'building' && d.kind === 'card' && pl.plays > 0) {
    cls = 'can-play';
    onclick = () => humanAct({ type: 'play', u: c.u });
  }
  if (myTurn && p && p.kind === 'upgrade' && upgradable(state, pl, p.which).some((x) => x.u === c.u)) {
    cls = 'pick';
    onclick = () => humanAct({ type: 'resolve', u: c.u });
  }
  if (myTurn && p && p.kind === 'trash') {
    cls = 'pick' + (ui.trashSel.has(c.u) ? ' chosen' : '');
    onclick = () => {
      if (ui.trashSel.has(c.u)) ui.trashSel.delete(c.u);
      else if (ui.trashSel.size < p.max) ui.trashSel.add(c.u);
      render();
    };
  }
  if (myTurn && !p && state.phase === 'producing' && d.group === 'starter' && ui.choices) {
    return cardFace(c.id, { size: 'md', cls: 'producing', pick: ui.choices[c.u][0], onPick: (r) => { ui.choices[c.u][0] = r; ui.aim = null; render(); } });
  }
  if (myTurn && !p && state.phase === 'producing' && d.kind === 'resource' && ui.choices && d.produce.length) {
    cls = 'producing';
    choice = h('div', { class: 'choice' }, d.produce.map((opts, k) => {
      const list = opts[0] === 'any' ? RES : opts;
      const pick = ui.choices[c.u][k];
      if (list.length === 1) return h('div', { class: 'opt-row' }, h('span', { class: 'opt on fixed' }, icon(list[0])));
      return h('div', { class: 'opt-row' + (list.length > 2 ? ' six' : '') }, list.map((r) => h('button', {
        class: 'opt' + (pick === r ? ' on' : ''), title: RES_NAME[r],
        onclick: (e) => { e.stopPropagation(); ui.choices[c.u][k] = r; ui.aim = null; render(); },
      }, icon(r))));
    }));
    onclick = () => openInspect({ from: 'hand', u: c.u, id: c.id });
  }
  return cardFace(c.id, { size: 'md', cls, onclick, choice });
}

function actionBar(pl) {
  const p = state.pending;
  const bar = h('div', { class: 'action-bar' });
  // the prompts are fixed strings: simple markup plus {icon} names
  const tell = (txt) => bar.append(h('div', { class: 'tell', html: txt.replace(/\{(\w+)\}/g, (m, n) => icon(n).outerHTML) }));
  if (p) {
    if (p.kind === 'gainBasic') {
      tell('Gain one of these people for free:');
      bar.append(h('div', { class: 'btns' }, BASICS.filter((b) => state.supply[b] > 0).map((b) => h('button', { class: 'btn primary', onclick: () => humanAct({ type: 'resolve', id: b }) }, icon(b), CARD[b].name))));
    } else if (p.kind === 'upgrade') {
      tell('Click a highlighted card in your hand to sacrifice it and gain the card it leads to, or skip.');
      bar.append(h('div', { class: 'btns' }, h('button', { class: 'btn', onclick: () => humanAct({ type: 'resolve', u: null }) }, 'Skip')));
    } else if (p.kind === 'trash') {
      tell(`Choose up to ${p.max} card${p.max > 1 ? 's' : ''} in your hand to sacrifice (they leave your deck).`);
      bar.append(h('div', { class: 'btns' }, h('button', { class: 'btn primary', onclick: () => { const us = [...ui.trashSel]; ui.trashSel = new Set(); humanAct({ type: 'resolve', us }); } },
        ui.trashSel.size ? `Sacrifice ${ui.trashSel.size}` : 'Sacrifice none')));
    } else if (p.kind === 'cycle') {
      tell(`Click a market card to replace it with the next card of the deck (${p.left} left), or finish.`);
      bar.append(h('div', { class: 'btns' }, h('button', { class: 'btn', onclick: () => humanAct({ type: 'resolve', slot: null }) }, 'Done')));
    }
    return bar;
  }
  if (state.phase === 'building') {
    const n = legalPlays(state).length;
    tell(n ? `<b>Building.</b> Click a green-glowing card in your hand to play it. ${pl.plays} Play${pl.plays === 1 ? '' : 's'} left.` : '<b>Building.</b> Nothing more to play.');
    const btns = h('div', { class: 'btns' });
    if (pl.freeCycles > 0) btns.append(ui.freeCycle
      ? h('button', { class: 'btn', onclick: () => { ui.freeCycle = false; render(); } }, 'Cancel replacing')
      : h('button', { class: 'btn', onclick: () => { ui.freeCycle = true; toast('Click the market card to replace.'); render(); } }, 'Replace a market card (free)'));
    btns.append(h('button', { class: 'btn primary', onclick: () => humanAct({ type: 'endBuilding' }) }, 'Done building →'));
    bar.append(btns);
  } else if (state.phase === 'producing') {
    tell('<b>Producing.</b> Choose what each Resource makes. Tip: click a card in the market or supply and choose <i>Aim for this</i> to set your choices for it.');
    bar.append(h('div', { class: 'btns' },
      h('button', { class: 'btn', onclick: () => { ui.choices = chooseProduction(state, pl, 'balanced'); ui.aim = null; render(); } }, 'Suggest'),
      h('button', { class: 'btn primary', onclick: () => {
        const choices = ui.choices || {};
        for (const c of resourceCards(pl)) if (!validChoice(c, choices[c.u])) { toast('Choose for every Resource first.', 'bad'); return; }
        ui.aim = null;
        humanAct({ type: 'produce', choices });
      } }, 'Produce →')));
  } else if (state.phase === 'buying') {
    const any = buyableCount();
    tell(pl.buys < 1 ? '<b>Buying.</b> No Buys left.' : any ? `<b>Buying.</b> ${pl.buys} Buy${pl.buys > 1 ? 's' : ''} left. Cards you can afford glow gold: click one to buy it.` : '<b>Buying.</b> Nothing you can afford.');
    bar.append(h('div', { class: 'btns' }, h('button', { class: 'btn primary', onclick: () => humanAct({ type: 'endTurn' }) }, 'End turn')));
  }
  return bar;
}

function buyableCount() {
  let n = 0;
  for (const id of Object.keys(state.supply)) if (id !== 'fool' && state.supply[id] > 0 && affordableNow(id)) n++;
  for (const id of state.market) if (id && affordableNow(id)) n++;
  return n;
}

// ------------------------------------------------------------------ inspector
function openInspect(target) { ui.inspect = target; render(); }
function inspector(myTurn) {
  const t = ui.inspect;
  const pl = state.players[ui.viewer];
  const id = t.from === 'market' ? state.market[t.slot] : t.id;
  if (!id) { ui.inspect = null; return h('span'); }
  const d = CARD[id];
  const close = () => { ui.inspect = null; render(); };
  const body = h('div', { class: 'insp-body' });
  const cost = costFor(state, pl, id);
  const buyable = t.from === 'supply' || t.from === 'market';
  if (buyable) {
    const sac = chooseSacrifice(pl, cost.sac);
    if (cost.sac.length) {
      if (sac) {
        const where = sac.map((u) => {
          for (const z of ['play', 'discard', 'hand', 'deck']) if (pl[z].some((c) => c.u === u)) return { play: 'played this turn', discard: 'discard pile', hand: 'hand', deck: 'draw pile' }[z];
          return '';
        });
        body.append(h('p', {}, `Sacrifices your ${cost.sac.map((s, i) => `${CARD[s].name} (${where[i]})`).join(', ')}.`));
      } else body.append(h('p', { class: 'warn' }, `You need ${cost.sac.map((s) => CARD[s].name).join(' and ')} to sacrifice. (You can buy one first, then this, if you have the Buys.)`));
    }
    if (t.from === 'supply') body.append(h('p', { class: 'muted' }, `${state.supply[id]} left in the supply.`));
    const btns = h('div', { class: 'btns' });
    if (myTurn && !state.pending && state.phase === 'buying') {
      const ok = affordableNow(id) && (t.from === 'market' || state.supply[id] > 0);
      btns.append(h('button', { class: 'btn primary', disabled: !ok, onclick: () => {
        ui.inspect = null;
        humanAct(t.from === 'supply' ? { type: 'buy', from: 'supply', id } : { type: 'buy', from: 'market', slot: t.slot });
      } }, ok ? `Buy ${d.name}` : 'You cannot afford this'));
    }
    if (myTurn && !state.pending && state.phase === 'producing') {
      btns.append(h('button', { class: 'btn primary', onclick: () => {
        const ch = aimFor(state, pl, cost, ui.choices);
        if (!ch) { toast('Your Resources cannot make that this turn.', 'bad'); return; }
        ui.choices = ch; ui.aim = t; ui.inspect = null; render();
      } }, 'Aim for this'));
    }
    if (myTurn && state.pending && state.pending.kind === 'cycle' && t.from === 'market') {
      btns.append(h('button', { class: 'btn', onclick: () => { ui.inspect = null; humanAct({ type: 'resolve', slot: t.slot }); } }, 'Replace this card'));
    }
    body.append(btns);
  }
  if (t.from === 'hand' && myTurn && !state.pending && state.phase === 'building' && d.kind === 'card' && pl.plays > 0) {
    body.append(h('div', { class: 'btns' }, h('button', { class: 'btn primary', onclick: () => { ui.inspect = null; humanAct({ type: 'play', u: t.u }); } }, 'Play it')));
  }
  if (d.flavor) body.append(h('p', { class: 'flavor' }, d.flavor));
  return h('div', { class: 'insp-wrap', onclick: (e) => { if (e.target.classList.contains('insp-wrap')) close(); } },
    h('div', { class: 'inspector' },
      h('button', { class: 'x', onclick: close, 'aria-label': 'Close' }, '×'),
      cardFace(id, { size: 'lg', cost, pl, count: t.from === 'supply' ? state.supply[id] : null }),
      body));
}

function showPile(pl, which) {
  let cards;
  let title;
  if (which === 'deck') { cards = [...pl.deck].sort((a, b) => def(a).name.localeCompare(def(b).name)); title = 'Your draw pile (in no particular order)'; }
  else if (which === 'discard') { cards = [...pl.discard].reverse(); title = 'Your discard pile'; }
  else { cards = ownedCards(pl).sort((a, b) => def(a).name.localeCompare(def(b).name)); title = 'Everything you own'; }
  const counts = new Map();
  for (const c of cards) counts.set(c.id, (counts.get(c.id) || 0) + 1);
  modal(title, h('div', { class: 'pile-view' }, cards.length ? [...counts].map(([id, n]) => cardFace(id, { size: 'sm', count: n > 1 ? n : null })) : h('p', {}, 'Empty.')), { wide: true });
}

// ------------------------------------------------------------------ cover and end
function coverEl() {
  const p = state.players[ui.cover];
  return h('div', { class: 'cover' }, h('div', { class: 'cover-card' },
    h('h2', {}, `Pass the device to ${p.name}`),
    h('p', {}, 'The other dukes should look away.'),
    h('button', { class: 'btn primary big', onclick: () => { ui.cover = null; afterChange(); } }, `I am ${p.name}: show my hand`)));
}

function endEl() {
  const order = state.players.map((p, i) => i).sort((a, b) => state.scores[b] - state.scores[a]);
  const why = endReached(state);
  return h('div', { class: 'cover end' }, h('div', { class: 'cover-card wide' },
    h('h2', {}, state.winners.length > 1 ? 'A shared victory' : `${state.players[state.winners[0]].name} is named King’s Chancellor`),
    h('p', { class: 'muted' }, `${why || 'The game ended'} after ${state.round} rounds.`),
    h('div', { class: 'scores' }, order.map((i) => {
      const p = state.players[i];
      return h('div', { class: 'score-col' + (state.winners.includes(i) ? ' win' : '') },
        h('div', { class: 'sc-head' }, h('span', { class: 'dot', style: { background: p.color } }), h('b', {}, p.name), h('span', { class: 'fp-chip big' }, state.scores[i] + ' FP')),
        h('table', {}, scoreBreakdown(p).map((r) => h('tr', {}, h('td', {}, `${r.n} × ${CARD[r.id].name}`), h('td', { class: 'num' }, String(r.fp))))));
    })),
    h('div', { class: 'btns' },
      h('button', { class: 'btn primary big', onclick: () => startGame(prefs.seats || state.players.map((p) => ({ name: p.name, bot: p.bot, style: p.style }))) }, 'Play again'),
      h('button', { class: 'btn big', onclick: () => { state.ended = true; saveGame(); showHome(); } }, 'Back to the title'),
      h('button', { class: 'btn big quiet', onclick: (e) => { e.target.closest('.cover').remove(); } }, 'Look at the table'))));
}

// ------------------------------------------------------------------ start
installSprite();
document.title = 'Court & Coffers · Dueling Dukes';
showHome();
