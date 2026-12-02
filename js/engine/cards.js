// The project deck.
//
// Card types:  'project' (green, one-time build), 'active' (blue, lasting
// effect or a once-per-year action), 'event' (red, one-time; its tags do not
// stay in play).
//
// Effect language (fx): arrays, run in order for the card's owner.
//   ['prod', res, n]             change production
//   ['gain', res, n]             gain (or, if negative, spend) resources
//   ['track', track, n]          raise Power / Faith / Wealth (1 Royal Favor per rank)
//   ['rf', n]                    gain Royal Favor directly
//   ['draw', n]                  draw cards
//   ['unit', type]               place a free unit at one of your settlements
//   ['roads', n]                 place n free roads
//   ['steal', res, n]            take up to n from a rival of your choice
//   ['harm', res, n]             a rival of your choice loses up to n
//   ['harmProd', res, n]         a rival of your choice loses production
//   ['harmAll', res, n]          every rival loses up to n
//   ['gainPer', res, n, what, div]  gain n per (count of what / div)
//   ['prodPer', res, n, what, div]  production per (count of what / div)
//   ['choose', n, [res...]]      gain n of one resource you choose
//   ['counter', n]               add counters to this card
//   ['protect']                  Royal Protection until the end of next year
//   ['advanceTrade', n]          every Trade Track marker climbs n steps
//   ['resetMove']                all your units regain their movement
//   ['castle']                   raise a castle on a free site (see engine.js placeCastle)
//   ['exchange', n]              once: up to n of one resource become as many of another
//   ['waterRoads', n]            up to n free roads, each on an edge beside water
//   ['promote', n]               raise n of your Soldiers units to Knights, free
//   ['sacrifice']                remove one of your Soldiers or Knights (a cost: needs one)
//   ['harmChoose', n]            a rival you choose loses up to n of one kind of goods you choose
//   ['harmProdAll', res, n]      every rival loses n production
//   ['addToken', type, n, other] add n counters of type ('any': any kind) to a card that collects
//                                them, the rest to another if it fills; 'other': not to this card
//   ['addTokenPer', type, n, what, div, other]   n per (count of what / div)
//   ['moveToken', type, n, from] move up to n counters (of kind `from`, or 'any') from any card onto
//                                a card that collects `type`; a counter takes the kind of its new card
//   ['removeTokens', n]          remove up to n counters from any duke's cards
//   ['loseEvery', n]             every duke, you included, loses up to n counters of their choice
//   ['harmEvery', res, n]        every duke, you included, loses up to n of res
//   ['oneOf', [fx], [fx]...]     choose one of these lists of effects
//   ['removeUnit']               remove a rival's unit from the board
//   ['upgradeTown']              raise one of your towns into a city, free
//   ['onRival', [fx]]            one rival suffers all of these (harm, harmProd, loseToken)
// card.onToken: effects for the owner each time a counter arrives on the card (Minstrels).
// fxp.shield: a rival's harm is turned aside by spending one of your Nobles (King's Peace).
//   ['place', what]              place a 'church', 'cathedral' (in your own settlements, raising
//                                Faith) or a new 'city' beside water
//   ['counter', n]               add (or remove) counters on this card; card.token says which
//                                kind (noble, acolyte, scholar, worker, artisan), card.tokenMax caps them
//   ['gainPerToken', res, n]     gain n per counter on this card
//
// Actions (act): one option object, or an array of options to choose one from each year.
//   { pay, fx }                       fixed cost and effects ({ tokens: n } in pay removes counters here)
//   { each: { max, pay, fx, choose } } "up to max": cost and effects per unit; max may be 'tokens'
//   { token: { op: 'move'|'add', type, from, intoOccupied } }  move a counter between any cards,
//                                     or add one to any card collecting that kind
//
// Passive effects (fxp) and triggers are interpreted by engine.js `mods()`.

const list = [];
function c(name, cost, type, tags, props = {}) {
  const id = name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
  list.push({ id, name, cost, type, tags, ...props });
}
const P = 'project';
const A = 'active';
const E = 'event';

