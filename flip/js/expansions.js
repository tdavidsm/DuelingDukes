// Expansion cards for Dueling Dukes: Flip, from the brainstorm of 4 December 2026
// (flip/ideas.html). Each pairs two cards of the original Dueling Dukes deck.
// They are only in a game if chosen on the title screen.
//
// Besides the effects in cards.js, an expansion side may have:
//   anySame          the `any` resources must all be one kind
//   trash {n, min, group}   remove up to n other cards in your hand from the game (at least min, of that group)
//   cycle            discard any number of other cards in hand, then draw as many
//   reshuffle        shuffle your discard pile into your draw pile (before drawing)
//   drawTo n         draw until you have n cards in hand
//   then {discard|topdeck: n}   after drawing, choose n cards in hand to discard / put on top of your draw pile
//   fromDiscard      take a card from your discard pile into your hand
//   per {names|count, div, min, favor|gain}   Favor or resources for each card of a kind played this turn
//                    count: played, victoryDistinct, victoryPlayed, resourcePlayed, resourceInHand, peopleDistinct
//   ifLast {favor}   if this was the last card in your hand
//   gainCard {ids|group}   gain a card from the supply to your discard pile, free
//   replay {names, flip}   play a card from your played row again (flip: with its other side)
//   attack {discardRandom, cathedralMinus, embargo}   rivals, until the end of their next turn
//   rivalsDraw n     every rival draws n (not an attack)
//   protect          rivals' attacks miss you until your next turn
//   keep n           set up to n of your resources aside for your next turn
//   discount n       your next purchase this turn costs n less
//   freeSide name    that side needs no payment this turn
//   bonusDraw {side: n}   that side draws n more this turn
//   setAside         after its effect, this card leaves your deck for good
// v: what the computer counts the side as worth each time it is played, in Favor
// (one-shot cards: worth once). A card's endFavor scores at the end of the game.

const NEEDS = { Noble: 'soldiers_knights', Worker: 'towns_cities', Acolyte: 'church_cathedral' };
const NEEDS_CARD = { Noble: 'noble_merchant', Worker: 'worker_artisan', Acolyte: 'acolyte_scholar' };

export const SETS = [
  { id: 'guilds', name: 'Guilds & Markets', rules: 'Today’s rules', blurb: 'Every resource gets its own way to score, and better resource cards to buy.' },
  { id: 'scholars', name: 'Scholars & Scribes', rules: 'Look, sift and dig back', blurb: 'Draw, then put back or discard; pick cards out of your discard pile.' },
  { id: 'lean', name: 'Lean Times', rules: 'Remove and set aside', blurb: 'Cards that throw others out of your deck, and one-shots that leave after use.' },
  { id: 'pageantry', name: 'Pageantry', rules: 'For each card played', blurb: 'Payoffs for long, many-card turns and for mixing card kinds.' },
  { id: 'feuds', name: 'Feuds', rules: 'Attacks and defence', blurb: 'Raids, embargoes and excommunication, with castles and the King’s Peace to answer them.' },
  { id: 'works', name: 'Royal Works', rules: 'Replay, keep, discount, end-game Favor', blurb: 'The odd and powerful ones: play a card twice, save resources, a Fortress that scores at the end.' },
];

const list = [];
const x = (set, id, cost, a, b, extra = {}) => {
  const needs = extra.needs ? { needs: NEEDS_CARD[extra.needs], needsSide: extra.needs, unlockKey: NEEDS[extra.needs] } : {};
  list.push({ id, group: 'expansion', set, cost, sides: [a, b], name: `${a.name} / ${b.name}`, ...extra, ...needs });
};
const S = (name, art, text, fx, v, more = {}) => ({ name, art, text, fx, v, ...more });

// ------------------------------------------------------------ Guilds & Markets
x('guilds', 'quarry_masons', { food: 1, rm: 1 },
  S('Stone Quarry', 'stone_quarry', '+2 {stone}', { gain: { stone: 2 } }, 0.9),
  S("Masons' Guild", 'masons_guild', '−2 {stone} → +2 {fp}', { pay: { stone: 2 }, favor: 2 }, 0.77));
