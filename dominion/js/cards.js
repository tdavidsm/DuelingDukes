// Dueling Dukes: Court & Coffers — every card in the game, as data.
//
// kind:  'card'      played during Building (uses one Play)
//        'resource'  played during Producing; each entry of `produce` gives one resource,
//                    chosen from that entry's options ('any' means any of the six)
//        'charter'   when bought it stays in front of you for the rest of the game
//        'fool'      does nothing
// group: 'basic' | 'victory' | 'market' | 'starter' | 'fool'
// cost:  resources, 'any' (resources of any kind), and `sac`: cards you must sacrifice from
//        anywhere you own them (hand, played, discard or draw pile; not Charters). Sacrificed
//        people go back to their supply piles; anything else leaves the game.
// fx (Building cards): plays, cards, buys, res {gold: 1, ...},
//        fools (each rival gains a Fool), discard (each rival discards a random card),
//        trash n (sacrifice up to n cards from your hand), gainBasic (gain a Noble, Acolyte,
//        Worker or Scholar), cycle n (replace up to n market cards), upgrade (sacrifice a card
//        from your hand to gain the card it leads to), drawTo n (draw until n cards in hand)
// pass (Charters): income {res: n} each Producing, plays, buys, hand (cards drawn), ward
//        (immune to rivals' cards), discount {targets: [ids], res: {stone: 1}}, cycle n (free
//        cycles each turn), keep n (resources kept from one turn to the next)
// fpPer: [ids, n]  Favor Points per card of those kinds you own (Charters)

export const RES = ['gold', 'food', 'stone', 'ore', 'rm', 'lux'];
export const RES_NAME = { gold: 'Gold', food: 'Food', stone: 'Stone', ore: 'Ore', rm: 'Raw Materials', lux: 'Luxuries', any: 'any resource' };
export const PAIRS = [['gold', 'food'], ['stone', 'ore'], ['rm', 'lux']];

export const HAND_SIZE = 6;
export const MARKET_SIZE = 10;

const list = [];
function c(id, name, kind, group, props = {}) {
  list.push({ id, name, kind, group, fp: 0, cost: {}, art: id, ...props });
}

// ------------------------------------------------------------ starting Resources
c('gold_food', 'Gold or Food', 'resource', 'starter', { produce: [['gold', 'food']], art: 'market_day', flavor: 'Coin in the purse, or bread on the table.' });
c('stone_ore', 'Stone or Ore', 'resource', 'starter', { produce: [['stone', 'ore']], art: 'miner_s_guild', flavor: 'From the same hills, two kinds of riches.' });
c('rm_lux', 'Materials or Luxuries', 'resource', 'starter', { produce: [['rm', 'lux']], art: 'tapestry_trade', flavor: 'Wool for the weaver, or the finished cloth.' });

// ------------------------------------------------------------ the people
c('noble', 'Noble', 'resource', 'basic', { cost: { gold: 1 }, produce: [], buys: 1, art: 'the_body_of_barons', flavor: 'A lord with a purse and opinions.' });
c('acolyte', 'Acolyte', 'card', 'basic', { cost: { food: 1 }, fx: { cards: 1 }, art: 'wayside_shrines', flavor: 'Brother Anselm runs every errand.' });
c('worker', 'Worker', 'card', 'basic', { cost: { rm: 1 }, fx: { plays: 1 }, art: 'workshops', flavor: 'Many hands, light work.' });
c('scholar', 'Scholar', 'card', 'basic', { cost: { lux: 1 }, fx: { cycle: 1 }, art: 'travelling_scholar', flavor: 'He has read of better things.' });
c('fool', 'Fool', 'fool', 'fool', { art: 'minstrels', flavor: 'He juggles. He sings. He eats your bread.' });

