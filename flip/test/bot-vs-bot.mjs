// Head to head: this computer (flip/js) against another copy of it (a folder with bot.js, engine.js,
// cards.js...), seats swapped every game. Base game unless rules or expansion cards are given.
//   node flip/test/bot-vs-bot.mjs <other js folder> [games] [rules joined with +] [expansion sets joined with +]
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const here = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'js');
const otherDir = path.resolve(process.argv[2]);
const games = +(process.argv[3] || 40);
const rules = process.argv[4] && process.argv[4] !== '-' ? process.argv[4].split('+') : [];
const sets = process.argv[5] ? process.argv[5].split('+') : [];
const load = async (dir) => ({
  E: await import(pathToFileURL(path.join(dir, 'engine.js'))),
  B: await import(pathToFileURL(path.join(dir, 'bot.js'))),
  C: await import(pathToFileURL(path.join(dir, 'cards.js'))),
});
const NEW = await load(here); const OLD = await load(otherDir);
// SMART='{"plans":false}' turns improvements of the new computer off, to measure them one at a time
if (process.env.SMART && NEW.B.SMART) Object.assign(NEW.B.SMART, JSON.parse(process.env.SMART));
const X = await import(pathToFileURL(path.join(here, 'expansions.js')));
const kingdom = X.EXPANSION_CARDS.filter((d) => sets.includes(d.set) || sets.includes('all')).map((d) => d.id);

let newWins = 0; let newFavor = 0; let oldFavor = 0; let rounds = 0;
const t0 = Date.now(); const time = { new: 0, old: 0 };
for (let g = 0; g < games; g++) {
  const newSeat = g % 2;
  const s = NEW.E.newGame({ seed: (+process.env.SEED || 777000) + g * 37, rules, kingdom, deal: kingdom.length > 8 ? 8 : 0, players: [{ name: 'A', bot: true }, { name: 'B', bot: true }] });
  if (OLD.C.setRules) OLD.C.setRules(rules);
  while (!s.ended) {
    const mine = s.turn === newSeat;
    const t = Date.now();
    // ROLLOUTS_NEW / BIAS_NEW (JSON): give the new computer more search or a different buying style
    const bias = mine && process.env.BIAS_NEW ? JSON.parse(process.env.BIAS_NEW) : (mine ? NEW : OLD).B.STYLES.standard.bias;
    (mine ? NEW : OLD).B.botTurn(s, { rollouts: mine && process.env.ROLLOUTS_NEW ? +process.env.ROLLOUTS_NEW : 6, bias });
    time[mine ? 'new' : 'old'] += Date.now() - t;
  }
  const w = s.winners.includes(newSeat) ? 1 / s.winners.length : 0;
  newWins += w; newFavor += s.players[newSeat].favor; oldFavor += s.players[1 - newSeat].favor; rounds += s.round;
}
console.log(`${games} games${rules.length ? ' with ' + rules.join('+') : ''}${kingdom.length ? ' with expansion sets ' + sets.join('+') : ''}: ` +
  `new computer wins ${(100 * newWins / games).toFixed(0)}%, Favor ${(newFavor / games).toFixed(1)} vs ${(oldFavor / games).toFixed(1)}, ${(rounds / games).toFixed(1)} rounds` +
  ` | thinking time per game: new ${(time.new / games / 1000).toFixed(1)} s, old ${(time.old / games / 1000).toFixed(1)} s (${((Date.now() - t0) / 1000).toFixed(0)} s in all)`);
