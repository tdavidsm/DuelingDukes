# Dueling Dukes: Flip

A second card variant. Every card has two sides, cut by a 45-degree line: when you play a card you
choose which side is up, and it stays that way. There are no phases: play and buy in any order. Favor
is scored by what you play, and the first duke to the target ends the game.

Play it at `…/DuelingDukes/flip/`. Two to four dukes on one device (solo against computer dukes, or
pass-and-play). Every card is at `flip/gallery.html`. The full rules are in the game.

## Expansion sets (4 December)

The 41 cards from the brainstorm (`flip/ideas.html`) are in the game as six themed sets, in
`js/expansions.js`. None is in a game unless chosen: on the title screen, **Expansion cards → Choose…**
picks whole sets or single cards, and can deal 4–10 of the chosen ones at random for each game. Each card
chosen adds a pile of 10 (15 with three or four dukes). The base game is unchanged: seeded games give the
same result as before (`node flip/test/same-base.mjs`).

| Set | New rules | Cards |
| --- | --- | --- |
| Guilds & Markets | none | Stone Quarry/Masons' Guild, Watermill/Windmill, Market Hall/Grand Bazaar, Caravanserai/Silk Road, Goldsmiths/Jewelers, Fertile Fields/Orchards, Sheep Pastures/Wool Trade, Beekeepers/Herbalists |
| Scholars & Scribes | look, sift, dig back | Aqueduct/Bathhouse, Merchant Fleet/Harbor, Hermitage/Cathedral School, Royal Library/Scriptorium, Alchemist/Forge, Astronomer/Surveyors, Wandering Scholar/Academy |
| Lean Times | remove, set aside | Great Hall/Royal Monument, Money Lenders/Banking House, Three Fields/Crop Rotation, Pilgrimage/Holy Relic, Priory/Abbey Brewery, Tithes/Indulgences, Court Favorite/Favor of the Court |
| Pageantry | per card played | King's Highway/Toll Roads, Veteran Captains/War College, Tournament/Triumph, Crusade/Holy Order, Harvest Festival/Royal Feast, Wayside Shrines/Church Bells, Printing Press/Chroniclers, Tax Collectors/Golden Tribute, Minstrels/Troubadours |
| Feuds | attacks, protection | Castle Keep/Town Walls, Border Raid/Mercenaries, Smugglers/Trade Embargo, Excommunication/Great Revival, Royal Wedding/Gift to the Queen, King's Peace/Protection |
| Royal Works | replay, keep, discount, end-game Favor | Fortress/Royal Garrison, Forced March/Conscription, Warehouses/Market Day, Royal Architect/Master of Coin |

Each side carries `v`, what the computer counts it as worth per play in Favor; these are first guesses to
tune as the cards are played. Tests: `node flip/test/expansions-each.mjs` plays every side with every
choice the computer tries; `node flip/test/expansions-sim.mjs [games] [sets]` plays computer games with
random expansion cards and counts what gets bought and played.

## Print sheets

`flip/print.html` lays out cards 3 × 3 on Letter or A4 at 58 × 87 mm (2:3, so the cut stays at 45°), with
cut marks and a card back on every other page, mirrored for long-edge duplex printing. It has the base
cards (the full supply plus a starting deck per duke), the five score cards (0/1, 2/3, 4/5, 6/7, 8/9) and
backs only. Options: 6 or 7 cards a page (the seventh lies sideways under the six) for printers that cannot print near the top edge, and a plain set of 12 of each card (enough for two dukes). Ready-made PDFs are in `flip/print/`, each page one 300 dpi picture so any printer can print it (`node flip/test/print-assets.cjs` remakes them).

## Experimental rules (8 December)

Changes to the base cards to try out before adopting them, in `js/experimental.js`. On the title screen,
**Experimental rules → Choose…** turns them on for the next game. The cards, the rules screen and the computer dukes
all follow them; a resumed game keeps the rules it began with; records note them (`experimental`). Rules on the same
card replace each other. To add one, add an entry there; `node flip/test/victory-even.mjs <ids joined with +>` tests
any combination.

