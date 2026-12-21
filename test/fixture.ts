// A tiny world for kernel tests: deterministic stats (no misses, no crits
// unless asked) and only the attachments each test defines.

import { Combat, type Ruleset } from '../src/kernel/combat.js';
import type { ActionDef, AttachmentDef, Content, EntityTemplate, GameEvent } from '../src/kernel/types.js';
import { defaultRuleset } from '../src/ruleset/default.js';

export const sure = { accuracy: 1, evasion: 0, crit_chance: 0 };

export function world(opts: {
  attachments?: Record<string, AttachmentDef>;
  actions?: Record<string, ActionDef>;
  a?: Partial<EntityTemplate['stats']>;
  b?: Partial<EntityTemplate['stats']>;
  aPassives?: string[];
  bPassives?: string[];
  rules?: Ruleset;
  seed?: number;
} = {}) {
  const content: Content = {
    attachments: opts.attachments ?? {},
    actions: {
      strike: { name: 'Strike', targeting: 'enemy', effects: [{ damage: { amount: 'source.attack' } }] },
      ...opts.actions,
    },
    templates: {
      a: { name: 'A', stats: { max_health: 100, attack: 10, ...sure, ...opts.a } as Record<string, number>, resources: ['health', 'rage'], actions: ['strike'], passives: opts.aPassives },
      b: { name: 'B', tags: ['elite'], stats: { max_health: 100, attack: 10, ...sure, ...opts.b } as Record<string, number>, resources: ['health', 'rage'], actions: ['strike'], passives: opts.bPassives },
    },
  };
  const c = Combat.create(opts.rules ?? defaultRuleset(), content, opts.seed ?? 1);
  const a = c.addEntity('a', 0);
  const b = c.addEntity('b', 1);
  const strike = (from: string, to: string) => c.submit({ kind: 'use', actor: from, action: 'strike', targets: [to] });
  return { c, a, b, A: c.entity(a), B: c.entity(b), strike };
}

export const types = (evs: GameEvent[]) => evs.map((e) => e.type);
