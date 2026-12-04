// Brainstorm: possible Flip cards drawn from the original Dueling Dukes deck.
// Not part of the game. Each idea pairs two original cards on one split card.
import { installSprite, svgUse } from '../../js/ui/icons.js';
import { SETS, EXPANSION_CARDS } from '../js/expansions.js';

// rule: '' = works with today's rules; otherwise the new rule it needs (see RULES below)
// mock: show a mock-up with art
const IDEAS = [
  // ---------------------------------------------------------------- Building
  { fam: 'Building', cost: { food: 1, rm: 1 }, mock: true,
    a: { name: 'Stone Quarry', art: 'stone_quarry', text: '+2 {stone}' },
    b: { name: "Masons' Guild", art: 'masons_guild', text: '−2 {stone} → +2 {fp}' },
    from: 'Stone Quarry, Masons’ Guild', adds: 'A second Stone engine that feeds Artisans and itself. A double-resource card.', rule: '', watch: 'Two of these on a turn is 2 Favor for no draw; fine at this cost.' },
  { fam: 'Building', cost: { stone: 1, rm: 1 }, mock: true,
    a: { name: 'Watermill', art: 'watermill', text: '+1 {gold} +1 {food}' },
    b: { name: 'Windmill', art: 'windmill', text: '+1 {any} +1 {card}' },
    from: 'Watermill, Windmill', adds: 'An upgrade over a resource card: either side is strictly better. Gives the lean-deck player something to buy.', rule: '', watch: 'Pure value: could crowd out the basic resource cards.' },
  { fam: 'Building', cost: { gold: 1, lux: 1 }, mock: true,
    a: { name: 'Market Hall', art: 'market_hall', text: '−1 {any} → +2 {any}' },
    b: { name: 'Grand Bazaar', art: 'grand_bazaar', text: '−3 {any} → +2 {fp}' },
    from: 'Market Hall, Grand Bazaar', adds: 'Lets any surplus turn into Favor, so odd hands still score. Converts the Merchant’s 2-for-2 into growth.', rule: '', watch: 'Bazaar may be the new Cathedral if 3 resources come too easily.' },
  { fam: 'Building', cost: { stone: 1, gold: 1, lux: 1 }, mock: true, needs: 'Worker',
    a: { name: 'Great Hall', art: 'great_hall', text: '+2 {card} +1 {any}' },
    b: { name: 'Royal Monument', art: 'royal_monument', text: '−1 {stone} −1 {gold} → set this card aside for good: +3 {fp}' },
    from: 'Great Hall, Royal Monument', adds: 'Scoring that also thins your deck: the card leaves for good. A big three-resource card for the late game.', rule: 'Set aside', watch: 'Removing it is a second reward on top of the Favor; may want +2 instead of +3.' },
  { fam: 'Building', cost: { gold: 1, stone: 1 },
    a: { name: "King's Highway", art: 'king_s_highway', text: 'Unlocks any Victory card' },
    b: { name: 'Toll Roads', art: 'toll_roads', text: '+1 {gold} for every 2 Resource cards played this turn' },
    from: 'King’s Highway, Toll Roads', adds: 'A wild unlock so a missing Noble, Worker or Acolyte no longer blocks a buy.', rule: '', watch: 'Weakens the people cards’ unlock role a little.' },
  { fam: 'Building', cost: { stone: 1, food: 1 },
    a: { name: 'Aqueduct', art: 'aqueduct', text: '+2 {card}' },
    b: { name: 'Bathhouse', art: 'bathhouse', text: '−1 {stone} −1 {food} → +1 {fp} +1 {card}' },
    from: 'Aqueduct, Bathhouse', adds: 'Cheap draw on one side, a self-replacing scorer on the other.', rule: '', watch: '' },
  { fam: 'Building', cost: { stone: 1, ore: 1 },
    a: { name: 'Castle Keep', art: 'castle_keep', text: '+1 {ore}. Rivals’ cards cannot hurt you until your next turn' },
    b: { name: 'Town Walls', art: 'town_walls', text: '+1 {stone} +1 {card}' },
    from: 'Castle Keep, Town Walls', adds: 'The answer card if attacks come in.', rule: 'Attacks', watch: 'Only needed if the raid cards are in the game.' },

  // ---------------------------------------------------------------- Military
  { fam: 'Military', cost: { food: 1, ore: 1 }, mock: true, needs: 'Noble',
    a: { name: 'Border Raid', art: 'border_raid', text: '+1 {gold}. Each rival discards 1 card at the start of their next turn' },
    b: { name: 'Mercenary Company', art: 'mercenary_company', text: '−2 {gold} → +2 {fp}' },
    from: 'Border Raid, Mercenary Company', adds: 'Interaction: slows the leader’s next turn. Soldiers’ Gold now has a scoring outlet.', rule: 'Attacks', watch: 'Stacked raids could leave a rival with a 2-card hand; cap at 1 discard per turn.' },
  { fam: 'Military', cost: { ore: 1, gold: 1 }, needs: 'Noble',
    a: { name: 'Veteran Captains', art: 'veteran_captains', text: '+1 {ore} +1 {card}' },
    b: { name: 'War College', art: 'war_college', text: '+1 {fp} for each Knights played this turn' },
    from: 'Veteran Captains, War College', adds: 'Makes a Knights deck a real strategy (Knights score 2% of Favor today).', rule: 'Count', watch: '' },
  { fam: 'Military', cost: { food: 1, ore: 1, gold: 1 }, mock: true, needs: 'Noble',
    a: { name: 'Royal Tournament', art: 'royal_tournament', text: '+1 {fp} for each different Victory card played this turn' },
    b: { name: 'Victory Triumph', art: 'victory_triumph', text: '−1 {ore} −1 {gold} → +2 {fp}' },
    from: 'Royal Tournament, Victory Triumph', adds: 'Rewards mixing Soldiers, Towns and Churches in one turn, the opposite of a single-card engine.', rule: 'Count', watch: 'Up to +3 for one card; check with the bot.' },
  { fam: 'Military', cost: { ore: 2, stone: 1 }, needs: 'Knights',
    a: { name: 'Fortress', art: 'fortress', text: '+2 {fp} at the end of the game. Does nothing in your hand' },
    b: { name: 'Royal Garrison', art: 'royal_garrison', text: '−2 {ore} → +3 {fp}' },
    from: 'Fortress, Royal Garrison', adds: 'A Dominion-style victory card: points that clog your hand. Pushes against the lean deck.', rule: 'End-game Favor', watch: 'Flip has no dead cards yet; may feel bad. Try in long (25-30 Favor) games.' },
  { fam: 'Military', cost: { ore: 1, lux: 1 },
    a: { name: 'Crusade', art: 'crusade', text: '−1 {ore} −1 {food} → +1 {fp} +1 {card}' },
    b: { name: 'Holy Order', art: 'holy_order', text: '+1 {fp} for each Church or Cathedral played this turn' },
    from: 'Crusade, Holy Order', adds: 'Bridges Knights and Faith decks.', rule: 'Count', watch: 'Holy Order boosts the already-dominant Cathedral deck.' },
  { fam: 'Military', cost: { food: 1, ore: 1 },
    a: { name: 'Forced March', art: 'forced_march', text: 'Replay a Soldiers or Knights you played this turn' },
    b: { name: 'Conscription', art: 'conscription', text: 'Gain a Soldiers/Knights to your discard pile, no unlock needed' },
    from: 'Forced March, Conscription', adds: 'Grows or doubles a military deck.', rule: 'Replay', watch: '' },

  // ---------------------------------------------------------------- Trade
  { fam: 'Trade', cost: { lux: 1, rm: 1 }, mock: true,
    a: { name: 'Caravanserai', art: 'caravanserai', text: '+1 {lux} +1 {gold}' },
    b: { name: 'Silk Road Charter', art: 'silk_road_charter', text: '−2 {lux} → +2 {fp}' },
    from: 'Caravanserai, Silk Road Charter', adds: 'Gives the Noble’s 2 Luxuries a scoring use besides buying.', rule: '', watch: 'Noble + Silk Road = 2 Favor from two cards: about Cathedral’s rate.' },
  { fam: 'Trade', cost: { gold: 1, food: 1 },
    a: { name: 'Money Lenders', art: 'money_lenders', text: '+3 {gold}. Then remove this card from the game' },
    b: { name: 'Banking House', art: 'banking_house', text: '−3 {gold} → +2 {fp} +1 {card}' },
    from: 'Money Lenders, Banking House', adds: 'A one-shot boost that thins itself out.', rule: 'Set aside', watch: '' },
  { fam: 'Trade', cost: { gold: 1, lux: 1 }, mock: true,
    a: { name: 'Smugglers', art: 'smugglers', text: '+1 {any} +1 {card}' },
    b: { name: 'Trade Embargo', art: 'trade_embargo', text: 'Each rival’s next Merchant or Town does nothing' },
    from: 'Smugglers, Trade Embargo', adds: 'A cheap cantrip with a targeted spoiler on the back.', rule: 'Attacks', watch: 'Embargo needs a reminder marker.' },
  { fam: 'Trade', cost: { rm: 1, food: 1 },
    a: { name: 'Warehouses', art: 'warehouses', text: 'Keep up to 2 resources until your next turn' },
    b: { name: 'Market Day', art: 'market_day', text: 'The next card you buy this turn costs 1 less' },
    from: 'Warehouses, Market Day', adds: 'Lets a bad hand save up for a good one.', rule: 'Keep', watch: 'Saved resources need tracking on screen.' },
  { fam: 'Trade', cost: { lux: 1, ore: 1 },
    a: { name: 'Merchant Fleet', art: 'merchant_fleet', text: 'Look at your top 3 cards; take 1 into your hand' },
    b: { name: 'Harbor', art: 'harbor', text: '+1 {lux} +1 {food}' },
    from: 'Merchant Fleet, Harbor', adds: 'Choice-rich draw: picks the missing piece of a combo.', rule: '', watch: '' },
  { fam: 'Trade', cost: { gold: 1, lux: 1 },
    a: { name: 'Goldsmiths', art: 'goldsmiths', text: '−1 {gold} → +2 {lux}' },
    b: { name: 'Jewelers', art: 'jewelers', text: '−2 {lux} → +1 {fp} +1 {card}' },
    from: 'Goldsmiths, Jewelers', adds: 'A small Luxury chain.', rule: '', watch: '' },

  // ---------------------------------------------------------------- Farming
  { fam: 'Farming', cost: { rm: 1, gold: 1 },
    a: { name: 'Fertile Fields', art: 'fertile_fields', text: '+2 {food}' },
    b: { name: 'Orchards', art: 'orchards', text: '+1 {food} +1 {lux}' },
    from: 'Fertile Fields, Orchards', adds: 'Better Food for City players.', rule: '', watch: '' },
  { fam: 'Farming', cost: { food: 1, gold: 1 }, mock: true,
    a: { name: 'Harvest Festival', art: 'harvest_festival', text: '+1 {food} for each Resource card in your hand (show them)' },
    b: { name: 'Royal Feast', art: 'royal_feast', text: '−2 {food} −1 {gold} → +3 {fp}' },
    from: 'Harvest Festival, Royal Feast', adds: 'A Food-fuelled scorer: a second City-like path.', rule: '', watch: 'Same rate as City +3, which was too strong; maybe +2 plus a card.' },
  { fam: 'Farming', cost: { food: 1, rm: 1 },
    a: { name: 'Sheep Pastures', art: 'sheep_pastures', text: '+1 {rm} +1 {food}' },
    b: { name: 'Wool Trade', art: 'wool_trade', text: '−2 {rm} → +1 {lux} +1 {fp}' },
    from: 'Sheep Pastures, Wool Trade', adds: 'Raw Materials finally score.', rule: '', watch: '' },
  { fam: 'Farming', cost: { food: 1, stone: 1 }, mock: true,
    a: { name: 'Three-Field System', art: 'three_field_system', text: 'Remove a Resource card in your hand from the game: +2 {any}' },
    b: { name: 'Crop Rotation', art: 'crop_rotation', text: 'Discard any number of cards, draw that many' },
    from: 'Three-Field System, Crop Rotation', adds: 'Deck thinning and hand fixing: the lean-deck tools people want.', rule: 'Remove', watch: 'Thinning compounds; watch game length drop.' },
  { fam: 'Farming', cost: { food: 1, lux: 1 },
    a: { name: 'Beekeepers', art: 'beekeepers', text: '+1 {food} +1 {card}' },
    b: { name: 'Herbalists', art: 'herbalists', text: '+1 {lux} +1 {card}' },
    from: 'Beekeepers, Herbalists', adds: 'A cantrip resource: never a dead card.', rule: '', watch: '' },

  // ---------------------------------------------------------------- Faith
  { fam: 'Faith', cost: { stone: 1, gold: 1 }, mock: true, needs: 'Acolyte',
    a: { name: 'Pilgrimage', art: 'pilgrimage', text: '+1 {fp} for each Church or Cathedral played this turn' },
    b: { name: 'Holy Relic', art: 'holy_relic', text: 'Set this card aside for good: +2 {fp}' },
    from: 'Pilgrimage, Holy Relic', adds: 'A Faith payoff, and a one-time relic that thins.', rule: 'Count, Set aside', watch: 'Feeds the Cathedral deck; pair with Excommunication.' },
  { fam: 'Faith', cost: { stone: 1, food: 1 }, mock: true,
    a: { name: 'Priory', art: 'priory', text: 'Remove up to 2 cards in your hand from the game' },
    b: { name: 'Abbey Brewery', art: 'abbey_brewery', text: '+1 {food} +1 {lux}' },
    from: 'Priory, Abbey Brewery', adds: 'The pure thinning card (Dominion’s Chapel). Big for lean decks.', rule: 'Remove', watch: 'Strong in short games only if cheap; this cost is fair.' },
  { fam: 'Faith', cost: { gold: 1, lux: 1 },
    a: { name: 'Tithes', art: 'tithes', text: '+1 {gold} for each Acolyte or Scholar played this turn' },
    b: { name: 'Indulgences', art: 'indulgences', text: '−2 {gold} → +1 {fp}; remove a card in your hand from the game' },
    from: 'Tithes, Indulgences', adds: 'Funds Scholars; buys your way out of junk cards.', rule: 'Count, Remove', watch: '' },
  { fam: 'Faith', cost: { stone: 1, rm: 1 }, needs: 'Acolyte',
    a: { name: 'Wayside Shrines', art: 'wayside_shrines', text: '+1 {card}. Unlocks Church/Cathedral' },
    b: { name: 'Church Bells', art: 'church_bells', text: 'Each Church you play this turn draws 1 more card' },
    from: 'Wayside Shrines, Church Bells', adds: 'A stronger Acolyte and a draw engine.', rule: '', watch: '' },
  { fam: 'Faith', cost: { gold: 1, stone: 1 }, mock: true,
    a: { name: 'Excommunication', art: 'excommunication', text: 'Choose a rival: their Cathedrals give 1 less {fp} on their next turn' },
    b: { name: 'Great Revival', art: 'great_revival', text: 'Shuffle your discard pile into your draw pile, then +2 {card}' },
    from: 'Excommunication, Great Revival', adds: 'A direct check on the Cathedral rush, which makes 80% of Favor today.', rule: 'Attacks', watch: 'Only works if people see the Cathedral player coming.' },
  { fam: 'Faith', cost: { food: 1, stone: 1 }, mock: true,
    a: { name: 'Hermitage', art: 'hermitage', text: 'If this is the last card in your hand: +2 {fp}' },
    b: { name: 'Cathedral School', art: 'cathedral_school', text: '+2 {card}, then discard 1' },
    from: 'Hermitage, Cathedral School', adds: 'Hermitage rewards playing your whole hand, the “action packed” turn.', rule: '', watch: 'Easy to time with big draw turns; maybe +1.' },

  // ---------------------------------------------------------------- Scholar
  { fam: 'Scholar', cost: { gold: 1, rm: 1 }, mock: true,
    a: { name: 'Royal Library', art: 'royal_library', text: 'Draw until you have 5 cards in hand' },
    b: { name: 'Scriptorium', art: 'scriptorium', text: 'Take a card from your discard pile into your hand' },
    from: 'Royal Library, Scriptorium', adds: 'Refills late in a turn; Scriptorium replays your best card.', rule: '', watch: 'Library after a big turn is +4 or +5 cards.' },
  { fam: 'Scholar', cost: { ore: 1, stone: 1 },
    a: { name: 'Alchemist', art: 'alchemist', text: '−1 {any} → +2 of one kind' },
    b: { name: 'Experimental Forge', art: 'experimental_forge', text: '−1 {ore} −1 {stone} → gain any Victory card to your discard pile' },
    from: 'Alchemist, Experimental Forge', adds: 'Buys a Victory card without the people unlock.', rule: '', watch: '' },
  { fam: 'Scholar', cost: { gold: 1, lux: 1, stone: 1 }, mock: true,
    a: { name: 'Printing Press', art: 'printing_press', text: '+2 {card}. Your Scholars need no Gold this turn' },
    b: { name: 'Chroniclers', art: 'chroniclers', text: '+1 {fp} for every 4 cards you have played this turn' },
    from: 'Printing Press, Chroniclers', adds: 'Pays off long turns directly. People play about 10 cards a turn: 2-3 Favor.', rule: 'Count', watch: 'Play it last; strong with Scholars.' },
  { fam: 'Scholar', cost: { gold: 1, food: 1 },
    a: { name: 'Royal Astronomer', art: 'royal_astronomer', text: 'Look at your top 3 cards; discard any, put the rest back' },
    b: { name: 'Surveyors', art: 'surveyors', text: '+1 {card} +1 {any}' },
    from: 'Royal Astronomer, Surveyors', adds: 'Deck control for planners.', rule: '', watch: '' },
  { fam: 'Scholar', cost: { gold: 1, stone: 1 },
    a: { name: 'Travelling Scholar', art: 'travelling_scholar', text: '+2 {card}; put a card from your hand on top of your draw pile' },
    b: { name: 'Academy', art: 'academy', text: '−1 {gold} → +1 {fp} +1 {card}' },
    from: 'Travelling Scholar, Academy', adds: 'Sets up next turn’s hand.', rule: '', watch: '' },

  // ---------------------------------------------------------------- Court
  { fam: 'Court', cost: { lux: 1, stone: 1, gold: 1 }, mock: true,
    a: { name: 'Royal Architect', art: 'royal_architect', text: 'Play a card you already played this turn again, other side up' },
    b: { name: 'Master of Coin', art: 'master_of_coin', text: 'The next card you buy this turn costs 1 less' },
    from: 'Royal Architect, Master of Coin', adds: 'The most “Flip” card: uses both sides of one card in a turn.', rule: 'Replay', watch: 'Architect + Cathedral or City is a big swing; cost 3 is deliberate.' },
  { fam: 'Court', cost: { lux: 1, food: 1 },
    a: { name: 'Tax Collectors', art: 'tax_collectors', text: '+1 {gold} for each Victory card played this turn' },
    b: { name: 'Golden Tribute', art: 'golden_tribute', text: '−2 {gold} −1 {lux} → +3 {fp}' },
    from: 'Tax Collectors, Golden Tribute', adds: 'Gold engine for Victory-heavy hands.', rule: 'Count', watch: '' },
  { fam: 'Court', cost: { lux: 2 }, mock: true, needs: 'Noble',
    a: { name: 'Royal Wedding', art: 'royal_wedding', text: '+2 {card}; each rival +1 {card}' },
    b: { name: 'Gift to the Queen', art: 'gift_to_the_queen', text: '−2 {lux} → +2 {fp}' },
    from: 'Royal Wedding, Gift to the Queen', adds: 'A friendly table card, and a Luxury scorer.', rule: 'Attacks (helpful)', watch: '' },
  { fam: 'Court', cost: { lux: 1, gold: 1 },
    a: { name: "King's Peace", art: 'king_s_peace', text: '+1 {card}. Rivals’ cards cannot hurt you until your next turn' },
    b: { name: 'Royal Protection', art: 'royal_protection', text: '+1 {any} +1 {card}' },
    from: 'King’s Peace, Royal Protection', adds: 'Defence against attacks.', rule: 'Attacks', watch: '' },
  { fam: 'Court', cost: { gold: 1, ore: 1 }, mock: true,
    a: { name: 'Court Favorite', art: 'court_favorite', text: '+2 {fp}. Then remove this card from the game' },
    b: { name: 'Favor of the Court', art: 'favor_of_the_court', text: '+1 {card} +1 {any}' },
    from: 'Court Favorite, Favor of the Court', adds: 'A clean one-shot: buy now, cash later, deck stays lean.', rule: 'Set aside', watch: 'Two Favor for two resources is cheap; it costs a buy and a draw.' },
  { fam: 'Court', cost: { lux: 1, rm: 1 },
    a: { name: 'Minstrels', art: 'minstrels', text: '+1 {card}; +1 {fp} if you have played 3 different people sides this turn' },
    b: { name: 'Troubadours', art: 'troubadours', text: '+1 {lux} +1 {card}' },
    from: 'Minstrels, Troubadours', adds: 'Rewards using the people cards on both sides.', rule: 'Count', watch: '' },
];

