import { describe, expect, it } from 'vitest';
import { world } from './fixture.js';

const actions = {
  smash: { name: 'Smash', cost: { rage: 30 }, targeting: 'enemy' as const, effects: [{ damage: { amount: 'source.attack * 2' } }] },
  heal_self: { name: 'Bandage', targeting: 'self' as const, effects: [{ heal: { target: 'self' as const, amount: 20 } }] },
  gamble: { name: 'Gamble', targeting: 'enemy' as const, effects: [{ chance: { p: 0.5, then: [{ damage: { amount: 50 } }] } }] },
};
const attachments = { kit: { name: 'Kit', grants: ['smash', 'heal_self', 'gamble'] } };

describe('actions and costs', () => {
  it('an action is only legal when its cost can be paid', () => {
    const { c, a, A } = world({ actions, attachments, aPassives: ['kit'] });
    expect(c.legalActions(A)).not.toContain('smash');
    A.res.rage = 30;
    expect(c.legalActions(A)).toContain('smash');
    void a;
  });

  it('pays the cost, then runs the effects', () => {
    const { c, a, b, A, B } = world({ actions, attachments, aPassives: ['kit'] });
    A.res.rage = 45;
    c.submit({ kind: 'use', actor: a, action: 'smash', targets: [b] });
    expect(A.res.rage).toBe(15);
    expect(B.res.health).toBe(80);
  });

  it('rejects illegal actions and invalid targets instead of guessing', () => {
    const { c, a, b } = world({ actions, attachments, aPassives: ['kit'] });
    expect(() => c.submit({ kind: 'use', actor: a, action: 'smash', targets: [b] })).toThrow(/cannot use/);
    expect(() => c.submit({ kind: 'use', actor: a, action: 'strike', targets: [a] })).toThrow(/Invalid targets/);
    expect(() => c.submit({ kind: 'use', actor: a, action: 'heal_self', targets: [b] })).toThrow(/Invalid targets/);
  });

  it('heals are capped at max and only report what was healed', () => {
    const { c, a, A } = world({ actions, attachments, aPassives: ['kit'] });
    A.res.health = 90;
    const evs = c.submit({ kind: 'use', actor: a, action: 'heal_self', targets: [a] });
    expect(A.res.health).toBe(100);
    expect(evs.find((e) => e.type === 'Healed')).toMatchObject({ amount: 10 });
  });

  it('chance effects roll on the seeded RNG', () => {
    const outcomes = [1, 2, 3, 4, 5, 6, 7, 8].map((seed) => {
      const { c, a, b, B } = world({ actions, attachments, aPassives: ['kit'], seed });
      c.submit({ kind: 'use', actor: a, action: 'gamble', targets: [b] });
      return B.res.health;
    });
    expect(new Set(outcomes)).toEqual(new Set([50, 100]));
  });
});
