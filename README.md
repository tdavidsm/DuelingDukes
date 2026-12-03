# Dueling Dukes

A medieval engine-building strategy game for 2–5 players, played in the browser on a 3D map.

Each player is a duke in a small kingdom, trying to impress the king and be named **King's Chancellor**.
You settle the land, build projects from a deck of 193 cards, trade with the capital, march regiments
to the king's banner, and now and then raid a neighbour. The structure follows the engine-building
style of *Terraforming Mars* (shared tracks that everyone pushes, production, project cards, standard
projects, milestones and awards), with a hex map of junction settlements and roads in the manner of *Catan*,
plus units that move and fight.

The full rules are in the game itself (the **Rules** button) and are summarised below.

## Playing

The game is a static web page. There is nothing to build and no server to run.

- **Online**: one player chooses *Host an online table* and shares the five-letter code or the
  invitation link. Everyone else chooses *Join a table*. Seats can also be filled with computer dukes.
- **On one device**: *Play on this device* gives solo play against computer dukes, or pass-and-play
  with several people (hands are hidden behind a hand-over screen).
- **Learning**: *Learn to play: the tutorial* is a practice game against one computer duke, with a
  tutor who explains every rule, points at the screen and waits while you try each thing, then
  finishes with some basic strategy. It is offered on a first visit, and from the in-game Rules
  dialog. A tutorial game is never saved, so it never replaces a game in progress.

### How online play works

Players' browsers connect to each other directly (WebRTC, through [PeerJS](https://peerjs.com/)).
The **host's browser keeps the game**: it checks every move against the rules and sends each player only
what that duke is allowed to see. Things to know:

- The host needs to keep the page open. If the host reloads or closes it, the title screen offers
  *Resume your table*, and the other players reconnect on their own.
- A player who drops can rejoin with the same code and gets their seat back. Meanwhile the host can
  let a bot play that seat.
- Connections are brokered by the free public PeerJS service. Very strict corporate or school networks
  can block peer-to-peer connections. To use your own broker, add `?broker=host:port` to the address.
- Because the host's browser holds the whole game, play online with people you trust not to open the
  developer console.

### Putting it on the web

Any static host works. For GitHub Pages: merge this branch into `main`, then in the repository settings
choose **Pages → Deploy from a branch → `main` / root**. The game is then at
`https://<user>.github.io/DuelingDukes/`.

To run it locally:

```bash
python3 -m http.server 8080
```

then open `http://localhost:8080`. (It must be served over http; opening `index.html` as a file will
not load the scripts.)

## Rules summary

**Aim.** Have the most Royal Favor plus Favor Points when the game ends. Royal Favor starts at 20 and
is also income: each year you collect Gold equal to your Royal Favor plus your Gold production.

**The tracks.** Power (10 ranks), Faith (15) and Wealth (20). Whoever raises a track gains
1 Royal Favor per rank. When all three are full, the game ends after that year. A fourth track,
**Culture** (15 ranks), pays Royal Favor the same way but is not needed to end the game.

**The map.** Towns, cities and units stand on the junctions where hexes meet; roads run along edges.
A settlement gains +1 production per neighbouring hex: Grassland → Food, Hills → Stone, Forest →
Raw Materials, Ore Mountains → Ore, Water → Gold. Mountains produce nothing but fortify the settlement.

**A year.** Research (draw 4 cards, buy any for 3 Gold each), then actions: in turn order each duke
takes one or two actions, until everyone has passed. At year's end each town turns 1 unspent Raw
Material into a Luxury and each city 2; then production arrives.

**Standard improvements** (missing goods can be bought with Gold at a premium: 4 Gold per Stone, 5 per Ore, 4 per Food):

| Improvement | Cost | Effect |
|---|---|---|
| Build Road | 2 Gold, 1 Stone | +1 Gold production each time your roads link another settlement |
| Recruit Settlers | 3 Gold, 4 Food | Settlers appear at one of your settlements |
| Found Town | 3 Gold, 3 Stone | Settlers become a town where they stand |
| Raise City | 8 Gold, 4 Stone | Town becomes a city; +2 to one of its productions |
| Recruit Caravan | 5 Gold, 1 Food | A Caravan appears at one of your settlements |
| Build Church | 8 Gold, 3 Stone | Raise Faith 1 rank |
| Upgrade to Cathedral | 10 Gold, 5 Stone | In a city with a church: raise Faith 1 rank, worth 1 Favor Point |
| Form Regiment | 2 Gold, 2 Ore, 2 Food | Soldiers appear at one of your settlements |
| Upgrade Regiment | 3 Gold, 2 Ore | Soldiers become Knights |
| Royal Tribute | 18 Gold | Raise Wealth 1 rank |
| Establish Trading Post | 10 Gold | See the Trade Track |

