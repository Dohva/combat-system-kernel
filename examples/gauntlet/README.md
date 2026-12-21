# The Gauntlet (MVP 1)

A hero fights 10 waves and picks one upgrade between waves. Combat is automatic; the picks are the game. Each upgrade is labelled with the part of the kernel it exercises.

It uses only the public API of `@combat/kernel`.

## Layout

| Path | What it holds |
| --- | --- |
| `src/content/` | Attachments, actions, templates, upgrades and waves, as plain data |
| `src/game/run.ts` | A headless run: waves, offers, picks. Fully determined by seed plus picks |
| `src/game/ai.ts` | AI policies, `f(view) → Command` |
| `src/game/main.ts`, `sprites.ts` | The browser UI, which only plays back the event log |
| `src/tools/` | Content linter and balance simulator CLIs |
| `public/` | The page and its styles. An import map points `@combat/kernel` at `./lib/index.js` |
| `test/` | Content lint, determinism and replay of whole runs |

## Commands (run from the repository root)

```bash
npm run gauntlet:serve        # build to examples/gauntlet/site and serve on :8080
npm run gauntlet:lint         # validate every id and expression in the content
npm run gauntlet:sim -- 2000  # headless balance runs: win rate per pick strategy
```

`gauntlet:build` compiles the library to `dist/`, compiles this example to `site/js`, then copies `public/` and `dist/` (as `site/lib`) beside it. The `site/` folder is what gets published as the playable artifact.