New on 9 December: **Army of Knights** (Knights: −1 Ore → +1 Favor for each Knights played this turn, this one
included, so a third Knights in a turn scores 3) and **Smaller Church** (Church draws 2 instead of 3). Neither is tested yet.

## Trying to make the computer stronger (9 December)

`node flip/test/bot-vs-bot.mjs <old js folder> [games] [rules] [sets]` plays a changed computer against a saved copy,
seats swapped (`SEED`, `SMART`, `ROLLOUTS_NEW`, `BIAS_NEW` env vars vary the run). Two copies of the same computer win
anywhere from 39% to 69% of 50-game runs, so only a large, repeated gap means anything.

| Change | New computer wins |
| --- | --- |
| Merchant/Worker plans: trade toward what the cards in hand (City, Knights, Scholar, Artisan) or the best buys still lack, paying with what no plan needs | 50% over 200 games |
| Look ahead one turn (play out my next turn from the reshuffled deck, half weight) | 44–52% |
| Prefer drawing early (draws and per-card sides first while the deck has cards) | 27% (worse) |
| Three times the rollouts (18 instead of 6) | 53% over 40 games |
| Buy like the person in the records (more Church/Knights, fewer Merchants) | 35% base; 47% with Stronger Knights + Costlier Cathedral |

None of these beats the plain computer, so all are switched off (`SMART` in `js/bot.js`) and the computer plays exactly
as before. The computer's weakness is in its judgement of each turn (it scores a move by the Favor and card value it
gets this turn, with a greedy finish), not in how far it searches: more search finds the same moves. Better play will
need a different evaluation, such as one learned from games against people, before balance numbers from computer games
can be trusted for close calls.

## Knights and Cathedral variants (8 December, tests only; rules unchanged)

Base game only, `node flip/test/victory-even.mjs [now|knights2] 40 80`: 80 games between two standard computers, and
three specialist computers (each pushing Knights, City or Cathedral) playing each other 40 times per pairing, seats swapped.

| Knights | Favor from (standard games) | Knights specialist | City specialist | Cathedral specialist |
| --- | --- | --- | --- | --- |
| −1 Ore: +1 Favor (now) | Cathedral 81%, Artisan 14%, City 3%, Knights 2% | 31% wins | 41% | 79% |
| −2 Ore: +2 Favor | Cathedral 81%, Artisan 15%, City 3%, Knights 1% | 31% wins | 44% | 75% |
| −1 Ore: +2 Favor | Cathedral 68%, Knights 18%, Artisan 12%, City 3% | 48% wins | 36% | 66% |
| Cathedral discard 3 for +2 (Knights as now) | Cathedral 75%, Artisan 16%, City 6%, Knights 3% | 35% wins | 41% | 74% |
| **−1 Ore: +2 Favor, and Cathedral discard 3 for +2** | **Cathedral 59%, Knights 23%, Artisan 14%, City 4%** | **58% wins** | **28%** | **64%** |

−2 Ore: +2 Favor changes nothing (40 games a pairing is about ±8%): Knights still score one Favor per Ore, and two Ore
at once is harder to gather. −1 Ore: +2 Favor with the Cathedral at discard 3 brings Knights level with Cathedral (7.0
rounds a game); City is then the weak one, though the computer has always played City poorly.

## Game records

Every game is recorded on the device that plays it. The **Records** button downloads them as JSON; see
[`records/README.md`](records/README.md) and `flip/test/analyze.mjs`.

## The cards

Rules of 3 December: Scholar draws 3, Knights −1 Ore, Artisan −1 Stone, City −1 Gold −1 Food for +3, and the
Merchant trades any 2 of your resources for any 2. (The test results further down predate these changes
unless they say otherwise.)