// ---------------------------------------------------------------- Building
c('Stone Quarry', 10, P, ['building'], { fx: [['prod', 'stone', 2], ['addToken', 'worker', 1, 'other']], flavor: 'The hills give up their bones.' });
c('Watermill', 9, P, ['building', 'farming'], { fx: [['prod', 'food', 1], ['prod', 'gold', 1], ['addToken', 'worker', 1, 'other']], flavor: 'The river does the work of twenty men.' });
c('Sawmill', 11, P, ['building'], { fx: [['prod', 'rm', 1], ['gain', 'rm', 2], ['addToken', 'worker', 1, 'other']] });
c('Deep Mine', 15, P, ['building'], { fx: [['prod', 'ore', 2]], flavor: 'Deeper. Always deeper.' });
c('Market Hall', 13, P, ['building', 'trade'], { fx: [['prod', 'gold', 3], ['exchange', 2]] });
c('Granary', 7, P, ['building', 'farming'], { fx: [['gain', 'food', 4], ['prod', 'food', 1]] });
c('Castle Keep', 14, A, ['building', 'military'], { fx: [['castle']], fxp: { def: 1 }, fp: 1, flavor: 'Let them come.' });
c('Stone Bridge', 6, P, ['building'], { fx: [['waterRoads', 4]] });
c("King's Highway", 14, P, ['building', 'trade'], { fx: [['roads', 4], ['prod', 'gold', 1]] });
c('Town Walls', 8, A, ['building'], { fxp: { raidImmune: true }, fp: 1 });
c('Great Hall', 17, P, ['building', 'court'], { fx: [['prod', 'gold', 2]], fp: 2 });
c("Masons' Guild", 11, A, ['building'], { fxp: { value: { stone: 1 }, stdValue: { stone: 1 } } });
c("Blacksmiths' Guild", 13, A, ['building', 'military'], { fxp: { value: { ore: 1 }, stdValue: { ore: 1 } } });
c('Guildhall', 14, A, ['building', 'trade'], { fxp: { discount: { all: 1 } }, fp: 1 });
c('Aqueduct', 16, P, ['building'], { req: { cities: 2 }, fx: [['prod', 'food', 1], ['prod', 'gold', 2]], fp: 1 });
c('Lighthouse', 9, P, ['building', 'trade'], { fx: [['prod', 'gold', 2]] });
c('Brickworks', 8, A, ['building'], { fxp: { std: { '*': { stone: -1 } } } });
c('Beacon Towers', 7, A, ['building', 'military'], { fxp: { move: { soldiers: 1, knights: 1 } } });
c('Royal Mint', 20, P, ['building', 'court'], { req: { wealth: [5, 99] }, fx: [['prod', 'gold', 5]] });
c('Tavern', 5, P, ['building'], { fx: [['prod', 'gold', 1], ['gain', 'gold', 2]], flavor: 'Every road ends at a warm hearth.' });
c('Harbor', 10, P, ['building', 'trade'], { req: { coastal: 1 }, fx: [['prod', 'gold', 2], ['gain', 'rm', 2]] });
c('Windmill', 10, P, ['building', 'farming'], { fx: [['prod', 'food', 2], ['addToken', 'worker', 1, 'other']] });
c("Stonemasons' Lodge", 6, P, ['building'], { fx: [['gain', 'stone', 5], ['addToken', 'worker']] });
c('Foundry', 10, A, ['building', 'military'], { act: { pay: { gold: 2 }, fx: [['gain', 'ore', 2]] } });
c('Bathhouse', 10, P, ['building', 'culture'], { fx: [['prod', 'lux', 1], ['gain', 'lux', 2]], fp: 1 });
c('Clocktower', 11, P, ['building', 'scholar'], { req: { tags: { scholar: 1 } }, fx: [['track', 'culture', 2]] });
c('Fortress', 22, P, ['building', 'military'], { req: { power: [3, 99] }, fx: [['track', 'power', 1], ['castle']], fp: 2 });
c('Grand Bazaar', 19, P, ['building', 'trade'], { fx: [['track', 'wealth', 1], ['prod', 'gold', 1]] });

// ---------------------------------------------------------------- Military
c('Mercenary Company', 8, E, ['military'], { fx: [['unit', 'soldiers']], flavor: 'Loyal to the last coin.' });
c('Border Raid', 5, E, ['military'], { req: { military: 1 }, fx: [['steal', 'gold', 5]] });
c('Cattle Raid', 4, E, ['military'], { req: { military: 1 }, fx: [['steal', 'food', 4]] });
c('Scorched Fields', 5, E, ['military'], { fx: [['harmProd', 'food', 1]] });
c('Mine Sabotage', 6, E, ['military'], { fx: [['harmProd', 'ore', 1]] });
c('Royal Tournament', 13, E, ['military', 'court'], { fx: [['track', 'power', 1], ['promote', 1]], flavor: 'Lances shatter; reputations are made.' });
c('Muster the Levies', 17, E, ['military'], { fx: [['track', 'power', 1], ['unit', 'soldiers']] });
c('Grand Army Parade', 24, E, ['military'], { req: { military: 2 }, fx: [['track', 'power', 2]] });
c('Armory', 10, A, ['military', 'building'], { fxp: { std: { soldiers: { ore: -1 }, knights: { ore: -1 } } } });
c('War College', 14, A, ['military', 'scholar'], { fxp: { str: 1 }, fp: 1 });
c('Stables', 8, A, ['military', 'farming'], { fx: [['prod', 'food', 1]], fxp: { move: { knights: 1, caravan: 1, settlers: 1 } } });
c('Conscription', 9, E, ['military'], { fx: [['prod', 'gold', -1], ['unit', 'soldiers'], ['unit', 'soldiers']] });
c('Royal Garrison', 18, P, ['military', 'building'], { fx: [['track', 'power', 1], ['castle']] });
c('Siege Engineers', 9, A, ['military', 'scholar'], { fxp: { loot: 1 } });
c('Tribute from the Marches', 14, P, ['military'], { req: { power: [4, 99] }, fx: [['prod', 'gold', 2], ['prod', 'ore', 1]] });
c('Veteran Captains', 7, A, ['military'], { fxp: { std: { soldiers: { gold: -1 } }, on: [{ when: 'track', track: 'power', who: 'self', fx: [['gain', 'gold', 4]] }] } });
c('Crusade', 18, E, ['military', 'faith'], { req: { faith: [5, 99] }, fx: [['sacrifice'], ['track', 'power', 1], ['track', 'faith', 1]] });
c('Bandit Ambush', 4, E, ['military'], { fx: [['harmChoose', 4]] });
c('Weaponsmith', 10, P, ['military'], { fx: [['prod', 'ore', 1], ['gain', 'ore', 2], ['promote', 1]] });
c('Forced March', 5, E, ['military'], { fx: [['resetMove']], flavor: 'Sleep is for the garrison.' });
c('Holy Order', 20, P, ['military', 'faith'], { fx: [['track', 'faith', 1], ['unit', 'soldiers'], ['castle']] });
c('Marcher Lords', 12, P, ['military', 'court'], { req: { power: [2, 99] }, fx: [['prodPer', 'gold', 1, 'military', 1], ['gain', 'ore', 2]] });
c('Victory Triumph', 11, E, ['military', 'court'], { req: { power: [6, 99] }, fx: [['rf', 2]] });

