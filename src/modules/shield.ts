// Shield module: a new resource plus an Absorb phase between Mitigate and Apply.
// Nothing in the kernel or the default pipeline changes.

import type { Ruleset } from '../kernel/combat.js';
import { insertPhase } from '../ruleset/default.js';

export function withShields(r: Ruleset): Ruleset {
  const next = insertPhase(
    r,
    {
      name: 'Absorb',
      run(c, h) {
        const shield = h.target.res.shield ?? 0;
        if (shield <= 0) return;
        const a = Math.min(shield, h.amount);
        c.changeRes(h.target, 'shield', -a, h.cause);
        h.amount -= a;
        h.absorbed = a;
        c.emit({ type: 'Absorbed', source: h.source.id, target: h.target.id, amount: a, left: h.target.res.shield, cause: h.cause });
      },
    },
    { after: 'Mitigate' },
  );
  return { ...next, resources: { ...next.resources, shield: { max: 999, start: 0 } } };
}
