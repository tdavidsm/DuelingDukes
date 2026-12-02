# Dueling Dukes: Court & Coffers

A deck-building card variant of Dueling Dukes, in the style of *Dominion*: no board, just a deck you
build by buying cards. It reuses the original game's art, icons, fonts, resources and card names.

Play it at `…/DuelingDukes/dominion/` (there is also a button on the main game's title screen).
Two to four dukes on one device: solo against computer dukes, or pass-and-play with a hand-over
screen. A card gallery is at `dominion/gallery.html`. The full rules are in the game (**Rules**).

## The game in brief

- **Start**: 2 × *Gold or Food*, 2 × *Stone or Ore*, 2 × *Materials or Luxuries*, and one Noble,
  Acolyte, Worker and Scholar. Hands of 6.
- **Turn**: Building (1 Play; some cards give more), Producing (play every Resource, choosing which
  half each one makes), Buying (1 Buy; some cards give more), clean-up.
- **Cards** are played in Building, **Resources** in Producing, **Charters** stay in front of you.
- **Victory lines**, each step sacrificing the one before:

| Card | FP | Does | Cost |
|---|---|---|---|
| Soldiers | 1 | +2 Plays | 1 Ore + a Noble |
| Knights | 3 | +3 Plays | 1 Ore, 1 Gold + Soldiers |
| Town | 2 | Resource: 1 of any | 1 Stone, 1 Materials + a Worker |
| City | 4 | Resource: 2 of any | 2 Stone, 1 Gold, 1 Luxuries + a Town |
| Church | 3 | +3 Cards | 2 Stone, 1 Luxuries + an Acolyte |
| Cathedral | 5 | +4 Cards | 2 Stone, 1 Gold, 1 Luxuries + a Church |

  6 of each step-1 card and 4 of each step-2 card (2 more of each with 3–4 players).
- **People** (8 each): Noble 1 Gold (+1 Buy), Acolyte 1 Food (+1 Card), Worker 1 Materials
  (+1 Play), Scholar 1 Luxuries (replace a market card). **Fools** (20) do nothing.
- **Market**: 10 face-up cards from an 81-card deck of 68 different Commissions (Cards and
  Resources) and Charters, refilled from the deck when one is bought.
- **End**: when the Knights, Cities and Cathedrals piles are empty, finish the round.

## Choices made where the brief left room (all tuned by simulation)

The brief fixed the cards, the piles and the turn. Early simulations ran **53 rounds**; these
changes brought it into range:

1. **Sacrifices come from anywhere you own the card** (hand, played, discard or draw pile), and a
   card bought this turn can be sacrificed at once (buy a Noble, then Soldiers). Requiring it in hand
   gave many dead turns. *(53 → 24 rounds, with the bots' other fixes.)*
2. **Sacrificed people return to their piles; sacrificed victory cards leave the game.** Otherwise
   players kept buying Churches and Towns forever and the big piles never emptied.
3. **The Noble is played in Producing**, alongside Resources, so its extra Buy does not cost your
   one Play. Buys, not resources, were the bottleneck: each big card takes three buys.
4. **Hands of 6** rather than Dominion's 5. *(≈20 → 16 rounds in two-player games.)*
5. **Cheap people and step costs** (1–4 resources): the Buys, not the costs, set the pace.
6. **Backstops for stalled games**: a big pile counts as empty when nothing it is bought with is left
   anywhere; and the game also ends after a round in which five of the six victory piles are empty
   (otherwise a trailing duke holding the last Churches could stall forever).
7. **Upgrade cards** in the market (Conscription, Veteran Captains, Colonists' Charter, Surveyors,
   Bishop's Blessing, Great Revival, Royal Architect) let you climb a line without a Buy, and Resources
   such as Toll Roads and Salt Road carry +1 Buy.
8. Ties go to the duke with more Knights, Cities and Cathedrals.

## Balance results (computer dukes against each other)

`npm run test:cards` plays many games with four styles of computer duke (Balanced, Military,
Builder, Church):

| Players | Average rounds | 10–90% range |
|---|---|---|
| 2 | 15.8 | 13–19 |
| 3 | 16.7 | 14–20 |
| 4 | 13.4 | 11–16 |

People who aim for the big cards should finish faster than the bots, which spend Buys on engine
cards. Seat order is close to fair (first seat 53% in 2-player games).

`npm run balance:cards` tests every market card: a bot that loves that card, finding it in the
opening market, against a plain bot with seats swapped. In the latest run (80 games per card, so about ±6%)
every card fell between 24% and 63%: strongest Engineers' Corps, Toll Roads, Holy Order; weakest the upgrade
cards Veteran Captains and Conscription, which hurt a bot that buys them too eagerly. The goal was that
no card wins most games on its own; the strongest and weakest were adjusted (Watermill, Great Hall,
Court Favorite, Bishop's Blessing up; Wool Trade, Stonemasons' Lodge, Royal Monument down).

Known leaning: the **Builder** line (Towns and Cities) is the strongest style in 3–4 player games
(about 34% wins at 4 players against 25% fair), **Military** the weakest (about 18%). Towns are the
game's best economy, and making them dearer slowed every game by 4–5 rounds, so it was left alone.

## Files

```
dominion/index.html      the page
dominion/gallery.html    every card face
dominion/js/cards.js     every card, as data, and the rules text on them
dominion/js/engine.js    the rules (no browser code)
dominion/js/bot.js       the computer dukes
dominion/js/app.js       the screens
dominion/js/faces.js     card faces
dominion/js/rules.js     the in-game rules
dominion/test/sim.mjs    bot-against-bot games: lengths, styles, card owner win rates
dominion/test/cardtest.mjs  per-card strength test
```
