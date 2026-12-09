# Game records

- `old-computer/`: games against the computer duke from before the fix of 3 December 2026, which stopped playing once
  it fell behind. They show how a person plays, not how strong that play is.
- Records with `"botVersion": "fixed-2026-12-03"` (or later) are against the fixed computer; put them in `fixed-computer/`. (The first two there, from 17:42 and 17:47, predate the stamp
  but have the `style` field, which shipped with the fix.)
- Each record carries the rules it was played under. In `fixed-computer/`: up to 18:44, City +3 and Cathedral discard 3;
  19:04 and 19:11, City +2 and Cathedral discard 3; from 19:25, City +2 and Cathedral discard 2. Everything from 18:30 on
  is against the City-builder computer.
- Records with `"botVersion": "lean-2026-12-03"` are against the lean-deck computers; put them in `lean-computer/`.
- `experimental/`: games played with experimental rules on (the record's `experimental` field). The first four
  (8–9 December) are Stronger Knights + Costlier Cathedral, target 20, against the lean-deck computer: the person won
  all four, 20-8, 20-14, 20-11 and 27-11, with 60% of their Favor from Knights.

Records downloaded from Flip (**Records** button in the game, or **Download game record** at the end of a game) can be
put here so Claude can study how you play:

```bash
node flip/test/analyze.mjs flip/records/*.json          # how the people in these games played
node flip/test/analyze.mjs flip/records/*.json --bots   # the same for the computer dukes
```

Each record holds the rules in force, every move (card, side, choices, purchases) and what the player could see at the
time: hand, resources, Favor, rivals' Favor and what they were allowed to buy.
