import { describe, expect, it } from 'vitest';
import { DEPTH_CAP } from '../src/kernel/combat.js';
import type { AttachmentDef } from '../src/kernel/types.js';
import { types, world } from './fixture.js';

// The doc's two motivating examples.
const rings: Record<string, AttachmentDef> = {
  bloodthirst: {
    name: 'Bloodthirst ring',
    triggers: [{ on: 'HitResolved', role: 'source', when: 'event.crit', effects: [{ heal: { target: 'self', amount: 'event.damage * 0.5' } }] }],
  },
  thornmail: {
    name: 'Thornmail',
    triggers: [{ on: 'HitResolved', role: 'target', when: 'event.crit', effects: [{ apply: { attachment: 'bracing', target: 'self' } }] }],
  },
  bracing: { name: 'Bracing', modifiers: [{ stat: 'damage_reduction', op: 'add', value: 3 }] },
};

describe('triggers', () => {
  it('"when you crit another" and "when you are crit" are the same event with different roles', () => {
    const { c, a, b, A, B, strike } = world({ attachments: rings, a: { crit_chance: 1 }, aPassives: ['bloodthirst'], bPassives: ['thornmail'] });
    A.res.health = 50;
    const evs = strike(a, b);
    // 10 × 1.5 crit = 15 damage; A heals 7.5; B gains Bracing.
    expect(B.res.health).toBe(85);
    expect(A.res.health).toBe(57.5);
    expect(B.attachments.map((x) => x.def)).toContain('bracing');
    expect(types(evs)).toEqual(['ActionUsed', 'HitResolved', 'DamageDealt', 'Healed', 'Applied']);
  });

  it('does not fire when the condition is false', () => {
    const { a, b, A, strike } = world({ attachments: rings, aPassives: ['bloodthirst'] });
    A.res.health = 50;
    strike(a, b);
    expect(A.res.health).toBe(50);
  });

  it('every event carries a cause pointer', () => {
    const { a, b, A, strike } = world({ attachments: rings, a: { crit_chance: 1 }, aPassives: ['bloodthirst'], bPassives: ['thornmail'] });
    A.res.health = 50;
    const evs = strike(a, b);
    expect(evs.map((e) => e.cause)).toEqual(['strike', 'strike', 'strike', 'bloodthirst', 'thornmail']);
  });

  it('runs after-reactions FIFO, ordered by priority then application order', () => {
    const log: string[] = [];
    const mk = (tag: string, priority?: number): AttachmentDef => ({
      name: tag,
      triggers: [{ on: 'Ping', role: 'owner', priority, effects: [{ modify_resource: { resource: 'rage', delta: 1 } }] }],
    });
    const { c, a, A } = world({ attachments: { first: mk('first'), second: mk('second'), urgent: mk('urgent', -1) } });
    for (const id of ['first', 'second', 'urgent']) c.submit({ kind: 'apply', target: a, attachment: id });
    const evs = c.submit({ kind: 'signal', event: 'Ping', entity: a });
    for (const e of evs) if (e.type === 'ResourceChanged') log.push(e.cause);
    expect(log).toEqual(['urgent', 'first', 'second']);
    expect(A.res.rage).toBe(3);
  });

  it('stops infinite trigger loops at the depth cap', () => {
    // Two entities that reflect every hit back at each other, forever.
    const reflect: AttachmentDef = {
      name: 'Reflect',
      triggers: [{ on: 'HitResolved', role: 'target', effects: [{ damage: { target: 'source', amount: 1, pure: true } }] }],
    };
    const { c, a, b, strike } = world({ attachments: { reflect }, aPassives: ['reflect'], bPassives: ['reflect'] });
    const evs = strike(a, b);
    const hits = evs.filter((e) => e.type === 'HitResolved').length;
    expect(hits).toBe(1 + DEPTH_CAP);
    expect(types(evs)).toContain('ReactionCapped');
    expect(c.entity(a).alive && c.entity(b).alive).toBe(true);
  });

  it('limit { per: TurnStart } fires once until the owner\'s next turn', () => {
    const { c, a, A } = world({
      attachments: { once: { name: 'Once', triggers: [{ on: 'Ping', role: 'owner', limit: { per: 'TurnStart' }, effects: [{ modify_resource: { resource: 'rage', delta: 5 } }] }] } },
      aPassives: ['once'],
    });
    c.submit({ kind: 'signal', event: 'Ping', entity: a });
    c.submit({ kind: 'signal', event: 'Ping', entity: a });
    expect(A.res.rage).toBe(5);
    c.submit({ kind: 'signal', event: 'TurnStart', entity: a });
    c.submit({ kind: 'signal', event: 'Ping', entity: a });
    expect(A.res.rage).toBe(10);
  });

  it('dead entities\' triggers do not fire', () => {
    const { c, a, b, A, B, strike } = world({ attachments: rings, a: { crit_chance: 1 }, bPassives: ['thornmail'] });
    B.res.health = 1;
    strike(a, b);
    expect(B.alive).toBe(false);
    expect(B.attachments.some((x) => x.def === 'bracing')).toBe(false);
    expect(A.alive).toBe(true);
    void c;
  });
});