| Card | Cost | One side | Other side |
|---|---|---|---|
| Gold / Food | Gold, Food | +1 Gold | +1 Food |
| Stone / Ore | Stone, Ore | +1 Stone | +1 Ore |
| Raw Materials / Luxuries | Raw Materials, Luxuries | +1 Raw Materials | +1 Luxuries |
| Acolyte / Scholar | Gold, Stone | Draw 1; lets you buy a Church/Cathedral | −1 Gold: draw 3 |
| Worker / Artisan | Food, Raw Materials | +1 resource of your choice; lets you buy a Town/City | −1 Stone: +1 Favor |
| Noble / Merchant | Ore, Luxuries | +2 Luxuries; lets you buy Soldiers/Knights | Give up any 2 of your resources: +2 of your choice |
| Soldiers / Knights | Food, Ore + a Noble | +2 Gold | −1 Ore: +1 Favor |
| Town / City | Gold, Raw Materials + a Worker | Take a Resource card into your hand | −1 Gold, −1 Food: +2 Favor |
| Church / Cathedral | Stone, Luxuries + an Acolyte | Draw 3 | Discard 2: +2 Favor |

Start: two of each of the six cards above the line (12). Hands of 5.

## Choices made where the brief left room

- **Church/Cathedral needs an Acolyte played**, by analogy with the other two lines (the Acolyte's
  "chance to gain a Church/Cathedral").
- **"Lets you buy" works once per card played**: two Nobles played let you buy two Soldiers/Knights.
  The Noble is not used up.
- **A side you cannot pay for does nothing**; the game greys it out in your hand. Cathedral needs three
  other cards in hand to discard.
- **Town** takes a Resource card of your choice from the supply straight into your hand, ready to play.
- **Buys are unlimited** (the resources are the limit); unspent resources are lost at the end of your turn.
- **Hand size 5**; **supply** 20 of each Resource, 14 of each People card, 12 of each Victory card
  (half as many again with 3–4 players). Piles running out does not end the game.
- **End**: when a duke ends a turn at or above the target, the round is finished; most Favor wins; ties
  are shared. **Target 15** by default (15, 20, 25 or 30 on the title screen).

## First simulation results

`node flip/test/sim.mjs [games] [players] [target]` plays computer dukes against each other; each
decision tries every option and plays out the rest of the turn several times with the draw pile
reshuffled (the bot never sees its draw order).

| Players | Target 15 | Target 20 |
|---|---|---|
| 2 | 14.2 rounds (9–17) | 18.0 (11–23) |
| 3 | 12.8 (10–16) | 16.5 (10–22) |
| 4 | 13.5 (10–17) | 17.1 (11–21) |

**The Cathedral dominates.** In bot games almost all Favor comes from Cathedrals: discarding 3 cards
costs no resources, and a Church (draw 3) right before it supplies the cards. Knights, Cities and
Artisans each need two of one particular resource in the same hand, which is rare, so they are
almost never played. `node flip/test/strategies.mjs` pits a bot that commits to one line against a
plain bot:

| Committed to | Wins (of 30, 2 players) |
|---|---|
| Knights | 17% |
| Cities | 23% |
| Artisans | 27% |
| Cathedrals | 40% (over-committing still loses a little) |

Two fixes tried (`VARIANT=… node flip/test/strategies.mjs`): Cathedral at +1 Favor makes games
drag past 40 rounds; Knights +2, Artisan +2, City +3 lifts Cities to 42% but Knights stay at 17%,
because Ore is hard to gather. (These first results were with Stone/Ore costing Stone and Food, a typo since fixed to Stone and Ore.)

## Rebalance tests (Stone/Ore fixed to cost Stone and Ore)

`VARIANT='{…}' [TARGET=n] [HAND=n] node flip/test/rebalance.mjs name games` changes card effects for one run and reports
game length (two computer dukes), **where the Favor came from**, and how a bot that commits to one line does against a
plain bot. `flip/test/lengths.mjs` gives the length at 2, 3 and 4 players. 24–40 games per row, so differences under
about 10 points are noise. The committed-bot figures turned out weak evidence (a bot "committed" to Cities still scores
mostly with Cathedrals), so the Favor sources are the better guide.