x('guilds', 'watermill_windmill', { stone: 1, rm: 1 },
  S('Watermill', 'watermill', '+1 {gold} +1 {food}', { gain: { gold: 1, food: 1 } }, 0.9),
  S('Windmill', 'windmill', '+1 {any} +1 {card}', { any: 1, draw: 1 }, 1.05));
x('guilds', 'market_bazaar', { gold: 1, lux: 1 },
  S('Market Hall', 'market_hall', '−1 {any} → +2 {any}', { payAny: 1, any: 2 }, 0.4),
  S('Grand Bazaar', 'grand_bazaar', '−3 {any} → +2 {fp}', { payAny: 3, favor: 2 }, 0.45));
x('guilds', 'caravan_silk', { lux: 1, rm: 1 },
  S('Caravanserai', 'caravanserai', '+1 {lux} +1 {gold}', { gain: { lux: 1, gold: 1 } }, 0.9),
  S('Silk Road', 'silk_road_charter', '−2 {lux} → +2 {fp}', { pay: { lux: 2 }, favor: 2 }, 0.77));
x('guilds', 'goldsmiths_jewelers', { gold: 1, lux: 1 },
  S('Goldsmiths', 'goldsmiths', '−1 {gold} → +2 {lux}', { pay: { gold: 1 }, gain: { lux: 2 } }, 0.3),
  S('Jewelers', 'jewelers', '−2 {lux} → +1 {fp} +1 {card}', { pay: { lux: 2 }, favor: 1, draw: 1 }, 0.45));
x('guilds', 'fields_orchards', { rm: 1, gold: 1 },
  S('Fertile Fields', 'fertile_fields', '+2 {food}', { gain: { food: 2 } }, 0.9),
  S('Orchards', 'orchards', '+1 {food} +1 {lux}', { gain: { food: 1, lux: 1 } }, 0.9));
x('guilds', 'pastures_wool', { food: 1, rm: 1 },
  S('Sheep Pastures', 'sheep_pastures', '+1 {rm} +1 {food}', { gain: { rm: 1, food: 1 } }, 0.9),
  S('Wool Trade', 'wool_trade', '−2 {rm} → +1 {lux} +1 {fp}', { pay: { rm: 2 }, gain: { lux: 1 }, favor: 1 }, 0.4));
x('guilds', 'bees_herbs', { food: 1, lux: 1 },
  S('Beekeepers', 'beekeepers', '+1 {food} +1 {card}', { gain: { food: 1 }, draw: 1 }, 1.0),
  S('Herbalists', 'herbalists', '+1 {lux} +1 {card}', { gain: { lux: 1 }, draw: 1 }, 1.0));

// ------------------------------------------------------------ Scholars & Scribes
x('scholars', 'aqueduct_bathhouse', { stone: 1, food: 1 },
  S('Aqueduct', 'aqueduct', '+2 {card}', { draw: 2 }, 1.1),
  S('Bathhouse', 'bathhouse', '−1 {stone} −1 {food} → +1 {fp} +1 {card}', { pay: { stone: 1, food: 1 }, favor: 1, draw: 1 }, 0.45));
x('scholars', 'fleet_harbor', { lux: 1, ore: 1 },
  S('Merchant Fleet', 'merchant_fleet', '+3 {card}, then put 2 back on your deck', { draw: 3, then: { topdeck: 2 } }, 0.7),
  S('Harbor', 'harbor', '+1 {lux} +1 {food}', { gain: { lux: 1, food: 1 } }, 0.9));
x('scholars', 'hermitage_school', { food: 1, stone: 1 },
  S('Hermitage', 'hermitage', 'Your last card in hand: +2 {fp}', { ifLast: { favor: 2 } }, 0.8),
  S('Cathedral School', 'cathedral_school', '+2 {card}, then discard 1', { draw: 2, then: { discard: 1 } }, 0.75));
x('scholars', 'library_scriptorium', { gold: 1, rm: 1 },
  S('Royal Library', 'royal_library', 'Draw until you hold 5 cards', { drawTo: 5 }, 0.9),
  S('Scriptorium', 'scriptorium', 'Take a card from your discard pile', { fromDiscard: true }, 0.7));
