# combat-system-kernel

A modular, data-driven RPG combat kernel, proven out through small games.

The kernel is a pure state machine: commands go in, events come out. It knows mechanisms (stats, resources, events, effects, attachments), never content. Swords, fireballs and goblins are data that a game supplies.

## Layout

| Path | What it is |
| --- | --- |
| `src/` | The kernel library, published as `@combat/kernel` |
| `src/kernel/` | Combat state, stat resolver with breakdowns, resources, event bus, triggers and reaction queue, effect interpreter, expression language, seeded RNG, content linter |
| `src/ruleset/` | The default ruleset: stat and resource tables, the six-phase damage pipeline, `insertPhase` |
| `src/modules/` | Optional modules: `withShields` (an Absorb phase plus a resource), `roundRobin` turn order |
| `test/` | Kernel unit tests, run against fixture content of their own |
| `examples/` | MVP games built only on the public API |

Dependencies point one way: examples import `@combat/kernel`; nothing in `src/` imports from `examples/`. The library compiles with `lib: ES2022` and no DOM or Node types, so it can't reach for either.

## Using the kernel

```ts
import { Combat, defaultRuleset, type Content } from '@combat/kernel';

const content: Content = { attachments: {}, actions: { /* … */ }, templates: { /* … */ } };
const combat = Combat.create(defaultRuleset(), content, 42); // seed

const hero = combat.addEntity('hero', 0);
const goblin = combat.addEntity('goblin', 1);

// The only mutator. Everything that happened comes back as events.
const events = combat.submit({ kind: 'use', actor: hero, action: 'strike', targets: [goblin] });

// Read-only view
combat.statBreakdown(combat.entity(hero), 'attack'); // value plus the modifiers behind it
combat.legalActions(combat.entity(hero));
```

## Examples

| Example | What it exercises |
| --- | --- |
| [`examples/gauntlet`](examples/gauntlet) | MVP 1. Auto-battler: 10 waves, one upgrade between each. Stat stack, damage pipeline, triggers, timed buffs, an inserted pipeline phase, a before-death hook, headless balance runs |
| [`examples/buff-juggler`](examples/buff-juggler) | MVP 2. Puzzle duel against a boss with a known pattern, won by timing buffs and debuffs. Event-counted durations, all three stacking modes, pipeline interceptors, a ruleset extended with new resources, player input as a policy, a solver over serialized state |

## Commands

```bash
npm test             # kernel tests and every example's tests
npm run build        # compile the library to dist/ (ES modules plus .d.ts)
npm run typecheck    # library, then each example against the built declarations
```

Each example adds its own commands, such as `npm run gauntlet:serve` or `npm run buff-juggler:sim`. See its README.

## GitHub Pages

The `pages` branch is generated, never edited. On every push to `main`, the [Build pages branch](.github/workflows/pages.yml) workflow runs the tests, runs `npm run pages`, and replaces `pages` with one fresh commit holding:

```
index.html       landing page linking every example
gauntlet/        a clean build of examples/gauntlet
<name>/          one folder per example
```

To add an example to the site, give it an `example.json` (title, label, summary, exercises), a `tsconfig.json` and a `public/` folder. `npm run pages:serve` previews the whole site locally.