// ------------------------------------------------------------ victory cards
c('soldiers', 'Soldiers', 'card', 'victory', { fp: 1, cost: { ore: 1, sac: ["noble"] }, fx: { plays: 2 }, art: 'muster_the_levies', flavor: 'Raised from the fields, armed from the forge.' });
c('knights', 'Knights', 'card', 'victory', { fp: 3, cost: { ore: 1, gold: 1, sac: ["soldiers"] }, fx: { plays: 3 }, art: 'royal_tournament', flavor: 'The best of the levies, mounted and sworn.' });
c('towns', 'Town', 'resource', 'victory', { fp: 2, cost: { stone: 1, rm: 1, sac: ["worker"] }, produce: [['any']], art: 'peasant_migration', flavor: 'Where a workshop stood, a market grows.' });
c('cities', 'City', 'resource', 'victory', { fp: 4, cost: { stone: 2, gold: 1, lux: 1, sac: ["towns"] }, produce: [['any'], ['any']], art: 'new_nineveh', flavor: 'Walls, bridges, and a hundred chimneys.' });
c('churches', 'Church', 'card', 'victory', { fp: 3, cost: { stone: 2, lux: 1, sac: ["acolyte"] }, fx: { cards: 3 }, art: 'church_of_st_joseph_the_loud', flavor: 'A bell to call the faithful, and the faithful came.' });
c('cathedrals', 'Cathedral', 'card', 'victory', { fp: 5, cost: { stone: 2, gold: 1, lux: 1, sac: ["churches"] }, fx: { cards: 4 }, art: 'st_peter_s_cathedral', flavor: 'Two generations of masons, and worth every stone.' });

// The chains: what each card is sacrificed to buy (used by Royal Architect and the computer dukes).
export const UPGRADE = { noble: 'soldiers', soldiers: 'knights', worker: 'towns', towns: 'cities', acolyte: 'churches', churches: 'cathedrals' };
export const BASICS = ['noble', 'acolyte', 'worker', 'scholar'];
export const VICTORY = ['soldiers', 'knights', 'towns', 'cities', 'churches', 'cathedrals'];
export const END_PILES = ['knights', 'cities', 'cathedrals'];
export const STARTING_DECK = ['gold_food', 'gold_food', 'stone_ore', 'stone_ore', 'rm_lux', 'rm_lux', 'noble', 'acolyte', 'worker', 'scholar'];

export function supplyCounts(nPlayers) {
  const extra = nPlayers >= 3 ? 2 : 0;
  return {
    noble: 8, acolyte: 8, worker: 8, scholar: 8, fool: 20,
    soldiers: 6 + extra, towns: 6 + extra, churches: 6 + extra,
    knights: 4 + extra, cities: 4 + extra, cathedrals: 4 + extra,
  };
}

// ------------------------------------------------------------ the market deck
const M = (id, name, kind, props) => c(id, name, kind, 'market', props);