**Standard actions.** Move a unit; donate Knights at the kingdom's capital (Power +1, 5 Gold; only
Knights can be donated); retire a Knight for 2 Gold (one of your counter-collecting cards gains a
counter); supply
8 Luxuries (Wealth +1); Patronage for the Arts, 12 Gold and 3 Luxuries (Culture +1); trade with the
capital; trade with a duke; skirmish; raid; claim a Title;
fund an Honor; sell cards or goods for 1 Gold each.

**The Trade Track.** One shared tracker with a marker for each of Gold, Stone, Ore, Food, Raw Materials,
Luxuries, Cards and People. With a Caravan at the kingdom's capital, pay 3 Raw Materials, 3 Ore or 9 Gold to
collect the value under one marker; that marker then drops back to the lowest free step. Every marker that nobody
traded for climbs one step at year's end. Each marker can be traded once a year, each Caravan trades
once a year. People (1, 1, 1, 2, 2, 3, 3) are counters for one of your cards that collects them.
A Trading Post slots into the lowest free step of its row (pushing the marker up if it stands there),
so the marker never falls below it, and pays its owner a little whenever anyone trades there: 1 of
that good, 2 Gold on the Gold row, a card drawn on the People row, and on the Cards row a card drawn
followed by a discard of any card from hand.

**Cards.** Commissions (green, built once), Charters with lasting effects or once-a-year actions (blue),
and Events (red). Tags let goods help pay: Stone for Building (2 Gold each), Ore for Military (3),
Raw Materials for Trade (3), Food for Farming (2), Luxuries for Court and Culture (2).

**Counters.** Nobles, Acolytes, Scholars, Workers and Artisans collect on the cards that say so, for
Favor Points or to trade in for other benefits. Some cards move a counter from any duke's card to another
card that collects that kind (a duke under Royal Protection is protected; one holding the King's Peace Charter spends a Noble to turn aside any rival's harm); The Evangelist converts other
counters into Acolytes. Cards that place a church or cathedral put it in your own settlement and raise Faith.

**Units.** One unit per junction, except at the kingdom's capital, which is neutral ground. Settlers
and Soldiers move 2 edges a year, Caravans 3, Knights 4; edges with a road are free. Rivals' units
block you unless their duke grants you passage.

**War.** Soldiers (strength 1) and Knights (2) can attack a rival unit on a neighbouring junction.
The stronger side wins; equal strength destroys both; a unit in its own settlement defends at +1.
Settlers and Caravans are routed home and you plunder 2 Gold. Soldiers or Knights standing in a
rival's town or city can raid it for goods. Towns and cities never change hands, and duchy capitals
admit only Caravans.

**Castles.** Raised only by the cards Castle Keep, Fortress, Royal Garrison, Holy Order, Royal Monopoly,
Royal Observatory and Royal Architect, on any free site. A castle takes the bounties beside it but
produces nothing and cannot be raided; it bars rivals' units (unless you grant passage) and holds one of
your own, which defends at +2. Your Settlers in your castle found a town there for free.

**Final scoring.** Royal Favor + Favor Points on cards + 1 per town + 2 per city + 1 more per city joined
to your own capital by your roads + 1 per cathedral +
5 per Title + Honors (5 to the leader, 2 to the runner-up).

## Where the design filled gaps in the brief

The original description left a number of things open. These are the choices made, all of them
constants in `js/engine/data.js` or `js/engine/cards.js` and easy to change:

- **End of the game**: at the end of the year in which Power, Faith and Wealth are full.
- **Patronage for the Arts** costs 12 Gold and 3 Luxuries, not the suggested 10 and 3: at 10 it was
  the cheapest way to buy Royal Favor (Royal Tribute is 18 Gold, and 3 Luxuries are worth about 7), and in
  simulations Culture filled up in nearly every game.
