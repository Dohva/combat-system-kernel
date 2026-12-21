// Beam search over player actions. The duel is deterministic, so this can
// prove the puzzle is winnable and show one winning line.

import type { Id } from '@combat/kernel';
import { Duel, MAX_ROUNDS } from './duel.js';

export interface Solution {
  won: boolean;
  actions: Id[];
  heroHealth: number;
  rounds: number;
  explored: number;
}

function key(d: Duel): string {
  return d.combat
    .entities()
    .map((e) => `${Object.values(e.res).map((v) => Math.round(v)).join(',')}|${e.attachments.map((a) => `${a.def}:${a.stacks}:${a.remaining}`).sort().join(';')}`)
    .join('#');
}

function score(d: Duel): number {
  const h = d.hero;
  const b = d.tollkeeper;
  const venom = b.attachments.find((a) => a.def === 'venom');
  const pending = venom ? venom.stacks * 4 * Math.min(venom.remaining ?? 0, 2) : 0;
  return -b.res.health * 2 + h.res.health + pending * 0.8 + h.res.focus * 0.5;
}

/** Search from a position (the opening by default). actions holds the whole line from the opening. */
export function solve(width = 200, from: Duel = new Duel()): Solution {
  let beam = [from.clone()];
  let explored = 0;
  for (let round = from.round; round <= MAX_ROUNDS && beam.length; round++) {
    const next = new Map<string, Duel>();
    const wins: Duel[] = [];
    for (const d of beam) {
      for (const a of d.legal()) {
        const n = d.clone();
        n.play(n.command(a));
        explored++;
        if (n.phase === 'won') wins.push(n);
        else if (n.phase === 'player') next.set(key(n), n);
      }
    }
    if (wins.length) {
      const best = wins.sort((x, y) => y.hero.res.health - x.hero.res.health)[0];
      return { won: true, actions: actionsOf(best), heroHealth: best.hero.res.health, rounds: round, explored };
    }
    beam = [...next.values()].sort((x, y) => score(y) - score(x)).slice(0, width);
  }
  return { won: false, actions: [], heroHealth: 0, rounds: MAX_ROUNDS, explored };
}

export function actionsOf(d: Duel): Id[] {
  return d.history.map((c) => (c.kind === 'use' ? c.action : c.kind));
}
