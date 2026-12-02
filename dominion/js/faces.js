// Card faces and small DOM helpers, shared by the game and the card gallery.

import { installSprite, svgUse } from '../../js/ui/icons.js';
import { CARD, RES_NAME, cardText, costParts } from './cards.js';
import { sacrificeFrom } from './engine.js';

export const ART = '../art/cards/';

export function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const k in attrs || {}) {
    const v = attrs[k];
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  const add = (kid) => {
    if (kid === null || kid === undefined || kid === false) return;
    if (Array.isArray(kid)) kid.forEach(add);
    else el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  };
  kids.forEach(add);
  return el;
}
const ANY_SVG = `<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="20" fill="#f3e6c4" stroke="#2a1a0c" stroke-width="2.4"/>${
  ['#e9b93a', '#e08a3c', '#9aa0a6', '#5b6470', '#8a5a2b', '#9b59b6'].map((c, i) => {
    const a0 = (i / 6) * Math.PI * 2 - Math.PI / 2; const a1 = ((i + 1) / 6) * Math.PI * 2 - Math.PI / 2;
    return `<path d="M24 24L${24 + 15 * Math.cos(a0)} ${24 + 15 * Math.sin(a0)}A15 15 0 0 1 ${24 + 15 * Math.cos(a1)} ${24 + 15 * Math.sin(a1)}z" fill="${c}" stroke="#2a1a0c" stroke-width="1"/>`;
  }).join('')}<text x="24" y="30" text-anchor="middle" font-size="17" font-weight="700" fill="#fff" stroke="#2a1a0c" stroke-width="1">?</text></svg>`;
const ICON_ALIAS = { noble: 'tok-noble', acolyte: 'tok-acolyte', worker: 'tok-worker', scholar: 'tok-scholar', towns: 'city', cities: 'city', churches: 'church', cathedrals: 'cathedral', fp: 'fp' };
export function icon(name, cls = '') {
  installSprite();
  const title = RES_NAME[name] || (CARD[name] && CARD[name].name) || name;
  if (name === 'any') return h('span', { class: 'ico ' + cls, title, html: ANY_SVG });
  return h('span', { class: 'ico ' + cls, title, html: svgUse(ICON_ALIAS[name] || name) });
}
export function rich(text) {
  const frag = document.createDocumentFragment();
  String(text).split(/\{(\w+)\}/).forEach((part, i) => { if (i % 2) frag.append(icon(part)); else if (part) frag.append(part); });
  return frag;
}
export const kindLabel = (d) => (d.kind === 'card' ? (d.group === 'victory' ? 'Victory Card' : d.group === 'basic' ? 'Person · Card' : 'Commission · Card')
  : d.kind === 'resource' ? (d.group === 'victory' ? 'Victory Resource' : d.group === 'basic' ? 'Person · Resource' : d.group === 'starter' ? 'Resource' : 'Commission · Resource')
    : d.kind === 'charter' ? 'Charter' : 'Fool');

// ------------------------------------------------------------------ card faces
export function costEl(cost, pl = null) {
  const parts = costParts(cost);
  const row = h('div', { class: 'c-cost' });
  if (!parts.length && !(cost.sac || []).length) row.append(h('span', { class: 'free' }, 'Free'));
  for (const [r, n] of parts) row.append(h('span', { class: 'amt' }, n > 1 ? String(n) : '', icon(r)));
  for (const s of cost.sac || []) {
    const has = pl ? sacrificeFrom(pl).some((c) => c.id === s) : true;
    row.append(h('span', { class: 'sac' + (has ? '' : ' missing'), title: 'Sacrifice ' + CARD[s].name }, '+', icon(s), h('span', { class: 'sac-name' }, CARD[s].name)));
  }
  return row;
}

// The starting Resources: cut corner to corner, one big icon on each half, the
// lower one upside down as on a playing card. No words. With `onPick`, each half
// is a button; `pick` marks the chosen half.
export function splitFace(id, { size = '', cls = '', onclick = null, pick = null, onPick = null, count = null } = {}) {
  const d = CARD[id];
  const [a, b] = d.produce[0];
  const half = (r, which) => {
    const el = h('div', {
      class: `sp-half sp-${which} res-${r}` + (pick ? (pick === r ? ' on' : ' off') : ''),
      title: RES_NAME[r],
      role: onPick ? 'button' : null,
      tabindex: onPick ? 0 : null,
      'aria-pressed': onPick ? String(pick === r) : null,
      onclick: onPick ? (e) => { e.stopPropagation(); onPick(r); } : null,
    }, h('span', { class: 'sp-icon' }, icon(r)));
    if (onPick) el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); onPick(r); } });
    return el;
  };
  const el = h('div', {
    class: `card split ${size} ${cls}` + (pick ? ' picked' : ''), title: `${RES_NAME[a]} or ${RES_NAME[b]}`,
    onclick, role: onclick ? 'button' : null, tabindex: onclick ? 0 : null, 'aria-label': `Resource: ${RES_NAME[a]} or ${RES_NAME[b]}`,
  },
  half(a, 'a'), half(b, 'b'),
  h('div', { class: 'sp-line', html: '<svg viewBox="0 0 100 140" preserveAspectRatio="none" aria-hidden="true"><line x1="100" y1="0" x2="0" y2="140" /></svg>' }));
  if (count !== null) el.append(h('div', { class: 'c-count' + (count === 0 ? ' empty' : '') }, String(count)));
  return el;
}

export function cardFace(id, { count = null, size = '', cls = '', onclick = null, cost = null, pl = null, badge = null, choice = null, pick = null, onPick = null } = {}) {
  const d = CARD[id];
  if (d.group === 'starter') return splitFace(id, { size, cls, onclick, pick, onPick, count });
  const el = h('div', { class: `card k-${d.kind} g-${d.group} ${size} ${cls}`, onclick, tabindex: onclick ? 0 : null, role: onclick ? 'button' : null, title: d.name },
    h('div', { class: 'c-top' }, h('span', { class: 'c-name' + (d.name.length > 15 ? ' long' : '') }, d.name)),
    h('div', { class: 'c-art' }, h('img', { src: ART + d.art + '.webp', alt: '', loading: 'lazy', draggable: 'false' })),
    d.group !== 'starter' && d.group !== 'fool' ? costEl(cost || d.cost, pl) : null,
    h('div', { class: 'c-text' }, cardText(d).map((t) => h('div', {}, rich(t)))),
    h('div', { class: 'c-kind' }, kindLabel(d)));
  if (d.fp) el.append(h('div', { class: 'c-fp', title: d.fp + ' Favor Points' }, String(d.fp)));
  else if (d.fpPer) el.append(h('div', { class: 'c-fp per', title: 'Favor Points per card' }, '★'));
  if (count !== null) el.append(h('div', { class: 'c-count' + (count === 0 ? ' empty' : '') }, String(count)));
  if (badge) el.append(h('div', { class: 'c-badge' }, badge));
  if (choice) el.append(choice);
  if (onclick) el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onclick(e); } });
  return el;
}

