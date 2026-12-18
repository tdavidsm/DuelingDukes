// The Dueling Dukes card back, for printed cards (tools/print-cards.html).
// One SVG the size of a card face (17em x 23.8em, here 170 x 238 units): a navy
// field with a gold lattice and borders, filled by a tall blue-and-red shield
// with the crown in its top and the two Ds interlaced beneath it.

const GOLD = '#e2b33c';
const GOLD_LIGHT = '#f6d985';
const GOLD_DARK = '#7a5a12';
const BLUE = '#1f3f7a';
const RED = '#7a1f1f';

// The shield, drawn to the card: 130 wide, peaked at the top, pointed at the foot.
const SHIELD = 'M85 20 150 36V128C150 178 120 204 85 218 50 204 20 178 20 128V36Z';
const SHIELD_LEFT = 'M85 20V218C50 204 20 178 20 128V36Z';
const SHIELD_INNER = 'M85 27.5 143 41.5V128C143 173 116 197 85 210.5 54 197 27 173 27 128V41.5Z';
// A serif D, 64 tall, its stem's outer edge on x = 0 and its bowl to the right.
const D = 'M-4 0H22C41 0 53 14 53 32S41 64 22 64H-4V60.5H0V3.5H-4Z M12 7H20C33 7 40.5 17 40.5 32S33 57 20 57H12Z';
const dPath = `<path d="${D}" fill="${GOLD}" fill-rule="evenodd" stroke="${GOLD_DARK}" stroke-width="1.6" stroke-linejoin="round"/>`;

// The crown in a 120-unit box (x 36-84, y 35-83), with jewels.
const CROWN = `<path d="M36 74 40 46l11 12 9-18 9 18 11-12 4 28z" fill="${GOLD}" stroke="${GOLD_DARK}" stroke-width="2" stroke-linejoin="round"/>
<rect x="36" y="76" width="48" height="7" rx="2" fill="${GOLD}" stroke="${GOLD_DARK}" stroke-width="2"/>
<circle cx="40" cy="44.5" r="2.6" fill="${GOLD_LIGHT}" stroke="${GOLD_DARK}" stroke-width="1"/>
<circle cx="60" cy="38.5" r="3" fill="${GOLD_LIGHT}" stroke="${GOLD_DARK}" stroke-width="1"/>
<circle cx="80" cy="44.5" r="2.6" fill="${GOLD_LIGHT}" stroke="${GOLD_DARK}" stroke-width="1"/>
<circle cx="48" cy="79.5" r="1.8" fill="${RED}"/><circle cx="60" cy="79.5" r="1.8" fill="${BLUE}"/><circle cx="72" cy="79.5" r="1.8" fill="${RED}"/>`;

// The two Ds interlaced: the left one in front at the top, the right one at the bottom.
const DS = `<g transform="translate(85 140) scale(.9)">
<g transform="translate(-40 -32)">${dPath}</g>
<g transform="translate(40 -32) scale(-1 1)">${dPath}</g>
<g clip-path="url(#bk-top)"><g transform="translate(-40 -32)">${dPath}</g></g></g>`;

// Gold diagonal lattice, drawn as plain lines so it prints crisply.
const LATTICE = Array.from({ length: 41 }, (_, i) => {
  const k = (i - 20) * 12;
  return `<path d="M${k} 0l238 238M${170 - k} 0l-238 238"/>`;
}).join('');

const corner = `<path d="M12.5 20V12.5H20" fill="none" stroke="${GOLD}" stroke-width=".9"/><circle cx="16" cy="16" r="1.3" fill="${GOLD}"/>`;

export const BACK_SVG = `<svg viewBox="0 0 170 238" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" style="display:block;width:100%;height:100%">
<defs>
  <radialGradient id="bk-bg" cx="50%" cy="50%" r="72%"><stop offset="0" stop-color="#284a8c"/><stop offset=".55" stop-color="#16295a"/><stop offset="1" stop-color="#0a1430"/></radialGradient>
  <radialGradient id="bk-glow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="${GOLD_LIGHT}" stop-opacity=".28"/><stop offset="1" stop-color="${GOLD_LIGHT}" stop-opacity="0"/></radialGradient>
  <clipPath id="bk-in"><rect x="8" y="8" width="154" height="222" rx="4"/></clipPath>
  <clipPath id="bk-top"><rect x="-60" y="-40" width="120" height="40"/></clipPath>
</defs>
<rect width="170" height="238" rx="7.5" fill="url(#bk-bg)"/>
<g clip-path="url(#bk-in)" stroke="${GOLD}" stroke-opacity=".13" stroke-width=".6">${LATTICE}</g>
<rect x="4" y="4" width="162" height="230" rx="5.5" fill="none" stroke="${GOLD}" stroke-width="1.8"/>
<rect x="8" y="8" width="154" height="222" rx="4" fill="none" stroke="${GOLD}" stroke-opacity=".6" stroke-width=".6"/>
${corner}<g transform="translate(170 0) scale(-1 1)">${corner}</g>
<g transform="translate(0 238) scale(1 -1)">${corner}</g><g transform="rotate(180 85 119)">${corner}</g>
<ellipse cx="85" cy="119" rx="78" ry="108" fill="url(#bk-glow)"/>
<path d="${SHIELD}" fill="${RED}"/>
<path d="${SHIELD_LEFT}" fill="${BLUE}"/>
<path d="${SHIELD}" fill="none" stroke="${GOLD}" stroke-width="3.6" stroke-linejoin="round"/>
<path d="${SHIELD_INNER}" fill="none" stroke="${GOLD_LIGHT}" stroke-width=".8" stroke-opacity=".55"/>
<g transform="translate(85 0) scale(1.1) translate(-60 4.5)">${CROWN}</g>
${DS}
</svg>`;
