// The rules, as shown in the game.

import { HAND_SIZE } from './cards.js';

export function rulesHtml() {
  return `
<p class="lead">You are a duke at the king’s court. Build a deck of people, resources and grand projects,
and earn the most <b>Favor Points</b> before the kingdom’s last Knights, City and Cathedral are claimed.</p>

<h3>Your deck</h3>
<p>Everyone starts with 10 cards: two each of the three Resources (<i>Gold or Food</i>, <i>Stone or Ore</i>,
<i>Materials or Luxuries</i>), and one Noble, Acolyte, Worker and Scholar. Shuffle them and draw ${HAND_SIZE}.
When your draw pile runs out, shuffle your discard pile to make a new one.</p>

<h3>Cards and Resources</h3>
<ul>
<li><b>Cards</b> (green ribbon, or purple for victory cards) are played during Building and use up a Play.</li>
<li><b>Resources</b> (gold ribbon) are played during Producing. Each one shows its choices: a
<i>Gold or Food</i> Resource gives you one Gold <i>or</i> one Food, your pick, each time you play it.</li>
<li><b>Charters</b> (blue ribbon) are not shuffled into your deck. When you buy one it stays in front of you
and works every turn for the rest of the game.</li>
<li><b>Fools</b> do nothing. Rivals’ cards give them to you.</li>
</ul>

<h3>A turn</h3>
<ol>
<li><b>Building.</b> You have 1 Play. Play one Card from your hand and do what it says. If it gives you more Plays
(Workers, Soldiers, Knights and others do), you may play more Cards. When you are out of Plays, or choose to stop,
Building is over.</li>
<li><b>Producing.</b> Play <i>all</i> the Resources in your hand, choosing what each one makes. Nobles are played here too:
each Noble gives you another Buy. Together with any resources your Cards gave you, this is what you can spend this turn.</li>
<li><b>Buying.</b> You have 1 Buy. Buy one card you can afford, from the supply or the market. Extra Buys let you
buy more. Bought cards go to your discard pile (Charters go in front of you). Unspent resources are lost.</li>
<li><b>Clean-up.</b> Discard everything you played and anything left in your hand, and draw ${HAND_SIZE} new cards.</li>
</ol>

<h3>Costs and sacrifices</h3>
<p>A cost is a set of resources, and often a card you must <b>sacrifice</b>. You may sacrifice a card of that kind from
anywhere you own it: your hand, the cards you played this turn, your discard pile or your draw pile (shuffle your draw
pile afterwards). A card you have just bought can be sacrificed straight away, so with enough Buys you can buy a
Noble and then Soldiers in the same turn. Sacrificed Nobles, Acolytes, Workers and Scholars go back to their piles;
every other sacrificed card leaves the game.</p>

<h3>The supply</h3>
<p><b>People</b>: Noble (+1 Buy, played in Producing), Acolyte (+1 Card), Worker (+1 Play) and Scholar (replace a market card
with the next one from the deck), 8 of each.</p>
<p><b>Victory cards</b> come in three lines. Each costs resources and the card before it in its line:</p>
<table class="chains">
<tr><th>Line</th><th>Step 1</th><th>Step 2</th></tr>
<tr><td>Military</td><td>Noble → <b>Soldiers</b>: 1 FP, +2 Plays</td><td>Soldiers → <b>Knights</b>: 3 FP, +3 Plays</td></tr>
<tr><td>Building</td><td>Worker → <b>Town</b>: 2 FP, Resource: 1 of any</td><td>Town → <b>City</b>: 4 FP, Resource: 2 of any</td></tr>
<tr><td>Faith</td><td>Acolyte → <b>Church</b>: 3 FP, +3 Cards</td><td>Church → <b>Cathedral</b>: 5 FP, +4 Cards</td></tr>
</table>
<p>There are 6 of each step-1 card and 4 of each step-2 card, and 2 more of each with three or four players.
There are 20 Fools.</p>

<h3>The market</h3>
<p>Ten Commissions and Charters lie face up. When one is bought, the next card of the market deck takes its place.
Scholars, Academies and Printing Presses can replace a market card: it goes to the bottom of the deck.</p>

<h3>The end</h3>
<p>When the Knights, City and Cathedral piles are all empty, finish the round so that everyone has had the same
number of turns; then the game ends. (A pile also counts as empty if it can never be emptied, because none of the
cards it is bought with are left anywhere. And as a backstop, the game also ends after the round in which five of the
six victory piles are empty.)</p>
<p>Add up the Favor Points on every card you own, including Charters. The most points wins; if tied, the duke with
more Knights, Cities and Cathedrals wins; if still tied, they share the victory.</p>
`;
}