// ------------------------------------------------------------------- Trade
c('Merchant Guild', 12, A, ['trade'], { fxp: { tradeDiscount: 1 } });
c('Trade Fair', 7, E, ['trade'], { fx: [['gain', 'gold', 4], ['gainPer', 'gold', 2, 'tag:trade', 1]] });
c('Caravanserai', 10, P, ['trade', 'building'], { fx: [['unit', 'caravan'], ['prod', 'gold', 1]] });
c('Silk Road Charter', 13, A, ['trade', 'culture'], { fxp: { on: [{ when: 'trade', who: 'self', fx: [['gain', 'lux', 2]] }] } });
c("Weavers' Guild", 12, A, ['trade', 'culture'], { fx: [['prod', 'lux', 1]], fxp: { convert: { bonus: 2 } } });
c('Warehouses', 7, A, ['trade', 'building'], { fx: [['prod', 'rm', 1]], fxp: { convert: { keep: 3 } } });
c('Workshops', 9, A, ['trade', 'building'], { fx: [['prod', 'lux', 1]], fxp: { convert: { cap: 3 } } });
c('Vintners', 13, P, ['trade', 'farming', 'culture'], { fx: [['prod', 'rm', 1], ['prod', 'food', 1], ['prod', 'lux', 1]] });
c('Wool Trade', 16, P, ['trade', 'farming'], { fx: [['prod', 'rm', 2]] });
c('Banking House', 16, P, ['trade', 'court'], { req: { wealth: [3, 99] }, fx: [['prod', 'gold', 4], ['harmProdAll', 'gold', 1]] });
c('Money Lenders', 3, P, ['trade'], { fx: [['gain', 'gold', 12], ['prod', 'gold', -2]], flavor: 'Gold today. Regret tomorrow.' });
c('Royal Monopoly', 12, P, ['trade', 'court'], { fx: [['prod', 'gold', 3], ['harmProdAll', 'gold', 1], ['castle']] });
c('Smugglers', 5, E, ['trade'], { fx: [['steal', 'lux', 3]] });
c('Merchant Fleet', 12, P, ['trade'], { req: { coastal: 1 }, fx: [['prod', 'gold', 2], ['advanceTrade', 2]] });
c('Toll Roads', 10, P, ['trade', 'building'], { fx: [['prodPer', 'gold', 1, 'roads', 2]] });
c('Exotic Imports', 7, E, ['trade'], { fx: [['gain', 'lux', 3], ['prod', 'lux', 1]] });
c('Bulk Purchase', 6, E, ['trade'], { fx: [['choose', 4, ['stone', 'food', 'rm']]] });
c('Trade Embargo', 7, E, ['trade', 'court'], { fx: [['oneOf', [['harmProd', 'gold', 2]], [['harmProd', 'lux', 1]]]] });
c('Market Day', 4, E, ['trade'], { fx: [['gainPer', 'gold', 2, 'settlements', 1]] });
c('Goldsmiths', 11, A, ['trade'], { act: { pay: { gold: 2 }, fx: [['prod', 'lux', 1]] } });
c('Merchant League', 12, A, ['trade'], { fx: [['addToken', 'worker', 2, 'other']], fp: { per: 'tag:trade', div: 2 } });
c('Salt Road', 11, P, ['trade'], { fx: [['prod', 'gold', 2], ['gain', 'rm', 2]] });
c('Cloth Fair', 15, E, ['trade', 'culture'], { fx: [['track', 'wealth', 1], ['gain', 'lux', 2]] });
c('Royal Treasure Fleet', 24, E, ['trade', 'court', 'culture'], { req: { coastal: 1 }, fx: [['track', 'wealth', 2], ['gain', 'lux', 4]] });
c('Guild Masterpiece', 11, E, ['trade', 'culture'], { req: { tags: { trade: 2 } }, fx: [['track', 'wealth', 1]] });
c('Spice Merchants', 9, P, ['trade', 'culture'], { fx: [['prod', 'lux', 2], ['prod', 'gold', 1]], flavor: 'The spice must flow.' });
c('Wandering Peddlers', 5, E, ['trade'], { fx: [['choose', 3, ['ore', 'lux', 'rm']]] });

