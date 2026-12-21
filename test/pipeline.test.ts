import { describe, expect, it } from 'vitest';
import { withShields } from '../src/modules/shield.js';
import { defaultRuleset, insertPhase } from '../src/ruleset/default.js';
import { types, world } from './fixture.js';

describe('damage pipeline', () => {
  it('runs phases in order: calculate, mitigate, apply, resolve', () => {
    const { a, b, B, strike } = world({ b: { damage_reduction: 3 } });
    const evs = strike(a, b);
    expect(B.res.health).toBe(93);
    expect(evs.find((e) => e.type === 'DamageDealt')).toMatchObject({ source: a, target: b, amount: 7, crit: false, left: 93 });
  });

  it('a miss cancels the rest of the pipeline', () => {
    const { a, b, B, strike } = world({ a: { accuracy: 0 } });
    const evs = strike(a, b);
    expect(types(evs)).toEqual(['ActionUsed', 'Missed']);
    expect(B.res.health).toBe(100);
  });

  it('crits multiply by crit_mult', () => {
    const { a, b, B, strike } = world({ a: { crit_chance: 1, crit_mult: 2 } });
    strike(a, b);
    expect(B.res.health).toBe(80);
  });

  it('always deals at least 1 damage after mitigation', () => {
    const { a, b, B, strike } = world({ b: { damage_reduction: 50 } });
    strike(a, b);
    expect(B.res.health).toBe(99);
  });

  it('pure damage skips hit, crit and reduction', () => {
    const { c, a, b, B } = world({
      a: { accuracy: 0, crit_chance: 1 }, b: { damage_reduction: 5 },
      actions: { burn: { name: 'Burn', targeting: 'enemy', effects: [{ damage: { amount: 4, pure: true } }] } },
      attachments: { pyro: { name: 'Pyro', grants: ['burn'] } }, aPassives: ['pyro'],
    });
    c.submit({ kind: 'use', actor: a, action: 'burn', targets: [b] });
    expect(B.res.health).toBe(96);
  });

  it('"before" interceptors can modify the context', () => {
    const { a, b, B, strike } = world({
      attachments: { parry: { name: 'Parry', triggers: [{ on: 'Calculate', timing: 'before', role: 'target', effects: [{ modify_context: { op: 'mul', value: 0.5 } }] }] } },
      bPassives: ['parry'],
    });
    strike(a, b);
    expect(B.res.health).toBe(95);
  });

  it('"before" interceptors can cancel', () => {
    const { a, b, B, strike } = world({
      attachments: { wall: { name: 'Wall', triggers: [{ on: 'Apply', timing: 'before', role: 'target', effects: [{ cancel: true }] }] } },
      bPassives: ['wall'],
    });
    const evs = strike(a, b);
    expect(B.res.health).toBe(100);
    expect(types(evs)).toEqual(['ActionUsed']);
  });

  it('a module can insert a phase without touching anything else', () => {
    const rules = withShields(defaultRuleset());
    expect(rules.phases.map((p) => p.name)).toEqual(['HitCheck', 'CritCheck', 'Calculate', 'Mitigate', 'Absorb', 'Apply', 'Resolve']);
    const { c, a, b, B, strike } = world({ rules });
    B.res.shield = 6;
    const evs = strike(a, b);
    expect(B.res.shield).toBe(0);
    expect(B.res.health).toBe(96);
    expect(types(evs)).toEqual(['ActionUsed', 'Absorbed', 'HitResolved', 'DamageDealt']);
    void c;
  });

  it('insertPhase rejects an unknown anchor', () => {
    expect(() => insertPhase(defaultRuleset(), { name: 'X', run() {} }, { after: 'Nope' })).toThrow(/No phase/);
  });
});

describe('death', () => {
  it('is checked at the end of the effect, then emitted', () => {
    const { a, b, B, strike } = world({ b: { max_health: 5 } });
    const evs = strike(a, b);
    expect(B.alive).toBe(false);
    expect(types(evs)).toEqual(['ActionUsed', 'HitResolved', 'DamageDealt', 'Died']);
  });

  it('has a "before" hook so cheat-death is possible', () => {
    const { a, b, B, strike } = world({
      b: { max_health: 5 },
      attachments: {
        undying: {
          name: 'Undying',
          triggers: [{ on: 'Died', timing: 'before', role: 'target', limit: { per: 'FightStart' }, effects: [{ heal: { target: 'self', amount: 3 } }, { cancel: true }] }],
        },
      },
      bPassives: ['undying'],
    });
    const evs = strike(a, b);
    expect(B.alive).toBe(true);
    expect(B.res.health).toBe(3);
    expect(types(evs)).toContain('DiedPrevented');
    strike(a, b); // limited to once: this time it dies
    expect(B.alive).toBe(false);
  });

  it('cancelling without restoring health does not prevent death', () => {
    const { a, b, B, strike } = world({
      b: { max_health: 5 },
      attachments: { fake: { name: 'Fake', triggers: [{ on: 'Died', timing: 'before', role: 'target', effects: [{ cancel: true }] }] } },
      bPassives: ['fake'],
    });
    strike(a, b);
    expect(B.alive).toBe(false);
  });

  it('dead entities cannot act or be targeted', () => {
    const { c, a, b, B, strike } = world({ b: { max_health: 5 } });
    strike(a, b);
    expect(c.legalActions(B)).toEqual([]);
    expect(c.validTargets(c.entity(a), 'strike')).toEqual([]);
    expect(() => strike(b, a)).toThrow();
    void B;
  });
});
