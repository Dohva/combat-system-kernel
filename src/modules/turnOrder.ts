// Turn order is a module, not kernel knowledge: host code that decides when to
// send TurnStart/TurnEnd signals and whose command to ask for.

import type { Combat } from '../kernel/combat.js';
import type { Command, GameEvent, Id } from '../kernel/types.js';

export type Policy = (c: Combat, actor: Id) => Command | null;

export interface Step {
  actor: Id;
  events: GameEvent[];
}

/** Round-robin: each living entity in order takes a turn. Yields one step per submit. */
export function* roundRobin(c: Combat, policy: Policy, isOver: () => boolean, maxRounds = 60): Generator<Step> {
  for (let round = 0; round < maxRounds && !isOver(); round++) {
    for (const id of [...c.state.order]) {
      const e = c.state.entities[id];
      if (!e?.alive) continue;
      yield { actor: id, events: c.submit({ kind: 'signal', event: 'TurnStart', entity: id }) };
      if (isOver()) return;
      if (e.alive) {
        const cmd = policy(c, id);
        if (cmd) yield { actor: id, events: c.submit(cmd) };
        if (isOver()) return;
      }
      if (e.alive) yield { actor: id, events: c.submit({ kind: 'signal', event: 'TurnEnd', entity: id }) };
      if (isOver()) return;
    }
  }
}