// ----------------------------------------------------------------- Farming
c('Fertile Fields', 9, P, ['farming'], { fx: [['prod', 'food', 2], ['addToken', 'worker', 1, 'other']] });
c('Orchards', 13, P, ['farming'], { fx: [['prod', 'food', 1], ['prod', 'rm', 1], ['addToken', 'worker', 1, 'other']] });
c('Sheep Pastures', 11, P, ['farming'], { fx: [['prod', 'rm', 1], ['gain', 'rm', 2], ['addToken', 'worker', 1, 'other']] });
c('Fishing Fleet', 9, P, ['farming', 'trade'], { req: { coastal: 1 }, fx: [['prod', 'food', 2], ['prod', 'gold', 2], ['addToken', 'worker', 1, 'other']] });
c('Harvest Festival', 5, E, ['farming'], { fx: [['gain', 'food', 3], ['gainPer', 'food', 1, 'tag:farming', 1]] });
c('Royal Feast', 5, E, ['farming', 'court'], { fx: [['gain', 'food', -5], ['track', 'wealth', 1]], flavor: 'Forty courses, and the king asked for more.' });
c('Three-Field System', 11, A, ['farming', 'scholar'], { fx: [['prod', 'food', 1]], fxp: { std: { settlers: { food: -2 } } } });
c('Beekeepers', 7, P, ['farming'], { fx: [['prod', 'gold', 1], ['prod', 'lux', 1], ['addToken', 'worker', 1, 'other']] });
c('Hunting Grounds', 9, P, ['farming', 'court'], { fx: [['prod', 'food', 1]], fp: 1 });
c('Irrigation', 15, P, ['farming', 'building'], { fx: [['prodPer', 'food', 1, 'settlements', 1]] });
c('Peasant Migration', 8, E, ['farming'], { fx: [['unit', 'settlers']] });
c("Colonists' Charter", 9, A, ['court', 'farming'], { fxp: { on: [{ when: 'foundTown', who: 'self', fx: [['gain', 'gold', 4]] }] } });
c('Famine', 3, E, ['farming'], { fx: [['harmEvery', 'food', 5]] });
c('Livestock Market', 9, A, ['farming', 'trade'], { act: { pay: { food: 2 }, fx: [['gain', 'gold', 7]] } });
c('Herbalists', 8, P, ['farming', 'scholar'], { fx: [['draw', 1], ['prod', 'food', 1], ['addToken', 'scholar', 1]] });
c('Crop Rotation', 5, P, ['farming'], { fx: [['prod', 'food', 1]] });
c('Great Harvest', 3, E, ['farming'], { fx: [['gain', 'food', 6]] });
c('Royal Forest', 12, P, ['farming', 'court'], { fx: [['prod', 'rm', 1], ['addToken', 'worker', 1, 'other']], fp: 1 });
c('Prize Herds', 8, A, ['farming'], { token: 'worker', act: { fx: [['counter', 1]] }, fp: { counter: 2 } });
c('Wine Cellars', 9, P, ['farming', 'court', 'culture'], { fx: [['prod', 'lux', 2]], fp: 1 });
c('Heavy Plough', 10, P, ['farming', 'scholar'], { fx: [['prod', 'food', 2], ['addToken', 'worker', 2, 'other']] });
c('Flax Fields', 8, P, ['farming', 'trade'], { fx: [['prod', 'rm', 1], ['gain', 'lux', 2], ['addToken', 'worker', 1, 'other']] });

// ------------------------------------------------------------------- Faith
c('Pilgrimage', 14, E, ['faith'], { fx: [['track', 'faith', 1]], flavor: 'A thousand miles on blistered feet.' });
c('Holy Relic', 9, P, ['faith'], { req: { churches: 1 }, fx: [['addToken', 'acolyte', 1]], fp: 2 });
c('Priory', 18, P, ['faith', 'building'], { fx: [['track', 'faith', 1], ['draw', 1], ['addToken', 'acolyte', 1]], fp: 1 });
c('Abbey Brewery', 8, P, ['faith', 'farming'], { req: { churches: 1 }, fx: [['prod', 'gold', 2], ['gain', 'food', 2], ['addToken', 'acolyte', 2]] });
c('Tithes', 10, P, ['faith'], { fx: [['prodPer', 'gold', 1, 'churches', 1], ['prod', 'gold', 1]] });
c('Blessing of the Harvest', 7, E, ['faith', 'farming'], { req: { faith: [3, 99] }, fx: [['gain', 'food', 4], ['prod', 'food', 1], ['moveToken', 'acolyte', 1, 'worker']] });
c("Saint's Day Procession", 6, E, ['faith'], { fx: [['gain', 'gold', 2], ['gainPer', 'gold', 4, 'churches', 1]] });
c('Cathedral School', 12, P, ['faith', 'scholar'], { req: { cathedrals: 1 }, fx: [['draw', 3], ['addToken', 'acolyte', 1]], fp: 1 });
c('Papal Legate', 20, E, ['faith', 'court'], { fx: [['track', 'faith', 2], ['prod', 'gold', -2]] });
c('Indulgences', 8, A, ['faith'], { token: 'acolyte', act: { pay: { gold: 7 }, fx: [['counter', 1]] }, fp: { counter: 1 } });
c('Hermitage', 4, P, ['faith'], { req: { faith: [0, 5] }, fx: [['addToken', 'acolyte', 1]], fp: 1 });
c('Reliquary', 8, A, ['faith'], { token: 'acolyte', fx: [['addToken', 'acolyte', 1]], fxp: { on: [{ when: 'track', track: 'faith', who: 'any', fx: [['counter', 1]] }] }, fp: { counter: 3 } });
c('Mission to the Marches', 11, E, ['faith'], { req: { settlements: 3 }, fx: [['track', 'faith', 1], ['oneOf', [['moveToken', 'acolyte', 1, 'any']], [['addToken', 'acolyte', 1]]]] });
c("Bishop's Blessing", 4, E, ['faith', 'court'], { fx: [['gain', 'gold', 3], ['gainPer', 'gold', 3, 'tag:faith', 1]] });
c('Charity Hospice', 11, P, ['faith', 'building'], { fx: [['moveToken', 'acolyte', 2, 'any']], fp: 2 });
c('Church Bells', 6, A, ['faith', 'building'], { fx: [['addToken', 'acolyte', 1]], fxp: { std: { church: { gold: -3 }, cathedral: { gold: -3 } } } });
c('Excommunication', 6, E, ['faith'], { req: { faith: [6, 99] }, fx: [['oneOf', [['removeUnit']], [['removeTokens', 2]]]] });
c('Devout Patrons', 8, A, ['faith', 'court'], { fx: [['addToken', 'acolyte', 1]], fxp: { on: [{ when: 'track', track: 'faith', who: 'self', fx: [['gain', 'gold', 3]] }] } });
c('Wayside Shrines', 9, P, ['faith'], { fx: [['addTokenPer', 'acolyte', 1, 'roads', 2, 'other']], fp: 1 });
c('Great Revival', 16, E, ['faith'], { req: { churches: 2 }, fx: [['track', 'faith', 1], ['moveToken', 'acolyte', 3, 'any']] });