// Building cards (Commissions)
M('tavern', 'Tavern', 'card', { copies: 2, cost: { food: 2, gold: 1 }, fx: { plays: 2, cards: 1 }, flavor: 'Ale loosens tongues and hires hands.' });
M('royal_library', 'Royal Library', 'card', { copies: 2, cost: { lux: 2, stone: 1, sac: ['scholar'] }, fx: { cards: 2, plays: 1 }, flavor: 'Every answer, if you know where to look.' });
M('great_hall', 'Great Hall', 'card', { copies: 2, cost: { stone: 1, rm: 1, gold: 1 }, fx: { cards: 3 }, flavor: 'Room enough for every petitioner.' });
M('grand_bazaar', 'Grand Bazaar', 'card', { cost: { gold: 2, rm: 1, lux: 1 }, fx: { cards: 1, plays: 1, buys: 1, res: { gold: 1 } }, flavor: 'Everything under one awning.' });
M('trade_fair', 'Trade Fair', 'card', { cost: { gold: 1, food: 1, rm: 1 }, fx: { cards: 1, plays: 1, buys: 1 }, flavor: 'Bring what you have, leave with what you need.' });
M('merchant_guild', 'Merchant Guild', 'card', { cost: { gold: 1, lux: 2 }, fx: { buys: 2, res: { gold: 2 } }, flavor: 'Their seal opens every door.' });
M('royal_hunt', 'Royal Hunt', 'card', { cost: { ore: 1, rm: 1 }, fx: { plays: 1, res: { food: 2 } }, flavor: 'Venison for the high table.' });
M('mercenary_company', 'Mercenary Company', 'card', { cost: { ore: 2, gold: 1 }, fx: { plays: 2, res: { ore: 1 } }, flavor: 'Loyal to the last coin.' });
M('guildhall', 'Guildhall', 'card', { cost: { rm: 2, stone: 1 }, fx: { gainBasic: 1, plays: 1 }, flavor: 'Apprentices, journeymen, masters.' });
M('hermitage', 'Hermitage', 'card', { cost: { food: 1, lux: 1, sac: ['acolyte'] }, fx: { trash: 2 }, flavor: 'Leave the world behind, and what weighs on you.' });
M('charity_hospice', 'Charity Hospice', 'card', { cost: { food: 2, rm: 1 }, fx: { cards: 1, plays: 1, trash: 1 }, flavor: 'Room for the sick, the poor, and the foolish.' });
M('excommunication', 'Excommunication', 'card', { cost: { lux: 2, gold: 1, stone: 1, sac: ['acolyte'] }, fx: { cards: 2, fools: 1 }, flavor: 'Bell, book and candle.' });
M('plague_year', 'Plague Year', 'card', { cost: { food: 2, ore: 1, rm: 1 }, fx: { buys: 1, res: { food: 1 }, fools: 1 }, flavor: 'The physicians’ masks frighten more than the fever.' });
M('peasant_revolt', 'Peasant Revolt', 'card', { cost: { ore: 1, food: 1, rm: 2 }, fx: { plays: 1, fools: 1 }, flavor: 'Pitchforks at the manor gate.' });
M('bandit_ambush', 'Bandit Ambush', 'card', { cost: { ore: 2, food: 1 }, fx: { res: { gold: 2 }, discard: 1 }, flavor: 'Your purse or your life. Preferably both.' });
M('court_favorite', 'Court Favorite', 'card', { cost: { gold: 2, lux: 1 }, fx: { plays: 1, buys: 1, gainNoble: 1 }, flavor: 'Smiles at the king, and the king smiles back.' });
M('conscription', 'Conscription', 'card', { copies: 2, cost: { ore: 1, food: 1, gold: 1 }, fx: { plays: 1, upgrade: ['noble'] }, flavor: 'Every lord owes the king a company.' });
M('veteran_captains', 'Veteran Captains', 'card', { copies: 2, cost: { ore: 1, gold: 1, food: 1 }, fx: { cards: 1, upgrade: ['soldiers'] }, flavor: 'They have seen worse, and they will tell you about it.' });
M('colonists_charter', 'Colonists’ Charter', 'card', { copies: 2, cost: { stone: 1, rm: 1, food: 1 }, fx: { plays: 1, upgrade: ['worker'] }, flavor: 'Land for the asking, if you can hold it.' });
M('surveyors', 'Surveyors', 'card', { cost: { stone: 1, gold: 1, rm: 1 }, fx: { cards: 1, upgrade: ['towns'] }, flavor: 'The new walls will go there, and there.' });
M('bishop_s_blessing', 'Bishop’s Blessing', 'card', { copies: 2, cost: { lux: 1, stone: 1, food: 1 }, fx: { cards: 1, plays: 1, upgrade: ['acolyte'] }, flavor: 'Kneel a novice, rise a priest.' });
M('great_revival', 'Great Revival', 'card', { cost: { lux: 1, gold: 1, stone: 1 }, fx: { cards: 1, upgrade: ['churches'] }, flavor: 'The church was too small by Easter.' });
M('royal_architect', 'Royal Architect', 'card', { cost: { stone: 2, gold: 2, lux: 1, sac: ["worker"] }, fx: { upgrade: 'any' }, flavor: 'He drew it on a napkin, and it stood a thousand years.' });
M('chroniclers', 'Chroniclers', 'card', { cost: { lux: 2, rm: 1, gold: 1, sac: ['scholar'] }, fx: { drawTo: 7 }, flavor: 'Nothing is forgotten, least of all a debt.' });
M('academy', 'Academy', 'card', { cost: { lux: 1, gold: 1, rm: 1 }, fx: { cards: 2, cycle: 2 }, flavor: 'Young minds, sharpened.' });
M('royal_wedding', 'Royal Wedding', 'card', { fp: 1, cost: { gold: 2, lux: 2, food: 1, sac: ['noble'] }, fx: { buys: 2, res: { gold: 1, lux: 1 } }, flavor: 'Two houses, one purse.' });
M('pilgrimage', 'Pilgrimage', 'card', { copies: 2, cost: { food: 1, lux: 1 }, fx: { cards: 1, plays: 1, res: { lux: 1 } }, flavor: 'The road to the shrine is paved with coins.' });
M('tithes', 'Tithes', 'card', { cost: { food: 1, stone: 1, lux: 1 }, fx: { plays: 1, res: { gold: 1, food: 1 } }, flavor: 'One sheaf in ten, for the Lord.' });
M('royal_feast', 'Royal Feast', 'card', { cost: { food: 3, lux: 1, gold: 1 }, fx: { cards: 3, buys: 1 }, flavor: 'Seven courses and a swan.' });
M('papal_legate', 'Papal Legate', 'card', { fp: 1, cost: { lux: 2, gold: 2, stone: 1, sac: ['acolyte'] }, fx: { cards: 2, plays: 2 }, flavor: 'He speaks for Rome, and Rome is listening.' });
M('engineers_corps', 'Engineers’ Corps', 'card', { cost: { ore: 1, rm: 1, food: 1 }, fx: { plays: 1, res: { stone: 2 } }, flavor: 'Bridges by Tuesday.' });
M('wandering_peddlers', 'Wandering Peddlers', 'card', { cost: { rm: 1, lux: 1, food: 1 }, fx: { plays: 1, buys: 1, res: { rm: 1, lux: 1 } }, flavor: 'Ribbons, needles, and news from afar.' });
M('crusade', 'Crusade', 'card', { cost: { ore: 2, food: 1, gold: 1, sac: ['soldiers'] }, fp: 1, fx: { plays: 2, cards: 1, fools: 1 }, flavor: 'They took the cross, and your Fools took their places.' });