// New rules some ideas need. All small; each could be tried with a few cards.
const RULES = [
  ['Set aside', 'A card leaves your deck for good (in front of you). It thins the deck and can score. Money Lenders, Royal Monument, Holy Relic, Court Favorite.'],
  ['Remove', 'Remove other cards in your hand from the game. Dominion’s trashing: the fastest way to a lean deck. Priory, Three-Field System, Indulgences.'],
  ['Count', 'Favor or resources “for each X played this turn”. Needs no new engine state: the played row is already there. Pilgrimage, War College, Chroniclers.'],
  ['Replay', 'Play a card from your played row again (Royal Architect: with its other side up). The one mechanic only Flip can do.'],
  ['Attacks', 'Effects on rivals’ next turn (discard a card, a weaker Cathedral). Needs a reminder on screen, and defence cards (Castle Keep, King’s Peace).'],
  ['Keep', 'Resources survive to your next turn. Today the pool empties at end of turn.'],
  ['End-game Favor', 'A card worth Favor at the end, which does nothing in hand: classic deck-builder tension. Fortress.'],
];

// Houses from the original game as asymmetric starting powers (one per duke, not in the deck).
const HOUSES = [
  ['House Aurelis', 'The Merchant Princes', 'Your Merchant may trade 2 for 3.'],
  ['House Ferrum', 'Lords of the Deep Mines', 'Start with a Stone/Ore card more; Knights cost no Ore once a turn.'],
  ['House Lapidar', 'The Master Builders', 'The first card you buy each turn costs 1 less (not Stone).'],
  ['House Sanctus', 'Defenders of the Faith', 'Churches and Cathedrals need no Acolyte.'],
  ['House Verdane', 'Keepers of the Green Fields', 'Your first Food each turn is two.'],
  ['House Martel', 'The Iron Banner', 'Soldiers give +1 more Gold.'],
  ['House Sapiens', 'Patrons of Learning', 'Hand size 6 on your first two turns; Scholars draw 1 more once a turn.'],
  ['House Opulus', 'The Gilded Court', 'Each Noble gives 1 more Luxury.'],
  ['House Viator', 'Wardens of the Roads', 'Once a turn, a Town gives you the card into hand and +1 card.'],
  ['House Regalis', 'Friends of the Crown', 'Start with 1 Favor; your first Favor side each turn gives +1.'],
];

