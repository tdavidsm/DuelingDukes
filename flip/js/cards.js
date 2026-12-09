// Dueling Dukes: Flip — every card has two sides. When you play a card you choose
// which side is up, and it stays that way.
//
// A side's effect (fx), applied in this order:
//   pay   {res: n}   resources it costs; if you cannot pay, the side does nothing at all
//   payAny n         that many resources of your choice from what you have (same rule)
//   gain  {res: n}   resources
//   any   n          resources of your choice
//   draw  n          cards
//   favor n          Favor
//   unlock id        lets you buy one card of pile `id` this turn (Noble, Worker, Acolyte)
//   gainResource     put a Resource card from the supply into your hand
//   discardFor {n, favor}  discard n other cards from your hand for that much Favor

import { EXPANSION_CARDS } from './expansions.js';
import { EXPERIMENT, cleanRules } from './experimental.js';

export const RES = ['gold', 'food', 'stone', 'ore', 'rm', 'lux'];
export const RES_NAME = { gold: 'Gold', food: 'Food', stone: 'Stone', ore: 'Ore', rm: 'Raw Materials', lux: 'Luxuries' };

export const HAND_SIZE = 5;

const list = [];
const c = (id, group, cost, sides, extra = {}) => list.push({ id, group, cost, sides, name: sides.map((s) => s.name).join(' / '), ...extra });

// Resources
c('gold_food', 'resource', { gold: 1, food: 1 }, [
  { name: 'Gold', icon: 'gold', fx: { gain: { gold: 1 } } },
  { name: 'Food', icon: 'food', fx: { gain: { food: 1 } } }]);
c('stone_ore', 'resource', { stone: 1, ore: 1 }, [
  { name: 'Stone', icon: 'stone', fx: { gain: { stone: 1 } } },
  { name: 'Ore', icon: 'ore', fx: { gain: { ore: 1 } } }]);
c('rm_lux', 'resource', { rm: 1, lux: 1 }, [
  { name: 'Raw Materials', short: 'Materials', icon: 'rm', fx: { gain: { rm: 1 } } },
  { name: 'Luxuries', icon: 'lux', fx: { gain: { lux: 1 } } }]);

// People
c('acolyte_scholar', 'people', { gold: 1, stone: 1 }, [
  { name: 'Acolyte', icon: 'tok-acolyte', fx: { draw: 1, unlock: 'church_cathedral' } },
  { name: 'Scholar', icon: 'tok-scholar', fx: { pay: { gold: 1 }, draw: 3 } }]);
c('worker_artisan', 'people', { food: 1, rm: 1 }, [
  { name: 'Worker', icon: 'tok-worker', fx: { any: 1, unlock: 'towns_cities' } },
  { name: 'Artisan', icon: 'tok-artisan', fx: { pay: { stone: 1 }, favor: 1 } }]);
c('noble_merchant', 'people', { ore: 1, lux: 1 }, [
  { name: 'Noble', icon: 'tok-noble', fx: { gain: { lux: 2 }, unlock: 'soldiers_knights' } },
  { name: 'Merchant', icon: 'caravan', fx: { payAny: 2, any: 2 } }]);

// Victory
c('soldiers_knights', 'victory', { food: 1, ore: 1 }, [
  { name: 'Soldiers', icon: 'soldiers', fx: { gain: { gold: 2 } } },
  { name: 'Knights', icon: 'knights', fx: { pay: { ore: 1 }, favor: 1 } }], { needs: 'noble_merchant', needsSide: 'Noble' });
c('towns_cities', 'victory', { gold: 1, rm: 1 }, [
  { name: 'Town', icon: 'town', fx: { gainResource: true } },
  { name: 'City', icon: 'city', fx: { pay: { gold: 1, food: 1 }, favor: 2 } }], { needs: 'worker_artisan', needsSide: 'Worker' });
c('church_cathedral', 'victory', { stone: 1, lux: 1 }, [
  { name: 'Church', icon: 'church', fx: { draw: 3 } },
  { name: 'Cathedral', icon: 'cathedral', fx: { discardFor: { n: 2, favor: 2 } } }], { needs: 'acolyte_scholar', needsSide: 'Acolyte' });

// expansion cards are known to the rules, but only in the supply if chosen for a game
list.push(...EXPANSION_CARDS);
export const CARDS = list;
export const CARD = Object.fromEntries(list.map((x) => [x.id, x]));
// Experimental rules (js/experimental.js) change base cards in place, for the game being played:
// setRules([]) puts every card back as it is. The rules engine, the computer and the card faces
// all read CARD, so they follow.
const BASE_FX = list.filter((d) => d.group !== 'expansion').map((d) => [d, d.sides.map((sd) => JSON.stringify(sd.fx))]);
let activeRules = [];
export function setRules(ids) {
  for (const [d, fxs] of BASE_FX) d.sides.forEach((sd, i) => { sd.fx = JSON.parse(fxs[i]); delete sd.text; });
  activeRules = cleanRules(ids);
  for (const id of activeRules) {
    const r = EXPERIMENT[id]; const sd = CARD[r.card].sides[r.side];
    sd.fx = JSON.parse(JSON.stringify(r.fx));
    if (r.cardText) sd.text = r.cardText;
  }
  return activeRules;
}
export const rulesInForce = () => [...activeRules];
export const RESOURCE_CARDS = ['gold_food', 'stone_ore', 'rm_lux'];
export const PEOPLE_CARDS = ['acolyte_scholar', 'worker_artisan', 'noble_merchant'];
export const VICTORY_CARDS = ['soldiers_knights', 'towns_cities', 'church_cathedral'];
export const STARTING_DECK = [...RESOURCE_CARDS, ...RESOURCE_CARDS, ...PEOPLE_CARDS, ...PEOPLE_CARDS];

export const EXPANSION_PILE = 10;
export function supplyCounts(nPlayers, kingdom = []) {
  const more = nPlayers >= 3 ? 1.5 : 1;
  const out = {};
  for (const id of kingdom) out[id] = Math.round(EXPANSION_PILE * more);
  for (const id of RESOURCE_CARDS) out[id] = Math.round(20 * more);
  for (const id of PEOPLE_CARDS) out[id] = Math.round(14 * more);
  for (const id of VICTORY_CARDS) out[id] = Math.round(12 * more);
  return out;
}

// Rules text for a side, with {icon} names.
export function sideText(side) {
  if (side.text) return [side.text];
  const f = side.fx;
  const parts = [];
  const amt = (o, sign) => Object.entries(o).map(([r, n]) => `${sign}${n} {${r}}`).join(' ');
  const pay = f.pay ? amt(f.pay, '−') : f.payAny ? `−${f.payAny} {any}` : '';
  const gets = [];
  if (f.gain) gets.push(amt(f.gain, '+'));
  if (f.any) gets.push(`+${f.any} {any}`);
  if (f.draw) gets.push(`+${f.draw} {card}`);
  if (f.favor) gets.push(`+${f.favor} {fp}`);
  if (f.gainResource) gets.push('+1 Resource card');
  if (f.discardFor) gets.push(`Discard ${f.discardFor.n} → +${f.discardFor.favor} {fp}`);
  parts.push(pay ? `${pay} → ${gets.join(' ')}` : gets.join(' '));
  if (f.unlock) parts.push(`Lets you buy a ${CARD[f.unlock].sides[0].name}/${CARD[f.unlock].sides[1].name}`);
  return parts;
}