// ----------------------------------------------------------------- Scholar
c('Royal Library', 12, A, ['scholar', 'building'], { fxp: { cardBuy: -1 }, fp: 1 });
c('Alchemist', 10, A, ['scholar'], { fx: [['addToken', 'scholar', 1]], act: { pay: { stone: 2 }, fx: [['gain', 'gold', 8]] }, flavor: 'Lead into gold? No. Stone into gold? Occasionally.' });
c('Royal Astronomer', 9, P, ['scholar', 'court'], { fx: [['draw', 1], ['addToken', 'scholar', 1]], fp: 1 });
c("Engineers' Corps", 12, A, ['scholar', 'building'], { fx: [['addToken', 'scholar', 1]], fxp: { discount: { building: 2 } } });
c('Chroniclers', 9, A, ['scholar', 'court'], { fx: [['addToken', 'scholar', 1]], fxp: { on: [{ when: 'track', track: 'any', who: 'any', fx: [['gain', 'gold', 1]] }] } });
c("Philosophers' Circle", 9, A, ['scholar'], { fxp: { on: [{ when: 'playTag', tag: 'scholar', who: 'self', fx: [['gain', 'gold', 3]] }] } });
c('Academy', 11, A, ['scholar'], { fx: [['addToken', 'scholar', 3, 'other']], fp: { per: 'tag:scholar', div: 2 } });
c('Printing Press', 17, A, ['scholar', 'trade'], { req: { tags: { scholar: 2 } }, fxp: { discount: { all: 2 } } });
c('Surveyors', 6, E, ['scholar'], { fx: [['roads', 1], ['draw', 1], ['addToken', 'scholar', 1]] });
c('Tutor to the Prince', 12, P, ['scholar', 'court'], { req: { tags: { scholar: 2 } }, fx: [['rf', 1], ['addToken', 'scholar', 1]] });
c("Mapmakers' Guild", 6, A, ['scholar', 'trade'], { fxp: { move: { settlers: 1, caravan: 1 }, on: [{ when: 'recruit', who: 'self', units: ['settlers', 'caravan'], fx: [['addToken', 'scholar', 1, 'other']] }] } });
c('Experimental Forge', 12, P, ['scholar', 'military'], { fx: [['prod', 'ore', 1], ['draw', 1], ['addToken', 'worker', 1, 'other'], ['addToken', 'scholar', 1, 'other']] });
c('Royal Observatory', 15, P, ['scholar', 'building'], { req: { tags: { scholar: 3 } }, fx: [['draw', 2], ['castle'], ['addToken', 'scholar', 1]], fp: 3 });
c('Travelling Scholar', 3, E, ['scholar'], { fx: [['draw', 2], ['gain', 'gold', -1], ['moveToken', 'scholar', 1, 'scholar']] });

