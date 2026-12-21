import { describe, expect, it } from 'vitest';
import { types, world } from './fixture.js';

const timed = (stacking: 'refresh' | 'independent' | { stack: number }) => ({
  buff: {
    name: 'Buff', stacking,
    lifetime: { count: 2, on: 'TurnEnd', of: 'owner' as const },
    modifiers: [{ stat: 'attack', op: 'add' as const, value: 1 }],
  },
});

describe('attachments', () => {
  it('counts lifetime down on the owner\'s events only, then expires', () => {
    const { c, a, b, A } = world({ attachments: timed('refresh') });
    c.submit({ kind: 'apply', target: a, attachment: 'buff' });
    c.submit({ kind: 'signal', event: 'TurnEnd', entity: b }); // someone else's turn: no tick
    expect(A.attachments[0].remaining).toBe(2);
    c.submit({ kind: 'signal', event: 'TurnEnd', entity: a });
    expect(A.attachments[0].remaining).toBe(1);
    const evs = c.submit({ kind: 'signal', event: 'TurnEnd', entity: a });
    expect(types(evs)).toContain('Expired');
    expect(A.attachments).toHaveLength(0);
    expect(c.stat(A, 'attack')).toBe(10);
  });

  it('is time-system agnostic: any event can drive a duration', () => {
    const { c, a, A } = world({
      attachments: { haste: { name: 'Haste', lifetime: { count: 3, on: 'AtbTick', of: 'owner' } } },
    });
    c.submit({ kind: 'apply', target: a, attachment: 'haste' });
    for (let i = 0; i < 2; i++) c.submit({ kind: 'signal', event: 'AtbTick', entity: a });
    expect(A.attachments).toHaveLength(1);
    c.submit({ kind: 'signal', event: 'AtbTick', entity: a });
    expect(A.attachments).toHaveLength(0);
  });

  it('refresh: one instance, duration reset', () => {
    const { c, a, A } = world({ attachments: timed('refresh') });
    c.submit({ kind: 'apply', target: a, attachment: 'buff' });
    c.submit({ kind: 'signal', event: 'TurnEnd', entity: a });
    c.submit({ kind: 'apply', target: a, attachment: 'buff' });
    expect(A.attachments).toHaveLength(1);
    expect(A.attachments[0]).toMatchObject({ remaining: 2, stacks: 1 });
  });

  it('stack(max): one instance, stacks capped, duration reset', () => {
    const { c, a, A } = world({ attachments: timed({ stack: 3 }) });
    for (let i = 0; i < 5; i++) c.submit({ kind: 'apply', target: a, attachment: 'buff' });
    expect(A.attachments).toHaveLength(1);
    expect(A.attachments[0].stacks).toBe(3);
    expect(c.stat(A, 'attack')).toBe(13);
  });

  it('independent: separate instances with their own durations', () => {
    const { c, a, A } = world({ attachments: timed('independent') });
    c.submit({ kind: 'apply', target: a, attachment: 'buff' });
    c.submit({ kind: 'signal', event: 'TurnEnd', entity: a });
    c.submit({ kind: 'apply', target: a, attachment: 'buff' });
    expect(A.attachments.map((x) => x.remaining)).toEqual([1, 2]);
    c.submit({ kind: 'signal', event: 'TurnEnd', entity: a });
    expect(A.attachments.map((x) => x.remaining)).toEqual([1]);
  });

  it('keeps definitions immutable: instances carry all runtime state', () => {
    const { c, a } = world({ attachments: timed({ stack: 3 }) });
    const def = JSON.stringify(c.content.attachments.buff);
    for (let i = 0; i < 3; i++) c.submit({ kind: 'apply', target: a, attachment: 'buff' });
    c.submit({ kind: 'signal', event: 'TurnEnd', entity: a });
    expect(JSON.stringify(c.content.attachments.buff)).toBe(def);
  });

  it('removal clamps resources whose max dropped', () => {
    const { c, a, A } = world({ attachments: { big: { name: 'Big', modifiers: [{ stat: 'max_health', op: 'add', value: 50 }] } } });
    c.submit({ kind: 'apply', target: a, attachment: 'big' });
    c.changeRes(A, 'health', 50, 'test');
    expect(A.res.health).toBe(150);
    c.submit({ kind: 'remove', target: a, attachment: 'big' });
    expect(A.res.health).toBe(100);
  });

  it('grants actions while attached', () => {
    const { c, a, A } = world({
      actions: { kick: { name: 'Kick', targeting: 'enemy', effects: [{ damage: { amount: 1 } }] } },
      attachments: { boots: { name: 'Boots', grants: ['kick'] } },
    });
    expect(c.legalActions(A)).toEqual(['strike']);
    c.submit({ kind: 'apply', target: a, attachment: 'boots' });
    expect(c.legalActions(A)).toEqual(['strike', 'kick']);
    c.submit({ kind: 'remove', target: a, attachment: 'boots' });
    expect(c.legalActions(A)).toEqual(['strike']);
  });
});