x('scholars', 'alchemist_forge', { ore: 1, stone: 1 },
  S('Alchemist', 'alchemist', '−1 {any} → +2 of one kind', { payAny: 1, any: 2, anySame: true }, 0.35),
  S('Forge', 'experimental_forge', '−1 {ore} −1 {stone} → gain a Victory card', { pay: { ore: 1, stone: 1 }, gainCard: { group: 'victory' } }, 0.5));
x('scholars', 'astronomer_surveyors', { gold: 1, food: 1 },
  S('Astronomer', 'royal_astronomer', '+3 {card}, then discard 2', { draw: 3, then: { discard: 2 } }, 0.65),
  S('Surveyors', 'surveyors', '+1 {card} +1 {any}', { draw: 1, any: 1 }, 1.05));
x('scholars', 'scholar_academy', { gold: 1, stone: 1 },
  S('Wandering Scholar', 'travelling_scholar', '+2 {card}, then put 1 back on your deck', { draw: 2, then: { topdeck: 1 } }, 0.8),
  S('Academy', 'academy', '−1 {gold} → +1 {fp} +1 {card}', { pay: { gold: 1 }, favor: 1, draw: 1 }, 0.77));

// ------------------------------------------------------------ Lean Times
x('lean', 'hall_monument', { stone: 1, gold: 1, lux: 1 },
  S('Great Hall', 'great_hall', '+2 {card} +1 {any}', { draw: 2, any: 1 }, 1.5),
  S('Royal Monument', 'royal_monument', '−1 {stone} −1 {gold} → +3 {fp}; set this card aside', { pay: { stone: 1, gold: 1 }, favor: 3, setAside: true }, 2.0, { once: true }),
  { needs: 'Worker' });
x('lean', 'lenders_bank', { gold: 1, food: 1 },
  S('Money Lenders', 'money_lenders', '+3 {gold}; remove this card', { gain: { gold: 3 }, setAside: true }, 1.2, { once: true }),
  S('Banking House', 'banking_house', '−3 {gold} → +2 {fp} +1 {card}', { pay: { gold: 3 }, favor: 2, draw: 1 }, 0.6));
x('lean', 'fields_rotation', { food: 1, stone: 1 },
  S('Three Fields', 'three_field_system', 'Remove a Resource card in hand: +2 {any}', { trash: { n: 1, min: 1, group: 'resource' }, any: 2 }, 0.9),
  S('Crop Rotation', 'crop_rotation', 'Discard any cards, draw as many', { cycle: true }, 0.5));
x('lean', 'pilgrimage_relic', { stone: 1, gold: 1 },
  S('Pilgrimage', 'pilgrimage', '+1 {fp} per Church or Cathedral played', { per: { names: ['Church', 'Cathedral'], favor: 1 } }, 0.8),
  S('Holy Relic', 'holy_relic', '+2 {fp}; set this card aside', { favor: 2, setAside: true }, 2.0, { once: true }),
  { needs: 'Acolyte' });
x('lean', 'priory_brewery', { stone: 1, food: 1 },
  S('Priory', 'priory', 'Remove up to 2 cards in hand', { trash: { n: 2, min: 0 } }, 0.6),
  S('Abbey Brewery', 'abbey_brewery', '+1 {food} +1 {lux}', { gain: { food: 1, lux: 1 } }, 0.9));
x('lean', 'tithes_indulgences', { gold: 1, lux: 1 },
  S('Tithes', 'tithes', '+1 {gold} per Acolyte or Scholar played', { per: { names: ['Acolyte', 'Scholar'], gain: 'gold' } }, 0.6),
  S('Indulgences', 'indulgences', '−2 {gold} → +1 {fp}; remove a card in hand', { pay: { gold: 2 }, favor: 1, trash: { n: 1, min: 0 } }, 0.5));
x('lean', 'favorite_court', { gold: 1, ore: 1 },
  S('Court Favorite', 'court_favorite', '+2 {fp}; remove this card', { favor: 2, setAside: true }, 2.0, { once: true }),
  S('Favor of the Court', 'favor_of_the_court', '+1 {card} +1 {any}', { draw: 1, any: 1 }, 1.05, { short: 'Court Favor' }));

