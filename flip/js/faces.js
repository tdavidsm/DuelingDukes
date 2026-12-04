// Card faces for Dueling Dukes: Flip. Every card is cut at 45 degrees; each half
// has its own name, effect and big icon, the lower half upside down. The cost
// runs in a banner along the cut.

import { installSprite, svgUse } from '../../js/ui/icons.js';
import { CARD, RES_NAME, sideText } from './cards.js';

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

// A town: three houses and a little church, for the Town side.
const TOWN_SVG = `<svg viewBox="0 0 48 48" aria-hidden="true"><g stroke="#2a1a0c" stroke-width="1.8" stroke-linejoin="round">
<path d="M3 44V27l7-7 7 7v17z" fill="#e9d3a6"/><path d="M1.5 28 10 19.5 18.5 28" fill="none" stroke-width="2.4"/><path d="M2 28l8-8 8 8" fill="#b5462f"/>
<path d="M31 44V25l7-7 7 7v19z" fill="#e9d3a6"/><path d="M30 26l8-8 8 8" fill="#8e3a26"/>
<path d="M16 44V19l8-9 8 9v25z" fill="#f3e6c4"/><path d="M14.5 20.5 24 9.5l9.5 11" fill="#6b5a45"/>
<path d="M24 2v7M21 4.5h6" stroke-width="2"/><path d="M21 44v-7a3 3 0 0 1 6 0v7z" fill="#5b3a1e"/>
<rect x="6.5" y="31" width="4" height="4" fill="#5b3a1e"/><rect x="36" y="30" width="4" height="4" fill="#5b3a1e"/><circle cx="24" cy="25" r="2.6" fill="#e9b93a"/></g></svg>`;
const ICON_ALIAS = { any: 'anyres' };
export function icon(name, cls = '') {
  installSprite();
  const title = RES_NAME[name] || { card: 'a card', fp: 'Favor', any: 'any resource' }[name] || name;
  if (name === 'town') return h('span', { class: 'ico ' + cls, title: 'Town', html: TOWN_SVG });
  return h('span', { class: 'ico ' + cls, title, html: svgUse(ICON_ALIAS[name] || name) });
}
export function rich(text) {
  const frag = document.createDocumentFragment();
  String(text).split(/\{(\w+)\}/).forEach((part, i) => { if (i % 2) frag.append(icon(part)); else if (part) frag.append(part); });
  return frag;
}

const UNLOCK_ICON = { soldiers_knights: 'soldiers', towns_cities: 'town', church_cathedral: 'church' };
const sideKey = (side) => side.name.toLowerCase().replace(/[^a-z]+/g, '');

// Expansion halves: the original Dueling Dukes art, the name over it and the rule on a parchment chip.
function artHalf(d, side) {
  const fx = side.fx;
  const name = side.short || side.name;
  return h('div', { class: 'fh-in fh-art' },
    h('div', { class: 'fa-art', style: `background-image:url(${ART_BASE}${side.art}.webp)` }),
    h('div', { class: 'fa-shade' }),
    h('div', { class: 'fh-name fa-name' + (name.length > 13 ? ' xlong' : name.length > 9 ? ' long' : '') }, name),
    h('div', { class: 'fa-fx' }, rich(side.text),
      fx.unlock && fx.unlock !== '*' ? h('span', { class: 'fa-unlock' }, ' Unlocks ', icon(UNLOCK_ICON[fx.unlock])) : null,
    ));
}
// where the card art lives, from the page that shows the cards (flip/index.html, flip/print.html)
export const ART_BASE = '../art/cards/';

function halfContent(d, s) {
  const side = d.sides[s];
  if (side.art) return artHalf(d, side);
  const fx = side.fx;
  const [main] = sideText(side);
  const twoLines = fx.discardFor || (fx.pay && Object.keys(fx.pay).length > 1);
  return h('div', { class: 'fh-in' + (fx.unlock || twoLines ? ' has-unlock' : '') },
    h('div', { class: 'fh-name' + (side.name.length > 9 ? ' long' : '') }, side.short || side.name),
    // keep the cost and the reward each on one line; a long one wraps at the arrow
    h('div', { class: 'fh-fx' }, main.split(' → ').map((seg, i) => h('span', { class: 'seg' }, i ? '→ ' : '', rich(seg), ' '))),
    fx.unlock ? h('div', { class: 'fh-unlock', title: `Lets you buy a ${CARD[fx.unlock].name} this turn` }, 'Unlocks ', icon(UNLOCK_ICON[fx.unlock])) : null,
    h('div', { class: 'fh-icon' }, icon(side.icon)));
}

// opts: size, cls, up (0|1: which side is on top), count, onPick(side) to make halves buttons,
// works(side) -> false to show a side as unusable right now
export function flipFace(id, { size = '', cls = '', up = 0, count = null, onPick = null, works = null, onclick = null } = {}) {
  const d = CARD[id];
  const half = (s) => {
    const ok = !works || works(s);
    const el = h('div', {
      class: `fh fh-${s ? 'b' : 'a'} side-${sideKey(d.sides[s])}` + (onPick && !ok ? ' dead' : ''),
      role: onPick ? 'button' : null, tabindex: onPick && ok ? 0 : null,
      title: d.sides[s].name + (onPick && !ok ? ' (you cannot pay for this side now)' : ''),
      onclick: onPick ? (e) => { e.stopPropagation(); if (ok) onPick(s); } : null,
    }, halfContent(d, s));
    if (onPick && ok) el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(s); } });
    return el;
  };
  const cost = Object.entries(d.cost).map(([r, n]) => h('span', { class: 'amt' }, n > 1 ? String(n) : '', icon(r)));
  const el = h('div', { class: `card fcard g-${d.group}${d.set ? ' set-' + d.set : ''} ${size} ${cls}` + (up ? ' flipped' : ''), title: d.name, onclick, role: onclick ? 'button' : null, tabindex: onclick ? 0 : null },
    h('div', { class: 'sp-face' },
      half(0), half(1),
      h('div', { class: 'sp-line', html: '<svg viewBox="0 0 96 144" preserveAspectRatio="none" aria-hidden="true"><line x1="96" y1="24" x2="0" y2="120" /></svg>' }),
      h('div', { class: 'f-banner' }, cost, d.needs ? h('span', { class: 'f-needs', title: `Needs a ${d.needsSide} played this turn` }, '+', icon(UNLOCK_SIDE_ICON[d.needs]), d.needsSide) : null)));
  if (count !== null) el.append(h('div', { class: 'c-count' + (count === 0 ? ' empty' : '') }, String(count)));
  return el;
}
const UNLOCK_SIDE_ICON = { noble_merchant: 'tok-noble', worker_artisan: 'tok-worker', acolyte_scholar: 'tok-acolyte' };
