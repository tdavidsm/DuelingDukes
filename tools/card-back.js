// The Dueling Dukes card back, for printed cards (tools/print-cards.html).
// One SVG the size of a card face (17em x 23.8em, here 170 x 238 units): navy
// field, gold lattice and borders, the title top and bottom, and in the middle
// the crowned shield with two Ds worked in. It reads the same either way up
// apart from the crest, which stands upright.
//   backSvg('a')  the two Ds back to back across the shield's split (default)
//   backSvg('b')  the two Ds interlaced on the shield
//   backSvg('c')  the old crest, with the two Ds standing either side of it as supporters

export const BACK_STYLES = { a: 'Back to back', b: 'Interlaced', c: 'Supporters' };

const GOLD = '#e2b33c';
const GOLD_LIGHT = '#f6d985';
const GOLD_DARK = '#7a5a12';
const BLUE = '#1f3f7a';
const RED = '#7a1f1f';

// The shield and crown in the home-screen crest's own 120-unit box.
const SHIELD = 'M60 6 108 22v38c0 30-21 46-48 54C33 106 12 90 12 60V22z';
const SHIELD_LEFT = 'M60 6v108C33 106 12 90 12 60V22z';
// A serif D, 64 tall, its stem's outer edge on x = 0 and its bowl to the right.
const D = 'M-4 0H22C41 0 53 14 53 32S41 64 22 64H-4V60.5H0V3.5H-4Z M12 7H20C33 7 40.5 17 40.5 32S33 57 20 57H12Z';
// The same D without serifs, for two stems standing back to back.
const D_PLAIN = 'M0 0H22C41 0 53 14 53 32S41 64 22 64H0Z M12 7H20C33 7 40.5 17 40.5 32S33 57 20 57H12Z';

const dPath = (plain = false) => `<path d="${plain ? D_PLAIN : D}" fill="${GOLD}" fill-rule="evenodd" stroke="${GOLD_DARK}" stroke-width="1.6" stroke-linejoin="round"/>`;

function shield(withSplitLine = true) {
  return `<path d="${SHIELD}" fill="${RED}"/>
<path d="${SHIELD_LEFT}" fill="${BLUE}"/>
${withSplitLine ? `<path d="M60 8v104" stroke="${GOLD}" stroke-width="1.2" stroke-opacity=".7"/>` : ''}
<path d="${SHIELD}" fill="none" stroke="${GOLD}" stroke-width="4" stroke-linejoin="round"/>
<path d="M60 12.5 102 26.5v33.5c0 26.5-18.5 40.5-42 48-23.5-7.5-42-21.5-42-48V26.5z" fill="none" stroke="${GOLD_LIGHT}" stroke-width=".8" stroke-opacity=".55"/>`;
}

// The crown as it sits on the home-screen crest (x 36-84, y 40-83), with jewels.
function crown() {
  return `<path d="M36 74 40 46l11 12 9-18 9 18 11-12 4 28z" fill="${GOLD}" stroke="${GOLD_DARK}" stroke-width="2" stroke-linejoin="round"/>
<rect x="36" y="76" width="48" height="7" rx="2" fill="${GOLD}" stroke="${GOLD_DARK}" stroke-width="2"/>
<circle cx="40" cy="44.5" r="2.6" fill="${GOLD_LIGHT}" stroke="${GOLD_DARK}" stroke-width="1"/>
<circle cx="60" cy="38.5" r="3" fill="${GOLD_LIGHT}" stroke="${GOLD_DARK}" stroke-width="1"/>
<circle cx="80" cy="44.5" r="2.6" fill="${GOLD_LIGHT}" stroke="${GOLD_DARK}" stroke-width="1"/>
<circle cx="48" cy="79.5" r="1.8" fill="${RED}"/><circle cx="60" cy="79.5" r="1.8" fill="${BLUE}"/><circle cx="72" cy="79.5" r="1.8" fill="${RED}"/>`;
}