// Resources
M('royal_mint', 'Royal Mint', 'resource', { copies: 2, cost: { gold: 2, ore: 1 }, produce: [['gold'], ['gold']], flavor: 'The king’s face, a thousand times a day.' });
M('stone_quarry', 'Stone Quarry', 'resource', { copies: 2, cost: { stone: 1, ore: 1, rm: 1 }, produce: [['stone'], ['stone']], flavor: 'The hills give up their bones.' });
M('deep_mine', 'Deep Mine', 'resource', { cost: { stone: 2, food: 1 }, produce: [['ore'], ['ore']], flavor: 'Deeper. Always deeper.' });
M('granary', 'Granary', 'resource', { cost: { rm: 2, gold: 1 }, produce: [['food'], ['food']], flavor: 'A full granary sleeps soundly.' });
M('goldsmiths', 'Goldsmiths', 'resource', { cost: { gold: 2, rm: 1 }, produce: [['lux'], ['lux']], flavor: 'Gold, worked until it is worth more than gold.' });
M('sawmill', 'Sawmill', 'resource', { cost: { stone: 1, food: 1 }, produce: [['rm'], ['rm']], flavor: 'The river saws the timber.' });
M('watermill', 'Watermill', 'resource', { cost: { stone: 1, rm: 1 }, produce: [['gold'], ['food']], flavor: 'The river does the work of twenty men.' });
M('foundry', 'Foundry', 'resource', { cost: { ore: 2, food: 1 }, produce: [['stone'], ['ore']], flavor: 'Iron in, tools out.' });
M('tapestry_workshop', 'Tapestry Workshop', 'resource', { cost: { rm: 1, lux: 1, gold: 1 }, produce: [['rm'], ['lux']], flavor: 'A unicorn takes a year to weave.' });
M('market_hall', 'Market Hall', 'resource', { cost: { gold: 2, stone: 1, rm: 1, sac: ["worker"] }, produce: [['any'], ['gold']], flavor: 'A roof over the bargaining.' });
M('banking_house', 'Banking House', 'resource', { cost: { gold: 3, lux: 1, sac: ['noble'] }, produce: [['gold'], ['gold'], ['gold']], flavor: 'Money makes money.' });
M('harbor', 'Harbor', 'resource', { copies: 2, cost: { stone: 2, rm: 1, gold: 1 }, produce: [['any']], buys: 1, flavor: 'Ships from everywhere, buyers for everything.' });
M('merchant_fleet', 'Merchant Fleet', 'resource', { cost: { gold: 2, rm: 2, lux: 1, sac: ['worker'] }, produce: [['any'], ['any']], flavor: 'Three ships out, two ships home, and still a profit.' });
M('toll_roads', 'Toll Roads', 'resource', { copies: 2, cost: { stone: 1, gold: 1 }, produce: [['gold', 'stone']], buys: 1, flavor: 'A penny a cart, two for a carriage.' });
M('salt_road', 'Salt Road', 'resource', { copies: 2, cost: { food: 1, rm: 1 }, produce: [['food', 'lux']], buys: 1, flavor: 'White gold from the coast.' });
M('wool_trade', 'Wool Trade', 'resource', { cost: { rm: 1, food: 1, gold: 1 }, produce: [['rm', 'gold']], buys: 1, flavor: 'England’s back is clothed in your fleece.' });
M('livestock_market', 'Livestock Market', 'resource', { cost: { food: 1, gold: 1 }, produce: [['food', 'ore']], buys: 1, flavor: 'Bring a cow, leave with a plough.' });
M('orchards', 'Orchards', 'resource', { cost: { food: 1, rm: 1, gold: 1 }, produce: [['food', 'lux'], ['food', 'lux']], flavor: 'Apples for the table, cider for the cellar.' });

