// Summarise how people (or bots) play, from game records downloaded in the game.
//   node flip/test/analyze.mjs file.json [more.json ...] [--bots]
// Accepts a single game record or a {records: [...]} file.
import { readFileSync } from 'node:fs';

const args = process.argv.slice(2);
const wantBots = args.includes('--bots');
const records = [];
for (const f of args.filter((a) => !a.startsWith('--'))) {
  const j = JSON.parse(readFileSync(f, 'utf8'));
  records.push(...(j.records || [j]));
}
if (!records.length) { console.log('usage: node flip/test/analyze.mjs records.json [--bots]'); process.exit(1); }

const who = (m) => (wantBots ? m.bot : !m.bot);
const sideOf = {}; // card id -> [side names]
for (const r of records) for (const d of r.rules || []) sideOf[d.id] = d.sides.map((s) => s.name);

let games = 0; let wins = 0; const results = [];
const sides = {}; const buysByRound = {}; const buys = {}; const turnStats = { turns: 0, plays: 0, buys: 0, favorTurns: 0 };
const order = { buyBeforeLastPlay: 0, turnsWithBuys: 0 };
const firstPlays = {};
for (const r of records) {
  const seats = r.players.map((p, i) => i).filter((i) => (wantBots ? r.players[i].bot : !r.players[i].bot));
  if (!seats.length) continue;
  games++;
  if (r.result) {
    for (const s of seats) if (r.result.winners.includes(s)) wins++;
    results.push(`${r.result.rounds} rounds, Favor ${r.result.favor.join('-')}${seats.map((s) => ` (seat ${s + 1}${r.result.winners.includes(s) ? ' won' : ''})`).join('')}`);
  }
  // split moves into turns
  let turn = null;
  const flush = () => {
    if (!turn || !turn.moves.length) return;
    const ms = turn.moves;
    turnStats.turns++;
    turnStats.plays += ms.filter((m) => m.a === 'play').length;
    turnStats.buys += ms.filter((m) => m.a === 'buy').length;
    const last = ms[ms.length - 1];
    if (ms.some((m) => m.favor > ms[0].favor) || (last.a === 'play' && /Artisan|Knights|City|Cathedral/.test(last.side))) turnStats.favorTurns++;
    const lastPlay = ms.map((m) => m.a).lastIndexOf('play');
    const firstBuy = ms.findIndex((m) => m.a === 'buy');
    if (firstBuy >= 0) { order.turnsWithBuys++; if (firstBuy < lastPlay) order.buyBeforeLastPlay++; }
    const fp = ms.find((m) => m.a === 'play');
    if (fp) firstPlays[fp.side] = (firstPlays[fp.side] || 0) + 1;
  };
  for (const m of r.moves) {
    if (!seats.includes(m.seat) || !who(m)) continue;
    if (!turn || turn.r !== m.r || turn.seat !== m.seat) { flush(); turn = { r: m.r, seat: m.seat, moves: [] }; }
    turn.moves.push(m);
    if (m.a === 'play') {
      const k = m.card;
      sides[k] = sides[k] || {};
      sides[k][m.side] = (sides[k][m.side] || 0) + 1;
    }
    if (m.a === 'buy') {
      buys[m.card] = (buys[m.card] || 0) + 1;
      const band = m.r <= 3 ? 'rounds 1-3' : m.r <= 6 ? 'rounds 4-6' : m.r <= 9 ? 'rounds 7-9' : 'rounds 10+';
      buysByRound[band] = buysByRound[band] || {};
      buysByRound[band][m.card] = (buysByRound[band][m.card] || 0) + 1;
    }
  }
  flush();
}

const pct = (a, b) => (b ? `${Math.round((100 * a) / b)}%` : '–');
console.log(`${games} game${games === 1 ? '' : 's'} by ${wantBots ? 'computer dukes' : 'people'}; won ${wins}`);
for (const x of results) console.log('  ' + x);
console.log(`\nPer turn: ${(turnStats.plays / turnStats.turns).toFixed(1)} plays, ${(turnStats.buys / turnStats.turns).toFixed(1)} buys; scored Favor on ${pct(turnStats.favorTurns, turnStats.turns)} of turns`);
console.log(`Bought something before the last play of the turn on ${pct(order.buyBeforeLastPlay, order.turnsWithBuys)} of turns with a purchase`);
console.log('\nWhich side was played:');
for (const [id, s] of Object.entries(sides)) {
  const total = Object.values(s).reduce((a, b) => a + b, 0);
  console.log(`  ${(sideOf[id] || [id]).join(' / ').padEnd(28)} ${Object.entries(s).map(([k, v]) => `${k} ${pct(v, total)}`).join(', ')}  (${total})`);
}
console.log('\nPurchases:');
for (const [band, b] of Object.entries(buysByRound).sort()) console.log(`  ${band}: ${Object.entries(b).sort((x, y) => y[1] - x[1]).map(([k, v]) => `${(sideOf[k] || [k]).join('/')} ${v}`).join(', ')}`);
console.log('\nFirst card played each turn: ' + Object.entries(firstPlays).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', '));