| Variant | Rounds (2 players) | Favor from |
|---|---|---|
| **As designed**, target 15 | 14.4 | Cathedral 99%, Knights 1% |
| A: Cathedral also costs 1 Luxuries | 18.2 | Cathedral 98% |
| B: cheaper conversions (Knights −1 Ore, Artisan −1 Stone, City −1 Gold −1 Food) | 12.3 | Cathedral 73%, Artisan 16%, Knights 10% |
| C: bigger rewards (Knights +2, Artisan +2, City +3) | 13.9 | Cathedral 90% |
| A + B | 14.7 | Cathedral 69%, Artisan 17%, Knights 10%, City 4% |
| Cathedral discards 2 for +1 | 27.2 | Cathedral 97% |
| B + Cathedral discards 3 for +1 | 22.6 | Cathedral 44%, Knights 25%, Artisan 23%, City 8% |
| H: B + Cathedral costs 1 Luxuries and 1 Stone | 23.8 | Artisan 29%, Cathedral 29%, Knights 26%, City 16% |
| B + Cathedral costs 2 Luxuries | 14.7 | Cathedral 66% |
| B + Cathedral discards 4 for +2 | 13.0 | Cathedral 73% |
| M: B and C together, Cathedral costs Luxuries + Stone | 9.5 | Artisan 67%, Knights 24% |
| K: H + City gives +3 | 22.5 | Artisan 29%, Cathedral 27%, Knights 24%, City 20% |
| K, target 10 | 15.5 (7–23) | Cathedral 34%, Artisan 25%, Knights 24%, City 17% |
| **K, hands of 6, target 15** | **15.5 (9–23)** | **Cathedral 30%, Knights 25%, Artisan 23%, City 22%** |
| As designed, hands of 6, target 12 | 8.8 | Cathedral 98% |

The recommendation is the bold row, **K with hands of 6, played to 15 Favor**:

| Side | As designed | Recommended |
|---|---|---|
| Knights | −2 Ore: +1 Favor | −1 Ore: +1 Favor |
| Artisan | −2 Stone: +1 Favor | −1 Stone: +1 Favor |
| City | −2 Gold, −2 Food: +2 Favor | −1 Gold, −1 Food: +3 Favor |
| Cathedral | Discard 3: +2 Favor | −1 Luxuries, −1 Stone, discard 3: +2 Favor |
| Hand size | 5 | 6 |

With it, games last 14.2 rounds with 2 players (8–22), 12.2 with 3 (8–20) and 13.8 with 4 (8–18), and all four Favor
sources carry a real share. Cheapening the conversions alone was not enough while the Cathedral stayed free; making the
Cathedral cost resources alone just slowed the game; the two together balance, and the larger hand restores the pace.

## Balance tests on the rules of 3 December

`flip/test/report.mjs` measures pace and decisions (cards played and bought per turn, how often a played card had two
usable sides, options per decision, how often a turn scores) and where Favor comes from; `flip/test/seats.mjs` measures
who wins from each seat. Two computer dukes unless stated, target 15, 30–120 games per row.

**The new rules make the game quick and busy**: 8.6 rounds (7–11), about 8 cards played and 2 bought per turn, and 69% of
plays have two usable sides. But:

- **Cathedral still makes 66% of all Favor** (Artisan 17%, City 8%, Knights 8%).
- **Games are races won by one big turn.** Winners finish around 15 to 20 while the loser is often near 0. The duke who
  reaches the target first won every one of 60 games, because no one turn makes more than about 10 Favor.
- **So the first seat wins about 63–65%**: it reaches any given turn first.