// Charters
M('town_walls', 'Town Walls', 'charter', { fp: 1, cost: { stone: 3, rm: 1 }, pass: { ward: true }, flavor: 'Fools and bandits are turned away at the gate.' });
M('tax_collectors', 'Tax Collectors', 'charter', { cost: { gold: 2, food: 2, sac: ['noble'] }, pass: { income: { gold: 1 } }, flavor: 'Death and taxes, and they are not sure about death.' });
M('masons_guild', 'Masons’ Guild', 'charter', { cost: { stone: 2, gold: 1, rm: 1, sac: ['worker'] }, pass: { income: { stone: 1 } }, flavor: 'Every cathedral starts with a quarrel over the price of stone.' });
M('crop_rotation', 'Crop Rotation', 'charter', { cost: { food: 2, rm: 1 }, pass: { income: { food: 1 } }, flavor: 'Wheat, then beans, then rest.' });
M('royal_charter', 'Royal Charter', 'charter', { fp: 1, cost: { gold: 2, lux: 2, stone: 1, sac: ['noble'] }, pass: { buys: 1 }, flavor: 'By order of the king, you may.' });
M('clocktower', 'Clocktower', 'charter', { cost: { stone: 2, ore: 1, gold: 1, sac: ['worker'] }, pass: { plays: 1 }, flavor: 'The town works to the bell.' });
M('stables', 'Stables', 'charter', { cost: { food: 2, ore: 2, rm: 1, gold: 1 }, pass: { hand: 1 }, flavor: 'Fast horses, faster news.' });
M('stonemasons_lodge', 'Stonemasons’ Lodge', 'charter', { cost: { stone: 3, rm: 1, gold: 1 }, pass: { discount: { targets: ['towns', 'cities', 'churches', 'cathedrals'], res: { stone: 1 } } }, flavor: 'Their marks are on every great building in the land.' });
M('war_college', 'War College', 'charter', { cost: { ore: 2, gold: 1, food: 1 }, pass: { discount: { targets: ['soldiers', 'knights'], res: { ore: 1 } } }, flavor: 'Wars are won in the classroom.' });
M('cathedral_school', 'Cathedral School', 'charter', { cost: { lux: 2, food: 1, stone: 1 }, pass: { discount: { targets: ['churches', 'cathedrals', 'acolyte'], res: { lux: 1 } } }, flavor: 'Latin before breakfast.' });
M('printing_press', 'Printing Press', 'charter', { fp: 1, cost: { ore: 1, rm: 2, lux: 1 }, pass: { cycle: 1 }, flavor: 'A hundred books where there was one.' });
M('warehouses', 'Warehouses', 'charter', { cost: { rm: 2, stone: 1, gold: 1 }, pass: { keep: 2 }, flavor: 'Nothing wasted, everything counted.' });
M('crown_jewels', 'Crown Jewels', 'charter', { fp: 3, cost: { gold: 3, lux: 2, sac: ['noble'] }, flavor: 'They glitter, and the court gasps.' });
M('royal_monument', 'Royal Monument', 'charter', { fp: 4, cost: { stone: 3, gold: 2, lux: 2, ore: 1 }, flavor: 'Raised for the king, remembered for you.' });
M('marcher_lords', 'Marcher Lords', 'charter', { cost: { ore: 2, food: 1, gold: 1 }, fpPer: [['soldiers', 'knights'], 1], flavor: 'They hold the border, and the border holds them.' });
M('merchant_league', 'Merchant League', 'charter', { cost: { rm: 2, gold: 1, stone: 1 }, fpPer: [['towns', 'cities'], 1], flavor: 'Every town a member, every member a vote.' });
M('holy_order', 'Holy Order', 'charter', { cost: { lux: 2, stone: 1, food: 1 }, fpPer: [['churches', 'cathedrals'], 1], flavor: 'Sworn to the Church and to its builders.' });

export const CARDS = list;
export const CARD = Object.fromEntries(list.map((x) => [x.id, x]));

export function marketDeckIds() {
  const out = [];
  for (const card of list) if (card.group === 'market') for (let i = 0; i < (card.copies || 1); i++) out.push(card.id);
  return out;
}

