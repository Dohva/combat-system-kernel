import { describe, expect, it } from 'vitest';
import { Combat } from '../src/kernel/combat.js';
import { roundRobin, type Policy } from '../src/modules/turnOrder.js';
import { world } from './fixture.js';

// A minimal policy, local to the kernel tests: strike the first living enemy.
const strikeFirst: Policy = (c, actor) => {
  const me = c.entity(actor);
  const t = c.validTargets(me, 'strike')[0];
  return t ? { kind: 'use', actor, action: 'strike', targets: t } : null;
};

function duel(seed: number) {
  // Random stats on purpose: misses and crits happen.
  const w = world({ seed, a: { accuracy: 0.8, crit_chance: 0.3 }, b: { accuracy: 0.8, crit_chance: 0.3 } });
  const over = () => !w.A.alive || !w.B.alive;
  for (const _ of roundRobin(w.c, strikeFirst, over));
  return w;
}

describe('determinism and replay', () => {
  it('the same seed gives the same fight, event for event', () => {
    expect(duel(42).c.state.log).toEqual(duel(42).c.state.log);
  });

  it('different seeds give different fights', () => {
    expect(JSON.stringify(duel(1).c.state.log)).not.toBe(JSON.stringify(duel(2).c.state.log));
  });

  it('state survives serialization mid-fight and continues identically', () => {
    const live = world({ seed: 7, a: { accuracy: 0.8, crit_chance: 0.3 } });
    for (let i = 0; i < 3; i++) live.strike(live.a, live.b);
    const copy = Combat.restore(live.c.serialize(), live.c.rules, live.c.content);
    const e1 = live.strike(live.a, live.b);
    const e2 = copy.submit({ kind: 'use', actor: live.a, action: 'strike', targets: [live.b] });
    expect(e2).toEqual(e1);
    expect(copy.state).toEqual(live.c.state);
  });

  it('the event log is plain data with increasing sequence numbers', () => {
    const { c } = duel(3);
    const seqs = c.state.log.map((e) => e.seq);
    expect(seqs).toEqual([...seqs].sort((x, y) => x - y));
    expect(() => JSON.stringify(c.state)).not.toThrow();
  });
});