// ------------------------------------------------------------ Pageantry
x('pageantry', 'highway_tolls', { gold: 1, stone: 1 },
  S("King's Highway", 'king_s_highway', 'Lets you buy any card that needs a person', { unlock: '*' }, 0.5),
  S('Toll Roads', 'toll_roads', '+1 {gold} per 2 Resource cards played', { per: { count: 'resourcePlayed', div: 2, gain: 'gold' } }, 0.6));
x('pageantry', 'captains_college', { ore: 1, gold: 1 },
  S('Veteran Captains', 'veteran_captains', '+1 {ore} +1 {card}', { gain: { ore: 1 }, draw: 1 }, 1.0, { short: 'Captains' }),
  S('War College', 'war_college', '+1 {fp} per Knights played', { per: { names: ['Knights'], favor: 1 } }, 0.5),
  { needs: 'Noble' });
x('pageantry', 'tournament_triumph', { food: 1, ore: 1, gold: 1 },
  S('Tournament', 'royal_tournament', '+1 {fp} per different Victory card played', { per: { count: 'victoryDistinct', favor: 1 } }, 1.0),
  S('Triumph', 'victory_triumph', '−1 {ore} −1 {gold} → +2 {fp}', { pay: { ore: 1, gold: 1 }, favor: 2 }, 0.77),
  { needs: 'Noble' });
x('pageantry', 'crusade_order', { ore: 1, lux: 1 },
  S('Crusade', 'crusade', '−1 {ore} −1 {food} → +1 {fp} +1 {card}', { pay: { ore: 1, food: 1 }, favor: 1, draw: 1 }, 0.45),
  S('Holy Order', 'holy_order', '+1 {fp} per Church or Cathedral played', { per: { names: ['Church', 'Cathedral'], favor: 1 } }, 0.8));
x('pageantry', 'festival_feast', { food: 1, gold: 1 },
  S('Harvest Festival', 'harvest_festival', '+1 {food} per Resource card in hand', { per: { count: 'resourceInHand', gain: 'food' } }, 0.6, { short: 'Festival' }),
  S('Royal Feast', 'royal_feast', '−2 {food} −1 {gold} → +3 {fp}', { pay: { food: 2, gold: 1 }, favor: 3 }, 1.15));
x('pageantry', 'shrines_bells', { stone: 1, rm: 1 },
  S('Wayside Shrines', 'wayside_shrines', '+1 {card}', { draw: 1, unlock: 'church_cathedral' }, 0.75, { short: 'Shrines' }),
  S('Church Bells', 'church_bells', 'Churches draw 1 more this turn', { bonusDraw: { Church: 1 } }, 0.4),
  { needs: 'Acolyte' });
x('pageantry', 'press_chroniclers', { gold: 1, lux: 1, stone: 1 },
  S('Printing Press', 'printing_press', '+2 {card}; Scholars cost no {gold} this turn', { draw: 2, freeSide: 'Scholar' }, 1.3, { short: 'Press' }),
  S('Chroniclers', 'chroniclers', '+1 {fp} per 4 cards played this turn', { per: { count: 'played', div: 4, favor: 1 } }, 1.2));
x('pageantry', 'taxes_tribute', { lux: 1, food: 1 },
  S('Tax Collectors', 'tax_collectors', '+1 {gold} per Victory card played', { per: { count: 'victoryPlayed', gain: 'gold' } }, 0.6),
  S('Golden Tribute', 'golden_tribute', '−2 {gold} −1 {lux} → +3 {fp}', { pay: { gold: 2, lux: 1 }, favor: 3 }, 1.15));
x('pageantry', 'minstrels_troubadours', { lux: 1, rm: 1 },
  S('Minstrels', 'minstrels', '+1 {card}; +1 {fp} if you played 3 different people', { draw: 1, per: { count: 'peopleDistinct', min: 3, favor: 1 } }, 0.8),
  S('Troubadours', 'troubadours', '+1 {lux} +1 {card}', { gain: { lux: 1 }, draw: 1 }, 1.0));