| Cathedral variant (rules of 3 December otherwise) | Rounds | Favor from |
|---|---|---|
| As now: discard 3 for +2 | 8.6 | Cathedral 66%, Artisan 17%, City 8%, Knights 8% |
| also costs 1 Luxuries | 9.2 | Cathedral 60% |
| discard 2 and 1 Luxuries for +2 | 9.1 | Cathedral 68% |
| discard 3 for +1 | 11.3 | Artisan 37%, Cathedral 26%, Knights 24%, City 14% |
| **also costs 1 Luxuries and 1 Stone** | **10.0** | **Cathedral 28%, Artisan 28%, City 23%, Knights 20%** |

| Seat compensation (with the Cathedral costing Luxuries and Stone) | 2 players | 4 players |
|---|---|---|
| None | 65% / 35% | 25 / 34 / 18 / 20% (wins by seat; even = 25%) |
| Later seats start with 1, 2, 3 Favor | 42% / 58% | 24 / 26 / 9 / 41% |
| Later seats start with 0, 1, 1, 2 Favor | 38% / 62% | 16 / 30 / 14 / 39% |
| Later seats get 1 Gold on their first turn | 65% / 35% | |
| **The first player starts with 4 cards** | **58% / 43%** | **19 / 28 / 29 / 24%** |

**Recommended next step**: the Cathedral also costs 1 Luxuries and 1 Stone, and the first player's opening hand is
4 cards. That gives about 10 rounds with 2 players and 9–10 with 3 or 4, roughly 10 cards played a turn, two usable sides
on 64% of plays, and all four ways of scoring in use. Big final turns still decide games; the optional cards are the
natural place to add ways to slow a leader or catch up.

The computer dukes now expect a game of about 9 rounds (it was 14); with the longer estimate they kept building while
their opponent was already scoring.

## Bug fix, 3 December: computer dukes gave up when behind

Records of three games a person won 16–0, 21–1 and 15–2 showed the computer duke playing nothing from round 3 or 4
onwards. When it valued "end my turn" it measured the Favor of whoever moved next, its opponent, so once it was
behind, ending the turn looked like a gain and beat every real play. Fixed in `bot.js` (`turnValue`).

**Every computer-against-computer result above was affected**: a duke that fell behind stopped playing, which made
games look like one-turn races (the "trigger always wins" and first-seat findings) with huge margins. Corrected, with
the rules of 3 December and two computer dukes:

| | Rounds | Plays / buys per turn | Turns scoring Favor | Winning margin | Favor from |
|---|---|---|---|---|---|
| 2 players | 8.3 (7–11) | 10.5 / 2.3 | 48% | 8.6 | Cathedral 67%, Artisan 19%, Knights 7%, City 6% |
| 3 players | 7.9 (7–10) | 10.0 / 2.2 | 49% | 6.3 | Cathedral 69%, Artisan 20%, Knights 7%, City 4% |
| 4 players | 8.0 (7–9) | 9.1 / 2.0 | 52% | 4.5 | Cathedral 67%, Artisan 21%, Knights 11%, City 2% |

Seats are now fair: 48% / 52% over 100 two-player games, and the trailing duke sometimes wins on the final turn.
Cathedral still dominates; making it also cost 1 Luxuries and 1 Stone gives 9.3 rounds, 13.8 plays a turn and Favor
from Cathedral 31%, Artisan 28%, Knights 22%, City 19%. Discard 3 for +1 Favor gives 11.3 rounds and Artisan 33%,
Cathedral 29%, Knights 25%, City 14%.

## How the person in `records/` played

`node flip/test/analyze.mjs flip/records/*.json`: about 8 plays and 1 buy a turn; bought victory cards early (rounds
1–3: 8 Church/Cathedral, 6 Town/City, 3 Soldiers/Knights, almost nothing else) and then hardly bought at all; kept a
deck of about 19 cards; played City 80% of the time and Church (to draw) 89%; most Favor came from Cities (12, 18 and
6 in the three games). Those games were against the broken computer, so they show a style, not its strength.

