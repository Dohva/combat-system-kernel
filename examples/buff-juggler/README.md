# Buff Juggler (MVP 2)

A turn-based puzzle duel. The Warden faces the Tollkeeper, a clockwork bell that always follows the same four-step pattern, and the next steps are always on screen:

| Step | What it does |
| --- | --- |
| Swipe | A normal hit |
| Wind up | +5 armour until the end of its next turn |
| Toll | Triple damage, and it shakes off all Venom |
| Recoil | Exposed: takes double damage until the end of its next turn |

At half health it overwinds once (+30% attack). You get one action a turn and 3 focus a turn, and you have almost no direct damage, so the duel is won by timing: brace for the Toll, kindle before the Recoil window, keep Venom stacked between Tolls. You lose after 20 rounds.

There is no randomness: hit and crit chances are fixed, so a duel is exactly its list of moves. That is what makes undo, resume-after-reload and the solver work.

## What it exercises

| Kernel feature | Where |
| --- | --- |
| Durations counted by events | Every buff counts the owner's `TurnEnd`s |
| `refresh` stacking | Brace, Kindle, Frail, Wind up, Exposed |
| `stack(max)` stacking | Venom, up to 5 |
| `independent` stacking | Regrowth: overlapping casts, each with its own timer |
| `before` pipeline interceptors | Brace (×0.4) and Exposed (×2) edit the context at Calculate |
| Removing attachments by effect | Toll removes Venom |
| Conditional, limited trigger | Cracked casing applies Overwound once, at half health |
| Ruleset extension | The example adds `focus` and `cycle` resources to the default ruleset |
| Player input as a policy | A click becomes a `Command`; the boss is a scripted policy that reads only the view |
| Serializable state | The solver clones duels through `serialize` and `restore` |

## Commands (run from the repository root)

```bash
npm run buff-juggler:serve   # build to examples/buff-juggler/site and serve on :8080
npm run buff-juggler:sim     # scripted strategies against the solver
```

`npm run buff-juggler:sim` shows how the balance sits: jabbing, Venom spam and a sensible script all lose; the solver wins with a few health to spare. `test/duel.test.ts` keeps one winning line as a regression check, so a balance change that makes the puzzle unwinnable fails the tests.