// ------------------------------------------------------------ rules text
const ic = (r) => `{${r}}`;
export function costParts(cost) {
  const parts = [];
  for (const r of RES) if (cost[r]) parts.push([r, cost[r]]);
  if (cost.any) parts.push(['any', cost.any]);
  return parts;
}

export function cardText(card) {
  const lines = [];
  const f = card.fx || {};
  const plus = [];
  if (card.kind === 'resource') {
    const parts = card.produce.map((opts) => (opts[0] === 'any' ? ic('any') : opts.map(ic).join(' or ')));
    const p = parts.length > 1 && parts.every((x) => x === parts[0]) && !parts[0].includes(' or ') ? `${parts.length} ${parts[0]}` : parts.join(' + ');
    if (p) lines.push(`Produce ${p}`);
    if (card.buys) plus.push(`+${card.buys} Buy`);
  }
  if (f.cards) plus.push(`+${f.cards} Card${f.cards > 1 ? 's' : ''}`);
  if (f.plays) plus.push(`+${f.plays} Play${f.plays > 1 ? 's' : ''}`);
  if (f.buys) plus.push(`+${f.buys} Buy${f.buys > 1 ? 's' : ''}`);
  if (f.res) for (const [r, n] of Object.entries(f.res)) plus.push(`+${n} ${ic(r)}`);
  if (plus.length) lines.push(plus.join(' · '));
  if (f.drawTo) lines.push(`Draw until you hold ${f.drawTo} cards.`);
  if (f.cycle) lines.push(f.cycle > 1 ? `Replace up to ${f.cycle} market cards.` : 'Replace a market card.');
  if (f.trash) lines.push(`Sacrifice up to ${f.trash} card${f.trash > 1 ? 's' : ''} from your hand.`);
  if (f.gainBasic) lines.push('Gain a Noble, Acolyte, Worker or Scholar.');
  if (f.gainNoble) lines.push('Gain a Noble.');
  if (f.upgrade === 'any') lines.push('Trade a card in hand for the next in its line.');
  else if (f.upgrade) lines.push(`Trade ${[].concat(f.upgrade).map((u) => (u === 'soldiers' ? 'Soldiers' : (/^[AEIOU]/.test(CARD[u].name) ? 'an ' : 'a ') + CARD[u].name)).join(' or ')} in your hand for ${[].concat(f.upgrade).map((u) => (UPGRADE[u] === 'knights' ? 'Knights' : 'a ' + CARD[UPGRADE[u]].name)).join(' or ')}.`);
  if (f.fools) lines.push('Each rival gains a Fool.');
  if (f.discard) lines.push('Each rival discards a random card.');
  const p = card.pass || {};
  if (p.income) lines.push('Each turn: +' + Object.entries(p.income).map(([r, n]) => `${n} ${ic(r)}`).join(' ') + ' when you produce.');
  if (p.plays) lines.push(`Each turn: +${p.plays} Play.`);
  if (p.buys) lines.push(`Each turn: +${p.buys} Buy.`);
  if (p.hand) lines.push(`Draw ${HAND_SIZE + p.hand} cards for each new hand.`);
  if (p.ward) lines.push('Rivals’ cards cannot give you Fools or make you discard.');
  if (p.discount) lines.push(`${p.discount.targets.map((t) => CARD_NAME_PLURAL[t] || t).join(', ')} cost you ${Object.entries(p.discount.res).map(([r, n]) => `${n} ${ic(r)}`).join(' ')} less.`);
  if (p.cycle) lines.push('Each turn you may replace a market card.');
  if (p.keep) lines.push(`Keep up to ${p.keep} unspent resources for your next turn.`);
  if (card.fpPer) lines.push(`1 Favor Point per ${card.fpPer[0].map((t) => CARD_NAME_ONE[t]).join(' or ')} you own.`);
  if (card.kind === 'charter' && !lines.length) lines.push(`Worth ${card.fp} Favor Points.`);
  if (card.kind === 'fool') lines.push('Does nothing.');
  return lines;
}

const CARD_NAME_PLURAL = { towns: 'Towns', cities: 'Cities', churches: 'Churches', cathedrals: 'Cathedrals', soldiers: 'Soldiers', knights: 'Knights', acolyte: 'Acolytes', noble: 'Nobles', worker: 'Workers', scholar: 'Scholars' };
const CARD_NAME_ONE = { towns: 'Town', cities: 'City', churches: 'Church', cathedrals: 'Cathedral', soldiers: 'Soldiers', knights: 'Knights' };
export const pluralName = (id) => CARD_NAME_PLURAL[id] || CARD[id].name;
