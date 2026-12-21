// Player, AI and scripted tests are the same thing: f(view) → Command.
// These policies only read the view: legalActions, validTargets, stats.

import type { Combat } from '../kernel/combat.js';
import type { Command, Id } from '../kernel/types.js';

export function simpleAI(c: Combat, actorId: Id): Command | null {
  const me = c.entity(actorId);
  const legal = c.legalActions(me);
  const enemies = c.living().filter((e) => e.team !== me.team);
  if (!enemies.length) return null;

  if (legal.includes('whirlwind') && enemies.length >= 2) {
    return { kind: 'use', actor: actorId, action: 'whirlwind', targets: c.validTargets(me, 'whirlwind')[0] };
  }
  if (legal.includes('mend')) {
    const hurt = c
      .living(me.team)
      .filter((a) => c.maxOf(a, 'health') - a.res.health >= 10)
      .sort((a, b) => a.res.health / c.maxOf(a, 'health') - b.res.health / c.maxOf(b, 'health'))[0];
    if (hurt) return { kind: 'use', actor: actorId, action: 'mend', targets: [hurt.id] };
  }
  // Focus the enemy that dies soonest; casters first when it's close.
  const target = [...enemies].sort((a, b) => score(a) - score(b))[0];
  return { kind: 'use', actor: actorId, action: 'strike', targets: [target.id] };

  function score(e: { res: Record<string, number>; tags: string[] }) {
    return e.res.health * (e.tags.includes('caster') ? 0.6 : 1);
  }
}