// ------------------------------------------------------------ Feuds
x('feuds', 'keep_walls', { stone: 1, ore: 1 },
  S('Castle Keep', 'castle_keep', '+1 {ore}; attacks miss you until your turn', { gain: { ore: 1 }, protect: true }, 0.55),
  S('Town Walls', 'town_walls', '+1 {stone} +1 {card}', { gain: { stone: 1 }, draw: 1 }, 1.0));
x('feuds', 'raid_mercenaries', { food: 1, ore: 1 },
  S('Border Raid', 'border_raid', '+1 {gold}; each rival discards a card at random', { gain: { gold: 1 }, attack: { discardRandom: 1 } }, 0.8),
  S('Mercenaries', 'mercenary_company', '−2 {gold} → +2 {fp}', { pay: { gold: 2 }, favor: 2 }, 0.77),
  { needs: 'Noble' });
x('feuds', 'smugglers_embargo', { gold: 1, lux: 1 },
  S('Smugglers', 'smugglers', '+1 {any} +1 {card}', { any: 1, draw: 1 }, 1.05),
  S('Trade Embargo', 'trade_embargo', 'Rivals’ Merchants and Towns do nothing next turn', { attack: { embargo: true } }, 0.3, { short: 'Embargo' }));
x('feuds', 'excommunication_revival', { gold: 1, stone: 1 },
  S('Excommunication', 'excommunication', 'Rivals’ Cathedrals give 1 less {fp} next turn', { attack: { cathedralMinus: 1 } }, 0.5, { short: 'Excommunicate' }),
  S('Great Revival', 'great_revival', 'Shuffle your discard pile into your deck; +2 {card}', { reshuffle: true, draw: 2 }, 1.0));
x('feuds', 'wedding_gift', { lux: 2 },
  S('Royal Wedding', 'royal_wedding', '+2 {card}; each rival +1 {card}', { draw: 2, rivalsDraw: 1 }, 0.9),
  S('Gift to the Queen', 'gift_to_the_queen', '−2 {lux} → +2 {fp}', { pay: { lux: 2 }, favor: 2 }, 0.77, { short: 'Queen’s Gift' }),
  { needs: 'Noble' });
x('feuds', 'peace_protection', { lux: 1, gold: 1 },
  S("King's Peace", 'king_s_peace', '+1 {card}; attacks miss you until your turn', { draw: 1, protect: true }, 0.7),
  S('Protection', 'royal_protection', '+1 {any} +1 {card}', { any: 1, draw: 1 }, 1.05));

// ------------------------------------------------------------ Royal Works
x('works', 'fortress_garrison', { ore: 2, stone: 1 },
  S('Fortress', 'fortress', '+2 {fp} at the end of the game. Does nothing when played', {}, 0),
  S('Royal Garrison', 'royal_garrison', '−2 {ore} → +3 {fp}', { pay: { ore: 2 }, favor: 3 }, 1.47, { short: 'Garrison' }),
  { needs: 'Noble', endFavor: 2 });
x('works', 'march_conscription', { food: 1, ore: 1 },
  S('Forced March', 'forced_march', 'Play a Soldiers or Knights you played again', { replay: { names: ['Soldiers', 'Knights'] } }, 0.5),
  S('Conscription', 'conscription', 'Gain a Soldiers/Knights, free', { gainCard: { ids: ['soldiers_knights'] } }, 0.5));
x('works', 'warehouses_marketday', { rm: 1, food: 1 },
  S('Warehouses', 'warehouses', 'Keep up to 2 resources for your next turn', { keep: 2 }, 0.5),
  S('Market Day', 'market_day', 'Your next buy costs 1 less', { discount: 1 }, 0.45));
x('works', 'architect_coin', { lux: 1, stone: 1, gold: 1 },
  S('Royal Architect', 'royal_architect', 'Play a card you played again, other side up', { replay: { flip: true } }, 1.2, { short: 'Architect' }),
  S('Master of Coin', 'master_of_coin', 'Your next buy costs 1 less', { discount: 1 }, 0.45));

export const EXPANSION_CARDS = list;
export const EXPANSION_IDS = list.map((d) => d.id);