// ------------------------------------------------------------------- Court
c('Royal Wedding', 16, E, ['court', 'culture'], { fx: [['track', 'wealth', 1], ['draw', 1], ['addToken', 'artisan', 2]], flavor: 'The whole kingdom was invited. The bill went to you.' });
c('Gift to the Queen', 4, E, ['court'], { fx: [['gain', 'lux', -2], ['track', 'wealth', 1]] });
c('Minstrels', 6, A, ['culture'], { token: 'artisan', onToken: [['gain', 'gold', 2]], fp: 1 });
c('Royal Charter', 11, P, ['court'], { fx: [['prod', 'gold', 2], ['draw', 1], ['addToken', 'any', 1, 'other']] });
c("Lord Chamberlain's Ear", 13, P, ['court'], { req: { tags: { court: 2 } }, fx: [['rf', 1], ['moveToken', 'noble', 2, 'noble']] });
c('Royal Hunt', 7, A, ['court', 'farming'], { token: 'noble', fx: [['counter', 1]], act: [
  { fx: [['counter', 1]] },
  { each: { max: 'tokens', pay: { tokens: 1 }, fx: [['gain', 'food', 3]] } },
  { each: { max: 'tokens', pay: { tokens: 1 }, fx: [['gain', 'lux', 2]] } },
] });
c('Tax Collectors', 12, A, ['court'], { token: 'worker', fx: [['counter', 3]], act: [
  { fx: [['counter', 2]] },
  { each: { max: 5, pay: { tokens: 1 }, fx: [['steal', 'gold', 2]] } },
] });
c('Royal Protection', 8, A, ['court'], { fxp: { peace: true } });
c('Coronation Gift', 24, E, ['court'], { fx: [['track', 'wealth', 2]] });
c('Jewelers', 10, A, ['court', 'trade', 'culture'], { token: 'artisan', fx: [['counter', 2]], act: { pay: { gold: 1 }, fx: [['gainPerToken', 'lux', 1]] }, fp: { counter: 2 } });
c('Golden Tribute', 12, E, ['court', 'trade'], { req: { wealth: [6, 99] }, fx: [['track', 'wealth', 1]] });
c('Tapestry Workshop', 13, A, ['culture', 'trade'], { token: 'artisan', fx: [['counter', 1]], act: [
  { fx: [['counter', 1]] },
  { fx: [['gainPerToken', 'lux', 1]] },
], fp: { counter: 3 } });
c('Favor of the Court', 3, E, ['court'], { fx: [['gain', 'gold', 3], ['gainPer', 'gold', 2, 'tag:court', 1]] });
c('Master of Coin', 8, A, ['court'], { fxp: { on: [{ when: 'track', track: 'wealth', who: 'any', fx: [['gain', 'gold', 3]] }] } });
c('Royal Architect', 9, A, ['court', 'building'], { fx: [['castle'], ['upgradeTown']], fxp: { std: { city: { stone: -2, gold: -2 } } } });
c("King's Peace", 12, A, ['court'], { token: 'noble', fx: [['counter', 3]], act: { fx: [['counter', 2]] }, fxp: { shield: true } });
c('Peasant Revolt', 6, E, [], { fx: [['onRival', [['harmProd', 'food', 1], ['harm', 'gold', 4], ['loseToken', 'worker', 1]]]] });
c('Plague Year', 6, E, [], { fx: [['loseEvery', 3]] });
c('Court Favorite', 14, P, ['court'], { req: { wealth: [8, 99] }, fx: [['rf', 2], ['gain', 'lux', 4]] });
c('Royal Banquet', 9, E, ['court', 'farming'], { fx: [['gain', 'food', -3], ['gain', 'lux', 6]] });
c('Heraldic College', 10, A, ['court', 'scholar'], { fx: [['addToken', 'noble', 2], ['moveToken', 'noble', 2, 'any']], fp: { per: 'tag:court', div: 2 }, flavor: 'So it turns out my great great grandfather…' });
c('Crown Jewels', 20, P, ['court'], { req: { wealth: [10, 99] }, fx: [['track', 'wealth', 1], ['addToken', 'artisan', 1]], fp: 2 });

// ------------------------------------------------------- Saints and churches
c('Cathedral of St. Thomas the Doubter', 34, P, ['faith', 'building'], { fx: [['rf', 2], ['place', 'cathedral'], ['addToken', 'acolyte', 2]], flavor: 'There’s no doubt about those flying buttresses.' });
c('Church of St. Joseph the Loud', 15, P, ['faith', 'building'], { fx: [['place', 'church'], ['addToken', 'acolyte', 2]], fp: 1, flavor: 'If you haven’t already, you’ll hear about the new church.' });
c('St. Peter’s Cathedral', 32, P, ['faith', 'building'], { fx: [['prod', 'gold', 2], ['place', 'cathedral'], ['addToken', 'acolyte', 2]], fp: 2, flavor: 'An eighth wonder of the Medieval world!' });
c('St. Rebecca’s Chapel', 28, P, ['faith', 'building', 'farming'], { fx: [['prod', 'food', 1], ['prod', 'gold', 1], ['rf', 1], ['place', 'church'], ['addToken', 'acolyte', 2]], flavor: 'The gardens at St. Rebecca’s are famous throughout the whole kingdom!' });
c('Monastery of St. Ezekiel', 8, A, ['faith', 'building'], { token: 'acolyte', act: { pay: { rm: 1 }, fx: [['counter', 1]] }, fp: { counter: 2 }, flavor: 'Those Ezekielites are the handiest monks in the kingdom. Look at this wooden spoon they made for my grandma!' });
c('The Order of the Sisters of Verity', 15, A, ['faith', 'scholar', 'culture'], { token: 'acolyte', fxp: { on: [{ when: 'playTag', tag: 'scholar', who: 'any', fx: [['counter', 1]] }] }, fp: { counter: 1 }, flavor: 'Books, books, books! Those pious sisters are always asking after books!' });
c('Sanitarium of St. Sarah the Kind', 18, A, ['faith', 'farming'], { token: 'acolyte', fx: [['prod', 'food', 1]], fxp: { on: [{ when: 'city', who: 'any', fx: [['counter', 2]] }] }, act: { each: { max: 'tokens', pay: { tokens: 1 }, fx: [['gain', 'gold', 3]] } }, flavor: 'Working outside in the fresh air, riding horses, it all does wonders for the health of many grateful people.' });
c('The Evangelist', 14, A, ['faith'], { act: [
  { fx: [['gain', 'gold', 2]], token: { op: 'move', type: 'acolyte', from: ['artisan', 'noble', 'worker', 'scholar'], intoOccupied: true } },
  { fx: [['gain', 'gold', 2]], token: { op: 'add', type: 'acolyte' } },
  { fx: [['gain', 'gold', 2]] },
], flavor: 'The Call is always effective. No one can resist. No one.' });

