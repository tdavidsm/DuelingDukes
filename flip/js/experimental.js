// Experimental rules for Dueling Dukes: Flip: changes to the base cards to try out in real
// games before adopting them. Choose them on the title screen; a game keeps the ones it began
// with (state.rules), and its record notes them.
//
// Each changes one side of one base card (cardText: the rule as printed, when it is not a plain one). Rules with the same `slot` change the same side,
// so only one of them can be on at a time. `tested` is what the computer tests found
// (flip/README.md, `node flip/test/victory-even.mjs`).

export const EXPERIMENTAL = [
  {
    id: 'knights1to2', slot: 'knights', card: 'soldiers_knights', side: 1,
    name: 'Stronger Knights', text: 'Knights: −1 Ore → +2 Favor (instead of +1)',
    fx: { pay: { ore: 1 }, favor: 2 },
    tested: 'Knights-first computer wins 48% (31% now). With the Cathedral at discard 3, Knights 58%, Cathedral 64%, City 28%.',
  },
  {
    id: 'knights2to2', slot: 'knights', card: 'soldiers_knights', side: 1,
    name: 'Double Knights', text: 'Knights: −2 Ore → +2 Favor',
    fx: { pay: { ore: 2 }, favor: 2 },
    tested: 'No change from today (Knights-first computer still wins 31%).',
  },
  {
    id: 'knightsArmy', slot: 'knights', card: 'soldiers_knights', side: 1,
    name: 'Army of Knights', text: 'Knights: −1 Ore → +1 Favor for each Knights played this turn (this one included)',
    fx: { pay: { ore: 1 }, per: { names: ['Knights'], favor: 1 } }, cardText: '−1 {ore} → +1 {fp} per Knights played',
    tested: 'New: not tested yet.',
  },
  {
    id: 'church2', slot: 'church', card: 'church_cathedral', side: 0,
    name: 'Smaller Church', text: 'Church: draw 2 (instead of 3)',
    fx: { draw: 2 },
    tested: 'New: not tested yet.',
  },
  {
    id: 'cath3', slot: 'cathedral', card: 'church_cathedral', side: 1,
    name: 'Costlier Cathedral', text: 'Cathedral: discard 3 other cards → +2 Favor (instead of 2)',
    fx: { discardFor: { n: 3, favor: 2 } },
    tested: 'On its own little change (Cathedral-first computer 74%, from 79%); best together with Stronger Knights.',
  },
  {
    id: 'city3', slot: 'city', card: 'towns_cities', side: 1,
    name: 'Grand City', text: 'City: −1 Gold −1 Food → +3 Favor (instead of +2)',
    fx: { pay: { gold: 1, food: 1 }, favor: 3 },
    tested: 'Not tested yet in this form. City scored 3 before 3 December, when a person won 15 games in a row with Cities.',
  },
];
export const EXPERIMENT = Object.fromEntries(EXPERIMENTAL.map((r) => [r.id, r]));

// Keep the chosen ones that exist, one per slot (the last chosen wins).
export function cleanRules(ids) {
  const bySlot = {};
  for (const id of ids || []) if (EXPERIMENT[id]) bySlot[EXPERIMENT[id].slot] = id;
  return EXPERIMENTAL.map((r) => r.id).filter((id) => Object.values(bySlot).includes(id));
}