- **Royal Favor as income**, starting at 20, as Terraform Rating works in Terraforming Mars.
- **Luxuries** come from Raw Materials you did *not* spend during the year, converted before production
  arrives. That makes trading (3 Raw Materials) and Luxuries compete for the same goods.
- **Royal Tribute** (18 Gold for a Wealth rank) exists so that Wealth can always be pushed, as the
  standard projects do in Terraforming Mars.
- **Raise City** is a standard improvement (the brief mentions upgrading towns but did not list it).
- **Noble houses** play the part of corporations: ten of them, each duke choosing one of two.
- **Titles and Honors** play the part of milestones and awards.
- **Bounties** on some hexes reward the first settlement beside them, like placement bonuses.
- **Trading Posts** are the Colonies-style "colony" on the Trade Track.
- **Combat** is deterministic (no dice), and limited to skirmishes and raids, as agreed.
- **Passage** through rival units is a standing permission each duke sets per rival, rather than a
  question asked on every move, so that online play never stalls.
- **Selling goods** at 1 Gold each is a release valve for late-game surpluses.
- Map size: 61 hexes for 2–3 dukes, 91 for 4–5; "Lakeland" and "Coastal" layouts.

## Project layout

```
index.html            the page
art/cards/            card art (game-sized), index.json (the cards that have art) and layouts.json
                      (hand-tuned layouts for particular cards)
css/style.css         all styling
js/engine/            the rules, with no browser dependencies
  data.js             costs, tracks, Trade Track tables, houses, titles, honors
  cards.js            the 193 project cards, as data
  map.js              hex geometry and map generation
  engine.js           game state, legal-move checks, every action, scoring
  describe.js         generates card text from card data
  bot.js              the computer dukes
js/net.js             host and client sessions (peer-to-peer play, saving, bots)
js/ui/                title screen, lobby, 3D board (three.js), game screen, card faces, icons
  tutorial.js         the tutorial: its steps, and the tutor panel that runs them
vendor/               three.js and PeerJS (MIT), and the Cinzel and EB Garamond fonts (SIL Open Font
                      License), vendored so the game has no build step
test/                 rule checks and bot-against-bot simulations
```

### Flip (card game variant)

A second card variant where every card has two sides and you choose one as you play it, in `flip/`
(play at `…/DuelingDukes/flip/`). See [`flip/README.md`](flip/README.md).

### Court & Coffers (card game variant)

A deck-building variant in the style of *Dominion*, using the same art and names, is in `dominion/`
(play at `…/DuelingDukes/dominion/`). See [`dominion/README.md`](dominion/README.md).

## Tools

**Printable card list.** `node tools/card-list.mjs [folder]` writes `card-list.html` and, when
Playwright is installed, `card-list.pdf` (US Letter, landscape): every card and house with its cost,
type, tags, requirements, effects, Favor Points and a blank notes column. It reads the game's own card
data, so rerun it after changing cards.

**Card art.** `tools/art/generate-art.mjs` draws art for all 193 cards and 10 houses in one run with
Google's Gemini image models ("Nano Banana"). Each prompt is built from the card's name, type, tags,
rules text and flavor line, plus a shared style in `tools/art/style.txt`.

```bash
export GEMINI_API_KEY=your-key                       # from https://aistudio.google.com/apikey
node tools/art/generate-art.mjs --dry-run            # write tools/art/prompts.json to review (free)
node tools/art/generate-art.mjs --only stone_quarry,tavern,royal_wedding   # try a few
node tools/art/generate-art.mjs                      # draw everything not yet drawn
```

- Images go to `art/cards/<card id>.png`. The run is resumable: finished images are skipped, so after a
  failure or a rate limit, run the same command again. `--redo` redraws.
- For a consistent look, put one to three images you like (for example your best results from the trial
  run) in `tools/art/style/`. They are sent with every request as style references.
- To steer a single card, add its own scene to `tools/art/subjects.json`, e.g.
  `{ "tithes": "a parish priest counting sacks of grain at a church door" }`, then rerun with
  `--only tithes --redo`.
- The script picks the cheapest available image model automatically; `--model` overrides it.
  `--concurrency` and `--size 2K` are also available.

