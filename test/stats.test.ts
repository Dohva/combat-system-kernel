import { describe, expect, it } from 'vitest';
import { defaultRuleset } from '../src/ruleset/default.js';
import { world } from './fixture.js';

describe('stat resolver', () => {
  it('applies stages in order: base, flat, additive %, multiplicative, clamp', () => {
    const { c, a, A } = world({
      attachments: {
        f1: { name: 'Flat 1', modifiers: [{ stat: 'attack', op: 'add', value: 5 }] },
        p1: { name: 'Pct 1', modifiers: [{ stat: 'attack', op: 'add_pct', value: 0.2 }] },
        p2: { name: 'Pct 2', modifiers: [{ stat: 'attack', op: 'add_pct', value: 0.3 }] },
        m1: { name: 'Mult 1', modifiers: [{ stat: 'attack', op: 'mult_pct', value: 0.5 }] },
        m2: { name: 'Mult 2', modifiers: [{ stat: 'attack', op: 'mult_pct', value: 1 }] },
      },
    });
    for (const id of ['m1', 'p1', 'f1', 'm2', 'p2']) c.submit({ kind: 'apply', target: a, attachment: id });
    // (10 + 5) × (1 + 0.2 + 0.3) × 1.5 × 2: percentages add, multipliers multiply.
    expect(c.stat(A, 'attack')).toBeCloseTo(67.5);
  });

  it('returns a breakdown ordered by stage, whatever the application order', () => {
    const { c, a, A } = world({
      attachments: {
        m: { name: 'Rage', modifiers: [{ stat: 'attack', op: 'mult_pct', value: 0.5 }] },
        f: { name: 'Sword', modifiers: [{ stat: 'attack', op: 'add', value: 5 }] },
      },
    });
    c.submit({ kind: 'apply', target: a, attachment: 'm' });
    c.submit({ kind: 'apply', target: a, attachment: 'f' });
    const b = c.statBreakdown(A, 'attack');
    expect(b.value).toBe(22.5);
    expect(b.lines.map((l) => [l.label, l.op, l.value])).toEqual([
      ['Base', 'base', 10], ['Sword', 'add', 5], ['Rage', 'mult_pct', 0.5],
    ]);
  });

  it('uses the ruleset default when the template has no base value', () => {
    const { c, A } = world();
    expect(c.stat(A, 'crit_mult')).toBe(1.5);
  });

  it('clamps after all modifiers', () => {
    const { c, a, A } = world({ attachments: { lucky: { name: 'Lucky', modifiers: [{ stat: 'crit_chance', op: 'add', value: 3 }] } } });
    c.submit({ kind: 'apply', target: a, attachment: 'lucky' });
    expect(c.stat(A, 'crit_chance')).toBe(1);
  });

  it('applies conditional modifiers only against matching tags, and shows them as inactive otherwise', () => {
    const { c, a, A, B } = world({ attachments: { slayer: { name: 'Slayer', modifiers: [{ stat: 'damage_dealt', op: 'add_pct', value: 0.5, vsTag: 'elite' }] } } });
    c.submit({ kind: 'apply', target: a, attachment: 'slayer' });
    expect(c.stat(A, 'damage_dealt', B)).toBe(1.5); // B is tagged elite
    expect(c.stat(A, 'damage_dealt', A)).toBe(1);
    const lines = c.statBreakdown(A, 'damage_dealt').lines;
    expect(lines[1]).toMatchObject({ label: 'Slayer (vs elite)', active: false });
  });

  it('multiplies modifier values by stacks', () => {
    const { c, a, A } = world({ attachments: { s: { name: 'Stack', stacking: { stack: 5 }, modifiers: [{ stat: 'attack', op: 'add', value: 2 }] } } });
    for (let i = 0; i < 3; i++) c.submit({ kind: 'apply', target: a, attachment: 's' });
    expect(c.stat(A, 'attack')).toBe(16);
  });

  it('supports derived stats as expressions over other stats', () => {
    const rules = defaultRuleset();
    rules.stats.vitality = { base: 12 };
    rules.stats.max_health = { base: '10 * vitality' };
    const { c, a, A } = world({ rules, a: { max_health: undefined as unknown as number }, attachments: { v: { name: 'Vit', modifiers: [{ stat: 'vitality', op: 'add', value: 3 }] } } });
    delete A.base.max_health;
    expect(c.stat(A, 'max_health')).toBe(120);
    c.submit({ kind: 'apply', target: a, attachment: 'v' });
    expect(c.stat(A, 'max_health')).toBe(150);
  });

  it('detects circular stat definitions', () => {
    const rules = defaultRuleset();
    rules.stats.x = { base: 'y' };
    rules.stats.y = { base: 'x' };
    const { c, A } = world({ rules });
    expect(() => c.stat(A, 'x')).toThrow(/Circular/);
  });

  it('throws on unknown stats', () => {
    const { c, A } = world();
    expect(() => c.stat(A, 'charisma')).toThrow(/Unknown stat/);
  });
});