The **City builder** computer style (`STYLES.citybuilder` in `bot.js`, chosen per seat on the title screen) copies the
buying pattern and leans towards Worker, Church and City. Against the standard computer it wins 38% (60 games) and
takes 20% of its Favor from Cities, against 6% for the standard bot. A hard cap of 19 cards made it weaker (20%):
the bot runs short of resources without new cards. `node flip/test/styles.mjs citybuilder standard 60` reruns it.

## Games against the fixed computer, and a stronger computer (3 December)

`records/fixed-computer/`: the person won 16–7 and 17–3 in 6 rounds, with 12 and 15 Favor from Cities, again
keeping a deck of about 20 cards. The computer now played every turn but scored only 3–7.

Its card values were still the hand-tuned table from the original rules, which priced City as "−2 Gold, −2 Food: +2"
and Knights, Artisan and Scholar likewise. Updated for the rules of 3 December, the new computer beats the previous
one in 63% of 80 games. Valuing City at its full +3 made it worse (32%): it buys Towns but its greedy turn plans spend
the Gold and Food on purchases instead of saving them for Cities, which is exactly what the person does well. Raising
the priority of scoring in the bot's look-ahead did not help (43%). So the City strategy is strong and the computer
does not yet play it well: the City builder style takes 61% of its Favor from Cities but wins only 34% against the
standard computer. A computer that plans a whole turn (pay for a City first, then buy) is the next step for the AI.

`sideValue()` in `bot.js` now values any card from its rules, for the optional cards to come.

## City down to +2 Favor (3 December)

After 15 straight wins with a City strategy, City is −1 Gold, −1 Food: **+2** Favor (was +3). Two computer dukes,
target 15: 8.0 rounds with 2 players (7–10) and 8.0 with 4; about 11 plays and 2 buys a turn; Favor from Cathedral 75%,
Artisan 15%, City 6%, Knights 4%. The computer barely used City even at +3, so these figures mostly show the computer;
the person's games will tell how much the change slows the City strategy. The City builder style now wins 18% against the
standard computer (it was 34% with City at +3).

## Cathedral: discard 2 for +2 Favor (3 December)

Cathedral now discards **2** other cards for +2 Favor (was 3), with City at +2. Two computer dukes, target 15: 7.3 rounds
with 2 players (6–9) and 7.0 with 4 (6–8); about 11 plays and 2 buys a turn; Favor from Cathedral 83%, Artisan 10%,
City 4%, Knights 2%. The City builder style wins 14% against the standard computer.

## Lean-deck computer (3 December)

Seven more games against the City-builder computer (all won, 15-7 to 19-13) showed the habit the computer lacked: the
person finished with 18-25 cards and about 10 plays and 1.1 buys a turn, while the computer bought 1.7 cards a turn and
ended on 24-27. Its "stop at 19 cards" never worked: past the cap a purchase was only made worth less, never less than
ending the turn without one.

Both styles now value a card as how much better it is than the deck's average card, so a weaker card counts against
buying it, and each card past the style's lean size (20 for Computer, 19 for City builder) costs a little more. City builder
no longer avoids Cathedrals, since the person mixed Cities and Cathedrals by what their early hands offered.
Records from these computers carry `"botVersion": "lean-2026-12-03"`.

| Match (seats alternating) | Games | Result | Decks at the end |
|---|---|---|---|
| new Computer vs previous Computer | 120 | new wins 66-68% | 23 vs 30 |
| new City builder vs previous City builder | 80 | new wins 74-76% | 24 vs 27 |
| new City builder vs previous Computer | 80 | new wins 51% (was 14%) | 23 vs 31 |
| new City builder vs new Computer | 100 | City builder wins 31% | |

Computer against computer, 2 players: 6.7 rounds (6-8), 10.3 plays and 1.5 buys a turn, Cathedral 82% of Favor;
4 players: 6.3 rounds. Seats are fair (48% / 52% over 160 games).
