// Plays seeded computer games with the engine and bot in `dir` and prints a fingerprint of each,
// to check a change leaves the base game exactly as it was.
//   node flip/test/same-base.mjs [dir-with-engine.js-and-bot.js] [games]
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const dir = path.resolve(process.argv[2] || path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'js'));
const games = +(process.argv[3] || 6);
const E = await import(pathToFileURL(path.join(dir, 'engine.js')));
const B = await import(pathToFileURL(path.join(dir, 'bot.js')));
for (let g = 0; g < games; g++) {
  const s = E.newGame({ seed: 777 + g * 31, players: [{ name: 'A', bot: true }, { name: 'B', bot: true }] });
  let moves = 0;
  while (!s.ended) { s.turn; B.botTurn(s, { rollouts: 3, bias: B.STYLES.standard.bias }); moves++; }
  console.log(g, s.round, s.players.map((p) => p.favor).join('-'), s.players.map((p) => E.ownedCards(p).length).join('/'), s.log.length);
}