// ------------------------------------------------------------- Court: Nobles
c('The Conclave of Counts', 9, A, ['court'], { token: 'noble', act: { pay: { lux: 1 }, fx: [['counter', 1]] }, fp: { counter: 2 }, flavor: 'At least we’re better than the Barons, but, oh, if we were Earls…' });
c('The Body of Barons', 4, A, ['court'], { token: 'noble', act: { pay: { lux: 1 }, fx: [['counter', 1]] }, fp: { counter: 3 }, flavor: 'It could be worse. We could be peasants…' });
c('The Entourage of Earls', 13, A, ['court'], { token: 'noble', act: { pay: { lux: 2 }, fx: [['counter', 1]] }, fp: { counter: 1 }, flavor: 'We’re almost as important as the Dukes…' });
c('College of Diplomats', 9, A, ['court'], { act: [
  { pay: { lux: 1 }, token: { op: 'move', type: 'noble' } },
  { pay: { lux: 1 }, token: { op: 'add', type: 'noble' } },
], flavor: 'He was VERY convincing.' });
c('Lady Hannah’s Loom', 18, A, ['court', 'culture'], { fx: [['prod', 'lux', 1]], act: { each: { max: 3, pay: { rm: 1 }, fx: [['gain', 'lux', 2]] } }, fp: 1, flavor: 'Such fine fabrics! There is no match in all the kingdom for Lady Hannah’s hand!' });

// ------------------------------------------------------------------ Knights
c('Sir Nathan of Mawwee', 23, P, ['military', 'court'], { fx: [['prod', 'lux', 1], ['unit', 'knights']], fp: 1, flavor: 'What a refined gentleman just stabbed me! I feel honored!' });
c('Sir Aaron of York', 24, P, ['military', 'trade'], { fx: [['prod', 'rm', 1], ['unit', 'knights']], fp: 1, flavor: 'Industrious. Industrious and violent. A good combination for a knight if you ask me.' });
c('Sir Paul of Reiland', 26, P, ['military', 'court'], { fx: [['prod', 'gold', 2], ['unit', 'knights'], ['addToken', 'noble', 1]], fp: 1, flavor: 'The most handsome and amiable figure. It’s a wonder he ever needs to lift his sword. Though, he is a bit small for a knight.' });

// ---------------------------------------------------------- Trade: Workers
c('New Nineveh', 40, P, ['building', 'farming'], { fx: [['prod', 'gold', 2], ['prod', 'food', 1], ['place', 'city'], ['addToken', 'any', 3]], fp: 1, flavor: 'Nineveh, that great city, repented in the day of her visitation.' });
c('St. Rachel’s Magnificent Market', 10, A, ['trade', 'farming'], { token: 'worker', act: [
  { each: { max: 5, pay: { gold: 1 }, fx: [['counter', 1]] } },
  { each: { max: 'tokens', pay: { tokens: 1 }, fx: [['chosen', 1]], choose: ['gold', 'stone', 'ore', 'food', 'rm', 'lux'] } },
], fp: { counter: 4 }, flavor: 'You can find almost anything at St. Rachel’s, and everyone there is so helpful.' });
c('Lady Myra’s Herds', 23, A, ['farming', 'trade'], { token: 'worker', fx: [['prod', 'food', 2], ['prod', 'gold', 1], ['counter', 3]], act: [
  { minTokens: 1, fx: [['gainPerToken', 'gold', 2], ['counter', -1]] },
  { fx: [['counter', 1]] },
], flavor: 'The finest cattle in the land, though their owner is rather a quiet lass.' });
c('Guildmasters', 9, A, ['trade'], { act: [
  { token: { op: 'move', type: 'worker' } },
  { token: { op: 'add', type: 'worker' } },
], flavor: 'You know, if the boss says go, I suppose I gotta go, right?' });
c('Shipwrights', 14, A, ['trade', 'building'], { token: 'worker', fx: [['prod', 'gold', 1]], act: [
  { pay: { rm: 1 }, fx: [['counter', 1]] },
  { pay: { tokens: 1 }, fx: [['gainPer', 'gold', 3, 'coastal', 1]] },
], flavor: 'Splinters? Don’t tell me about your splinters!' });
c('Lumber Camp', 10, A, ['trade', 'building'], { token: 'worker', fx: [['counter', 1]], act: [
  { pay: { food: 2 }, fx: [['counter', 1]] },
  { pay: { tokens: 1 }, fx: [['prod', 'rm', 1]] },
], fp: { counter: 3 }, flavor: 'Timber! Timber! Timber! Is this making you as hungry as it’s making me?' });
c('Miner’s Guild', 12, A, ['trade', 'building'], { token: 'worker', fx: [['counter', 1]], act: [
  { pay: { food: 2 }, fx: [['counter', 1]] },
  { pay: { tokens: 1 }, fx: [['prod', 'ore', 1]] },
], fp: { counter: 3 }, flavor: 'The least we can do is feed them.' });
c('Cooper’s Workshop', 7, A, ['trade', 'farming'], { token: 'worker', act: { pay: { rm: 1 }, fx: [['counter', 1]] }, fxp: { on: [{ when: 'trade', who: 'self', fx: [['gainPerToken', 'gold', 2, 4]] }] }, fp: { counter: 3 }, flavor: 'No wine reaches the capital but in an honest barrel.' });