// Titles: shared goals, the first duke to reach one claims it for Favor.
const TITLES = [
  ['Patron of the Church', 'Play 3 Churches or Cathedrals in one turn', '+3'],
  ['Lord Mayor', 'Play 2 Cities in one turn', '+3'],
  ['Lord Marshal', 'Play 3 Soldiers or Knights in one turn', '+3'],
  ['Master Builder', 'Own 4 different Victory or Building cards', '+2'],
  ['Royal Favorite', 'Play 12 cards in one turn', '+3'],
  ['Great Landowner', 'Own the most Towns/Cities at the end', '+2'],
];

const FAM_COLOR = { Building: '#8a6a3f', Military: '#9b2d25', Trade: '#2f6f8f', Farming: '#4f7d2b', Faith: '#6d4b9a', Scholar: '#1f7a74', Court: '#a37a12' };
const ICON = { any: 'anyres' };

function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v; else if (k === 'html') el.innerHTML = v;
    else if (k === 'style') el.setAttribute('style', v); else el.setAttribute(k, v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  return el;
}
const ico = (name) => h('span', { class: 'ico', html: svgUse(ICON[name] || name) });
function rich(text) {
  return String(text).split(/\{(\w+)\}/).map((part, i) => (i % 2 ? ico(part) : part)).filter((p) => p !== '');
}
const costEls = (cost) => Object.entries(cost).map(([r, n]) => h('span', { class: 'amt' }, n > 1 ? String(n) : '', ico(r)));

