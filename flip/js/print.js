// Printable pieces for Dueling Dukes: Flip: the card back and the score cards.
// Card faces are em-sized (9.6em x 14.4em), so a print card is any card with a
// font-size that makes it 58 x 87 mm (see css/print.css).

import { svgUse, installSprite } from '../../js/ui/icons.js';
import { h } from './faces.js';

// The back looks the same either way up, so the deck never shows which side a
// card will be played on: the cut, the two facing Ds and the title all turn with it.
// a diamond lattice drawn as plain lines (a pattern fill would print as a large image)
const LATTICE = Array.from({ length: 31 }, (_, i) => { const k = (i - 15) * 8; return `<path d="M${k} 0l144 144M${96 - k} 0l-144 144"/>`; }).join('');
export const BACK_SVG = `<svg viewBox="0 0 96 144" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
<defs>
  <radialGradient id="bk-bg" cx="50%" cy="50%" r="75%"><stop offset="0" stop-color="#4a1520"/><stop offset=".55" stop-color="#2a0c14"/><stop offset="1" stop-color="#14060a"/></radialGradient>
  <radialGradient id="bk-med" cx="50%" cy="50%" r="60%"><stop offset="0" stop-color="#25407a"/><stop offset="1" stop-color="#0f1c3d"/></radialGradient>
  <g id="bk-title"><text x="48" y="15.5" text-anchor="middle" font-family="Cinzel, Georgia, serif" font-weight="700" font-size="8.2" letter-spacing=".6" fill="#f3d68a">DUELING DUKES</text>
    <text x="48" y="23" text-anchor="middle" font-family="'Cinzel Decorative', Cinzel, Georgia, serif" font-weight="700" font-size="5.6" letter-spacing="1.2" fill="#dcae4c">FLIP</text>
    <path d="M30 26.2h36" stroke="#dcae4c" stroke-width=".5"/><path d="M48 24.7l1.5 1.5-1.5 1.5-1.5-1.5z" fill="#dcae4c"/></g>
  <g id="bk-d"><text x="40.5" y="77.5" text-anchor="middle" font-family="'Cinzel Decorative', Cinzel, Georgia, serif" font-weight="700" font-size="22" fill="#f3d68a" stroke="#6b4a08" stroke-width=".4">D</text></g>
  <clipPath id="bk-medclip"><circle cx="48" cy="72" r="23"/></clipPath>
</defs>
<rect width="96" height="144" fill="url(#bk-bg)"/>
<g stroke="#d9b25a" stroke-opacity=".16" stroke-width=".5">${LATTICE}</g>
<rect x="3.2" y="3.2" width="89.6" height="137.6" rx="5.5" fill="none" stroke="#d9b25a" stroke-width="1.3"/>
<rect x="5.6" y="5.6" width="84.8" height="132.8" rx="4" fill="none" stroke="#d9b25a" stroke-opacity=".5" stroke-width=".5"/>
<line x1="96" y1="24" x2="0" y2="120" stroke="#f3d68a" stroke-width="1.1" stroke-opacity=".85"/>
<use href="#bk-title"/><use href="#bk-title" transform="rotate(180 48 72)"/>
<circle cx="48" cy="72" r="27" fill="#14060a" stroke="#dcae4c" stroke-width="1.4"/>
<circle cx="48" cy="72" r="23" fill="url(#bk-med)" stroke="#f3d68a" stroke-width=".7"/>
<g clip-path="url(#bk-medclip)"><line x1="96" y1="24" x2="0" y2="120" stroke="#f3d68a" stroke-width="1.1"/></g>
<use href="#bk-d"/><use href="#bk-d" transform="rotate(180 48 72)"/>
<g fill="#dcae4c">${[0, 90, 180, 270].map((a) => `<path transform="rotate(${a + 45} 48 72)" d="M48 41.5l2 3.2-2 1.6-2-1.6z"/>`).join('')}</g>
</svg>`;

export function cardBack(cls = '') {
  return h('div', { class: 'card fback ' + cls, html: BACK_SVG });
}

// Score cards: 0/1, 2/3, 4/5, 6/7, 8/9. Each digit has its own colour so a score reads at a glance.
const DIGIT_COLOR = ['#7a1f1f', '#1f3f7a', '#2e6b3a', '#7a4f12', '#5b2f86', '#1f6b6b', '#8a2f5a', '#3d4a5c', '#8a6410', '#4a2a14'];
export const NUMBER_PAIRS = [[0, 1], [2, 3], [4, 5], [6, 7], [8, 9]];
export function numberFace(top, bottom, { cls = '', up = 0 } = {}) {
  installSprite();
  const half = (d, s) => h('div', { class: `fh fh-${s ? 'b' : 'a'} num-half`, style: `--dc:${DIGIT_COLOR[d]}` },
    h('div', { class: 'fh-in' },
      h('div', { class: 'num-digit' }, String(d)),
      h('div', { class: 'num-seal', html: svgUse('fp') }),
      h('div', { class: 'num-small' }, String(d))));
  return h('div', { class: `card fcard num-card ${cls}` + (up ? ' flipped' : '') },
    h('div', { class: 'sp-face' }, half(top, 0), half(bottom, 1),
      h('div', { class: 'sp-line', html: '<svg viewBox="0 0 96 144" preserveAspectRatio="none" aria-hidden="true"><line x1="96" y1="24" x2="0" y2="120" /></svg>' }),
      h('div', { class: 'f-banner num-banner' }, 'Favor')));
}