**Putting art on the cards.** The game shows a card's art when `art/cards/index.json` lists it and the
image is in `art/cards/`. The art helper's **Download all as zip** produces exactly that folder (images
resized to 640 pixels wide, as WebP) plus your full-size originals: upload the zip's `art` folder to the
repository and the cards pick it up. `tools/card-preview.html` shows the card design with whatever art
is there.

**Card art from the Gemini app (no API key).** If you make images in the Gemini app with a
subscription instead of the API, open `tools/art/helper.html` on the published site
(`…/DuelingDukes/tools/art/helper.html`). It shows one card at a time with a **Copy prompt** button.
Send the prompt in Gemini, copy the image Gemini makes, and press Ctrl+V on the helper page; the image
is filed under that card and the next card comes up. **Download all as zip** gives you
`art/cards/<card id>.png` for every card done. Your progress is kept in that browser, so you can stop
and carry on another day. The page also has a ready-made instruction for Claude in Chrome to do the
copying and pasting for you, and can match a batch of downloaded files to cards instead.

**Proof sheets.** `node tools/proof-sheets.mjs [folder]` writes `card-proofs.pdf`: every card and house
as the game draws it, with its art and any saved layout, nine to a US Letter sheet at real card size
(2.5 × 3.5 in), after an index giving each card's sheet and id and marking adjusted cards and any that
are cut off. `--large` writes `card-proofs-large.pdf` instead, four to a sheet and 1.36 × bigger for
checking small text; `--only changed` or `--cards id,id` limits it. Each sheet is flattened into a single
300 dpi picture so the PDF prints on any printer (browser-made PDFs can print as pages of raw text on some
printers); `--vector` writes the browser's own PDF instead, and `--dpi` changes the resolution. The same sheets can be printed from a
browser at `…/DuelingDukes/tools/proof-sheets.html` (print at 100% with background graphics on).

**Card layouts.** `tools/card-layout.html` (on the published site: `…/DuelingDukes/tools/card-layout.html`)
fine-tunes particular cards with their art in place. Pick a card, then drag the picture to recentre it,
scroll on it to zoom, drag its bottom edge to change its height, drag the title, coin, tags, seals and
badges to move them, and drag blocks of text up or down, or tick *Move freely* and drag one anywhere on
the card; sliders cover the same and more (text size, width and spacing, side margins, hiding a block).
The **Text** boxes change a card's wording: its flavour text (or a house's motto), rules text, the
explanation under its icons, and its yearly action written out in words. `{gold}`, `{ore}` and so on
draw icons, and an empty box takes that text off the card. It warns when something no longer fits and
shows the card at full size and hand size. Changes are kept in that browser until saved. **Save to the
game** gives the whole `art/cards/layouts.json` to copy, with a link that opens that file on GitHub for
pasting and committing, or to download. Cards without an entry keep the automatic layout.

## Tests

```bash
node test/rules.mjs      # targeted checks of individual rules
node test/sim.mjs 100    # 100 complete bot-against-bot games, checking invariants throughout
```

Simulated games finish in about 11 years on average (9 to 15).