function half(side, which) {
  return h('div', { class: 'mh ' + which },
    h('div', { class: 'art', style: `background-image:url(../art/cards/${side.art}.webp)` }),
    h('div', { class: 'shade' }),
    h('div', { class: 'nm' }, side.name),
    h('div', { class: 'fx' }, rich(side.text)));
}
function mock(idea) {
  return h('figure', { class: 'mock' },
    h('div', { class: 'mc', style: `--fam:${FAM_COLOR[idea.fam]}` },
      half(idea.a, 'a'), half(idea.b, 'b'),
      h('div', { class: 'cut' }),
      h('div', { class: 'banner' }, costEls(idea.cost), idea.needs ? h('span', { class: 'needs' }, '+ ', idea.needs) : null)),
    h('figcaption', {}, h('b', {}, `${idea.a.name} / ${idea.b.name}`), h('span', { class: 'fam', style: `background:${FAM_COLOR[idea.fam]}` }, idea.fam)));
}

installSprite();
// the sets the cards were sorted into for the game (js/expansions.js)
const setsEl = document.getElementById('sets');
for (const set of SETS) {
  const cards = EXPANSION_CARDS.filter((d) => d.set === set.id);
  setsEl.append(h('div', { class: 'set-box' },
    h('h3', {}, set.name, ' ', h('span', { class: 'tag' }, set.rules)),
    h('p', { class: 'small' }, set.blurb),
    h('ul', {}, cards.map((d) => h('li', {}, h('b', {}, d.sides[0].name), ' / ', h('b', {}, d.sides[1].name), d.needsSide ? h('span', { class: 'small' }, ' + ' + d.needsSide) : null)))));
}
const gal = document.getElementById('gallery');
IDEAS.filter((i) => i.mock).forEach((i) => gal.append(mock(i)));

