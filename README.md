# combat-system-kernel

A modular, data-driven RPG combat kernel, proven out through small games.

## MVP 1: The Gauntlet

MVP 1 for the modular RPG combat system: a hero fights 10 waves and picks one upgrade between waves. Combat is automatic; the picks are the game.

### Layout (dependencies point downward only)

| Folder | Layer | What it holds |
| --- | --- | --- |
| `src/kernel` | Kernel | Entities, stat resolver with breakdown, resources, event bus, triggers and reaction queue, effect interpreter, expression language, seeded RNG, content linter |
| `src/ruleset` | Ruleset | Stat and resource tables, the six-phase damage pipeline, `insertPhase` |
| `src/modules` | Modules | `shield` (adds an Absorb phase and a resource), `turnOrder` (round-robin) |
| `src/content` | Content | Attachments, actions, templates, upgrades and waves, as plain data |
| `src/game` | Game | AI policies `f(view) → Command`, the headless `Run`, the browser UI |
| `src/tools` | CLI | Content linter and balance simulator |

### Commands

```bash
npm test               # kernel and game unit tests (Vitest)
npm run lint:content   # validate every id and expression in the content
npm run sim -- 2000    # headless balance runs: win rate per pick strategy
npm run serve          # build to site/ and serve on :8080
```

`npm run build` compiles TypeScript to plain ES modules in `site/js` (no bundler) and copies `public/` beside them. The `site/` folder is what gets published as the artifact.