`test/browser/` holds end-to-end scripts that drive the real page in headless Chromium: a whole game,
real mouse clicks on the 3D board, every interaction dialog, pass-and-play with resume, the whole
tutorial (`tutorial.mjs`, add `phone` for a phone-sized screen), the card layout editor
(`layout-editor.mjs`), and two browsers playing online. They need [Playwright](https://playwright.dev/) and the local server above;
`online.mjs` also needs a local PeerJS broker (`npx peerjs --port 9000 --path / -H 127.0.0.1`).
Each takes a folder for screenshots, for example `node test/browser/online.mjs /tmp/shots`.

## Computer duke strategy

Computer dukes plan raids against reachable, profitable targets, avoid strong nearby
defenders, and upgrade regiments when knights open better opportunities. While Power
is unfinished, only one regiment is assigned to raids; the others can march to the king.

Caravans compare available capital trades and exchanges at rival capitals using
stockpile-sensitive resource values. Duke trades include the cost of losing the caravan
and the value handed to the rival. The AI claims available titles before other spending,
works toward nearby military, road, city and church titles while retaining the claim fee,
and funds honors when it has a clear lead and can afford the actual funding price.

Run `npm test` for rule checks, strategic AI scenarios, and 60 complete simulated games.
The AI uses deterministic heuristics, not an exhaustive search or a guarantee of optimal play.

### AI strength benchmark

The improved AI won **90 of 100** fresh head-to-head games against the original
AI from commit `88f84879f32c4921e885b302670395531d03b9c0`, with 1 tie and 9 losses.
Ties count as non-wins. The test uses 50 paired seeds, swaps the AI seats for
each pair, and cycles lake, coast and random maps. These seeds were separate
from the 24 development games used to evaluate the strategy changes.
This measured result is not a guarantee for every seed or multiplayer table.

```bash
npm run benchmark                    # reproduce the 100-game benchmark
node test/benchmark.mjs 100 61000     # try a different seed range
```

The original opponent is frozen in `test/fixtures/original-bot.txt` and checked
by SHA-256. The benchmark exits unsuccessfully for illegal moves, unfinished
games, or a strict win rate below 90%. It reports each game's scores and
aggregates by map. Neither AI gets different resources or rules.

Beyond raids, trading and prestige, the AI now expands its production earlier,
chooses its starting house, values recurring card actions and passive effects,
accounts for surplus goods when paying for cards, and estimates the remaining
years from the slowest mandatory track instead of including Culture.

## Choosing computer difficulty

Before **Begin the game**, use the **Computer difficulty** meter in the lobby.
It applies to every computer duke at the table, including online tables:

| Level | Opponent |
| --- | --- |
| Apprentice | The original AI, preserved in `js/engine/bot-easy.js`. |
| Squire | Between Apprentice and Duke: each year, Duke plays 40% of the time and Apprentice the rest. |
| Duke | The previous improved AI that won 90/100 games against the original, preserved in `js/engine/bot-hard.js`. |
| Marshal | Between Duke and Grandmaster: each year, Grandmaster plays 25% of the time and Duke the rest. |
| Grandmaster | The newest AI, in `js/engine/bot-expert.js`. |

**The in-between levels.** Squire and Marshal play a whole year at a time as one
of their two neighbours, so a plan that takes several turns (marching Settlers,
saving for a card) is carried through by one mind. A weighted coin, hashed from
the duke, the year and the map seed, picks the level: the same game always plays
out the same way, and the choice uses nothing a player could not see. Each share
was tuned so the level sits midway between its neighbours, measured with
`test/benchmark-blend.mjs` over 400 paired games each way (seeds from 731000):

| Level | Beats the weaker neighbour | Loses to the stronger neighbour |
| --- | --- | --- |
| Squire (40% Duke) | Apprentice in 72% of games | Duke wins 72% of games |
| Marshal (25% Grandmaster) | Duke in 77% of games | Grandmaster wins 75% of games |

Grandmaster's lead builds in a few strong years, which is why Marshal needs only
a quarter of its years to sit halfway. The shares live in `js/engine/difficulty.js`.

The selection is saved with the game and survives resuming. Existing saves
without a difficulty continue with Duke. Tutorials use Apprentice after the
scripted teaching phase. The default for new tables is Duke. All difficulties
use identical rules, starting resources and visible information.

Grandmaster won **91/100** fresh head-to-head games against Duke (no ties).
The test used 50 paired seeds starting at 281000, swapping seats in each pair
and cycling lake, coast and random maps. These seeds were separate from the
development sets. This benchmark is a measured result, not a guarantee of
winning 90% of every future seed or multiplayer table.

Grandmaster balances production against stockpiles, considers house production
when placing its capital, recruits settlers nearer their destinations, grows
a larger duchy, establishes reusable caravans earlier, seeks scoring cards
through trade, and weighs counter abilities against their resource and point
costs. It retains purposeful raiding, title pursuit and honor funding.

```bash
npm run benchmark:expert                 # Grandmaster versus frozen Duke
node test/benchmark-expert.mjs 100 381000 # an independent seed range
npm run benchmark                        # Duke versus the original AI
node test/benchmark-blend.mjs squire 400 # a blended level against both neighbours
npm test                                 # rules, strategy, saves, all difficulties
```

`test/fixtures/ai-versions.json` records SHA-256 fingerprints of both preserved
opponents. Tests reject accidental edits to either one. The expert benchmark
uses the same difficulty dispatcher as the actual game and fails on illegal
moves, games that fail to finish, or a strict win rate below 90%.