const tb = document.querySelector('#ideas tbody');
for (const i of IDEAS) {
  tb.append(h('tr', {},
    h('td', {}, h('span', { class: 'dot', style: `background:${FAM_COLOR[i.fam]}` }), h('b', {}, i.a.name), ' / ', h('b', {}, i.b.name), h('div', { class: 'small' }, i.fam)),
    h('td', { class: 'nowrap' }, costEls(i.cost), i.needs ? h('div', { class: 'small' }, '+ ' + i.needs) : null),
    h('td', {}, rich(i.a.text)), h('td', {}, rich(i.b.text)),
    h('td', {}, i.adds),
    h('td', {}, i.rule ? h('span', { class: 'tag' }, i.rule) : h('span', { class: 'ok' }, 'today’s rules')),
    h('td', { class: 'small' }, i.watch || '—')));
}
document.getElementById('count').textContent = IDEAS.length;
document.getElementById('todays').textContent = IDEAS.filter((i) => !i.rule).length;

const rl = document.getElementById('rules');
for (const [n, t] of RULES) rl.append(h('li', {}, h('b', {}, n), ': ', t, ' ', h('span', { class: 'small' }, `(${IDEAS.filter((i) => i.rule.includes(n)).length} ideas)`)));
const hb = document.querySelector('#houses tbody');
for (const [n, m, t] of HOUSES) hb.append(h('tr', {}, h('td', {}, h('b', {}, n), h('div', { class: 'small' }, m)), h('td', {}, t)));
const ttb = document.querySelector('#titles tbody');
for (const [n, g, f] of TITLES) ttb.append(h('tr', {}, h('td', {}, h('b', {}, n)), h('td', {}, g), h('td', { class: 'nowrap' }, f, ' ', ico('fp'))));