// The middle of the card, centred on (85, 119).
function emblem(style) {
  if (style === 'c') {
    // The home-screen crest as it is, crossed swords behind it, a D either side facing in.
    const sword = `<g stroke="${GOLD_DARK}" stroke-width="1.2" stroke-linejoin="round">
<path d="M0-62 4-52V30H-4V-52Z" fill="#d9dde3"/><path d="M0-52V30" stroke="#9aa3ad" stroke-width=".8"/>
<rect x="-14" y="30" width="28" height="5" rx="2" fill="${GOLD}"/><rect x="-3" y="35" width="6" height="16" fill="#5b3a1a"/><circle cy="54" r="4" fill="${GOLD}"/></g>`;
    return `<g transform="translate(85 121) scale(1.12)"><g transform="rotate(35)">${sword}</g><g transform="rotate(-35)">${sword}</g></g>
<g transform="translate(85 119) scale(.72) translate(-60 -60)">${shield(false)}
<path d="M36 74 40 46l11 12 9-18 9 18 11-12 4 28z" fill="${GOLD}" stroke="${GOLD_DARK}" stroke-width="2" stroke-linejoin="round"/>
<rect x="36" y="76" width="48" height="7" rx="2" fill="${GOLD}" stroke="${GOLD_DARK}" stroke-width="2"/></g>
<g transform="translate(19 101) scale(.52)">${dPath()}</g>
<g transform="translate(151 101) scale(-.52 .52)">${dPath()}</g>`;
  }
  const ds = style === 'b'
    // Interlaced: the left D ahead at the top, the right one ahead at the bottom.
    ? `<g transform="translate(60 66) scale(.6)">
<g transform="translate(-40 -32)">${dPath()}</g>
<g transform="translate(40 -32) scale(-1 1)">${dPath()}</g>
<clipPath id="bk-top"><rect x="-60" y="-40" width="120" height="40"/></clipPath>
<g clip-path="url(#bk-top)"><g transform="translate(-40 -32)">${dPath()}</g></g></g>`
    // Back to back: the stems meet on the split, one D on each half of the shield.
    : `<g transform="translate(60 46)">
<g transform="translate(2.2 0) scale(.66)">${dPath(true)}</g>
<g transform="translate(-2.2 0) scale(-.66 .66)">${dPath(true)}</g></g>`;
  return `<g transform="translate(85 0) scale(.86) translate(-60 101)">${shield(style !== 'b')}${ds}</g>
<g transform="translate(85 0) scale(.9) translate(-60 20.5)">${crown()}</g>`;
}

// Gold diagonal lattice, drawn as plain lines so it prints crisply.
const LATTICE = Array.from({ length: 41 }, (_, i) => {
  const k = (i - 20) * 12;
  return `<path d="M${k} 0l238 238M${170 - k} 0l-238 238"/>`;
}).join('');

const corner = `<path d="M12.5 20V12.5H20" fill="none" stroke="${GOLD}" stroke-width=".9"/><circle cx="16" cy="16" r="1.3" fill="${GOLD}"/>`;

const title = `<text x="85" y="33" text-anchor="middle" font-family="Cinzel, Georgia, serif" font-weight="700" font-size="12" letter-spacing="1" fill="${GOLD_LIGHT}">DUELING DUKES</text>
<path d="M50 39.5h70" stroke="${GOLD}" stroke-width=".7"/><path d="M85 37l2.5 2.5-2.5 2.5-2.5-2.5z" fill="${GOLD}"/>`;

export function backSvg(style = 'a') {
  const s = BACK_STYLES[style] ? style : 'a';
  return `<svg viewBox="0 0 170 238" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" style="display:block;width:100%;height:100%">
<defs>
  <radialGradient id="bk-bg" cx="50%" cy="50%" r="72%"><stop offset="0" stop-color="#284a8c"/><stop offset=".55" stop-color="#16295a"/><stop offset="1" stop-color="#0a1430"/></radialGradient>
  <radialGradient id="bk-glow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="${GOLD_LIGHT}" stop-opacity=".28"/><stop offset="1" stop-color="${GOLD_LIGHT}" stop-opacity="0"/></radialGradient>
  <clipPath id="bk-in"><rect x="8" y="8" width="154" height="222" rx="4"/></clipPath>
</defs>
<rect width="170" height="238" rx="7.5" fill="url(#bk-bg)"/>
<g clip-path="url(#bk-in)" stroke="${GOLD}" stroke-opacity=".13" stroke-width=".6">${LATTICE}</g>
<rect x="4" y="4" width="162" height="230" rx="5.5" fill="none" stroke="${GOLD}" stroke-width="1.8"/>
<rect x="8" y="8" width="154" height="222" rx="4" fill="none" stroke="${GOLD}" stroke-opacity=".6" stroke-width=".6"/>
${corner}<g transform="translate(170 0) scale(-1 1)">${corner}</g>
<g transform="translate(0 238) scale(1 -1)">${corner}</g><g transform="rotate(180 85 119)">${corner}</g>
${title}<g transform="rotate(180 85 119)">${title}</g>
<ellipse cx="85" cy="119" rx="62" ry="72" fill="url(#bk-glow)"/>
${emblem(s)}
</svg>`;
}
