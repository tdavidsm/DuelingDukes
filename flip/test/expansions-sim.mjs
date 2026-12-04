// Plays computer games with expansion cards in the supply, to check every card works with the
// engine and the bot, and how often each gets bought and how the games come out.
//   node flip/test/expansions-sim.mjs [games] [set ids, comma separated | all]
import { newGame, apply } from '../js/engine.js';
import { botTurn, STYLES } from '../js/bot.js';
import { CARD } from '../js/cards.js';
import { SETS, EXPANSION_CARDS } from '../js/expansions.js';

const games = +(process.argv[2] || 30);
const want = (process.argv[3] || 'all').split(',');
const pool = EXPANSION_CARDS.filter((d) => want.includes('all') || want.includes(d.set)).map((d) => d.id);
const bought = {}; const played = {};
let rounds = 0; let favor = 0; let errors = 0;
for (let g = 0; g < games; g++) {
  const s = newGame({ seed: 1000 + g * 17, players: [{ name: 'A', bot: true }, { name: 'B', bot: true }], kingdom: pool, deal: Math.min(8, pool.length) });
  try {
    while (!s.ended) {
      const before = s.players.map((p) => p.play.length);
      botTurn(s, { rollouts: 3, bias: STYLES.standard.bias });
      void before;
      for (const e of s.log) {
        const m = /bought (.+)\.$/.exec(e.text);
        if (m) bought[m[1]] = (bought[m[1]] || 0) + 1;
        const p = /^played (.+?)(?: \(|,|\.$)/.exec(e.text);
        if (p) played[p[1]] = (played[p[1]] || 0) + 1;
      }
      s.log.length = 0;
    }
    rounds += s.round; favor += Math.max(...s.players.map((p) => p.favor));
  } catch (e) {
    errors++;
    console.log('game', g, 'kingdom', s.kingdom.join(','), '\n ', e.stack.split('\n').slice(0, 4).join('\n  '));
  }
}
console.log(`${games} games, ${errors} errors, ${(rounds / games).toFixed(1)} rounds, winner ${(favor / games).toFixed(1)} Favor`);
const exp = Object.entries(bought).filter(([n]) => EXPANSION_CARDS.some((d) => d.name === n)).sort((a, b) => b[1] - a[1]);
console.log('expansion buys:', exp.map(([n, k]) => `${n} ${k}`).join(' | '));
const sides = EXPANSION_CARDS.flatMap((d) => d.sides.map((x) => x.name)).filter((n) => pool.some((id) => CARD[id].sides.some((x) => x.name === n)));
console.log('sides played:', sides.map((n) => `${n} ${played[n] || 0}`).join(' | '));
void SETS; void apply;