// -------------------------------------------------------- Learning: Scholars
c('Circle of Sages', 7, A, ['scholar'], { act: [
  { pay: { gold: 2 }, token: { op: 'move', type: 'scholar' } },
  { pay: { gold: 2 }, token: { op: 'add', type: 'scholar' } },
], flavor: 'Three sages, four opinions, and not one of them will lend you a book.' });
c('Physicians’ Guild', 13, A, ['scholar', 'farming'], { token: 'scholar', fx: [['prod', 'food', 1]], fxp: { on: [{ when: 'foundTown', who: 'any', fx: [['counter', 1]] }] }, fp: { counter: 3 }, flavor: 'Bleed him twice and call me in the morning.' });
c('University of St. Bahaveolos', 18, A, ['scholar', 'building'], { req: { cities: 2 }, token: 'scholar', fx: [['counter', 2]], act: [
  { pay: { gold: 2 }, fx: [['counter', 1]] },
  { pay: { tokens: 1 }, fx: [['draw', 2]] },
], fp: { counter: 2 }, flavor: 'Founded by a saint nobody can pronounce, attended by students nobody can afford.' });
c('Cartographers’ Guild', 9, A, ['scholar', 'trade'], { token: 'scholar', fxp: { on: [{ when: 'road', who: 'self', fx: [['counter', 1]] }] }, act: { pay: { tokens: 1 }, fx: [['resetMove']] }, fp: { counter: 2 }, flavor: 'Here be dragons. Also, a shortcut.' });
c('Scriptorium', 9, A, ['scholar', 'faith'], { token: 'scholar', fxp: { on: [{ when: 'playTag', tag: 'faith', who: 'self', fx: [['counter', 1]] }] }, fp: { counter: 2 }, flavor: 'Silence, please. Brother Anselm has reached the illuminated letter.' });

// -------------------------------------------------------- Culture: Artisans
c('Patron of the Arts', 8, A, ['culture'], { act: [
  { pay: { stone: 1 }, token: { op: 'move', type: 'artisan' } },
  { pay: { stone: 1 }, token: { op: 'add', type: 'artisan' } },
], flavor: 'If Opportunity comes knocking on the cottage door, who am I to lock her out?' });
c('Sculptor’s Workshop', 11, A, ['culture', 'building'], { token: 'artisan', act: { pay: { stone: 2 }, fx: [['counter', 1]] }, fp: { counter: 1 }, flavor: 'He says there’s a duke in this marble somewhere.' });
c('Amphitheater', 15, A, ['culture', 'building'], { token: 'artisan', fx: [['prod', 'gold', 1]], fxp: { on: [{ when: 'track', track: ['culture', 'wealth'], who: 'any', fx: [['counter', 1]] }] }, fp: { counter: 2 }, flavor: 'Tragedy on Tuesdays, comedy on Thursdays, bear-baiting on Saturdays.' });
c('Royal Monument', 22, A, ['culture', 'court', 'building'], { req: { culture: [4, 99] }, token: 'artisan', fx: [['track', 'culture', 1], ['counter', 2]], act: [
  { pay: { gold: 10 }, fx: [['counter', 1]] },
  { pay: { stone: 5 }, fx: [['counter', 1]] },
  { pay: { ore: 4 }, fx: [['counter', 1]] },
  { pay: { lux: 5 }, fx: [['counter', 1]] },
], fp: { counter: 1 }, flavor: 'Taller than the last king’s. That was the only requirement.' });
c('Tapestry Trade', 8, A, ['culture', 'trade'], { token: 'artisan', act: [
  { each: { max: 3, pay: { rm: 1 }, fx: [['counter', 1]] } },
  { each: { max: 'tokens', pay: { tokens: 1 }, fx: [['gain', 'lux', 2]] } },
], fp: { counter: 3 }, flavor: 'A hunt, a feast and a unicorn, twelve feet wide and woven to order.' });
c('The Baths of St. Daisy', 27, P, ['faith', 'building', 'culture'], { fx: [['prod', 'gold', 3], ['track', 'culture', 1], ['addToken', 'artisan', 1, 'other']], fp: 1, flavor: 'Built in honor of her love of the waters of the land, shared by all.' });
c('Troubadours', 13, E, ['culture'], { fx: [['track', 'culture', 1], ['addToken', 'artisan', 2, 'other']], flavor: 'Seventeen verses about your victory, and only three of them invented.' });
c('Grand Masque', 25, E, ['culture', 'court'], { fx: [['track', 'culture', 2], ['addToken', 'artisan', 2, 'other']], flavor: 'Everyone came in disguise. The king came as himself, and nobody dared laugh.' });

export const CARDS = list;
export const CARD_BY_ID = Object.fromEntries(list.map((card) => [card.id, card]));
