import { describe, expect, it } from 'vitest';
import { lintContent } from '@combat/kernel';
import type { GameEvent, Id } from '@combat/kernel';
import { content, customEvents, PATTERN } from '../src/content.js';
import { bossIntent, Duel, playWith, rules } from '../src/duel.js';
import { solve } from '../src/solver.js';

/** A winning line found by the solver. Kept as a regression check on balance. */
const WINNING_LINE = 'venom regrowth kindle venom jab venom kindle venom jab venom brace venom venom regrowth venom'.split(' ');

const play = (d: Duel, a: Id) => d.play(d.command(a)).flatMap((s) => s.events);
const bossActions = (evs: GameEvent[], d: Duel) =>
  evs.filter((e) => e.type === 'ActionUsed' && e.source === d.boss).map((e) => e.action);
const count = (d: Duel, who: 'hero' | 'tollkeeper', def: string) => d[who].attachments.filter((a) => a.def === def);

describe('buff juggler content', () => {
  it('passes the linter against the extended ruleset', () => {
    expect(lintContent(rules, content, customEvents)).toEqual([]);
  });

  it('extends the default ruleset with its own resources', () => {
    expect(Object.keys(rules.resources)).toEqual(expect.arrayContaining(['health', 'focus', 'cycle']));
  });
});

describe('the duel', () => {
  it('starts on the player\'s turn with 3 focus and a visible intent', () => {
    const d = new Duel();
    expect(d.phase).toBe('player');
    expect(d.hero.res.focus).toBe(3);
    expect(bossIntent(d.tollkeeper)).toBe('swipe');
  });

  it('the boss always does what its intent said', () => {
    const d = new Duel();
    for (let i = 0; i < 8; i++) {
      const said = bossIntent(d.tollkeeper);
      expect(bossActions(play(d, 'jab'), d)).toEqual([said]);
    }
    expect(PATTERN.length).toBe(4);
  });

  it('refuses actions the player cannot pay for', () => {
    const d = new Duel();
    expect(d.legal()).toEqual(['jab', 'brace', 'kindle', 'regrowth', 'venom', 'frail']);
    play(d, 'regrowth'); // 3 → 0 focus, then +3
    play(d, 'venom'); // 3 → 0, then +3
    d.hero.res.focus = 1;
    expect(d.legal()).toEqual(['jab']);
    expect(() => d.play(d.command('brace'))).toThrow(/cannot use/);
  });
});

describe('stacking modes', () => {
  it('refresh: bracing again resets the timer instead of stacking', () => {
    const d = new Duel();
    play(d, 'brace');
    expect(count(d, 'hero', 'braced')[0].remaining).toBe(1); // lasts to the end of your next turn
    play(d, 'brace'); // recast on that next turn: reset to 2, then this turn's end ticks it
    const braced = count(d, 'hero', 'braced');
    expect(braced).toHaveLength(1);
    expect(braced[0]).toMatchObject({ stacks: 1, remaining: 1 });
    play(d, 'jab');
    expect(count(d, 'hero', 'braced')).toHaveLength(0);
  });

  it('stack(5): venom caps at five stacks, and Toll shakes it all off', () => {
    const d = new Duel();
    d.hero.res.focus = 10;
    for (let i = 0; i < 2; i++) play(d, 'venom');
    expect(count(d, 'tollkeeper', 'venom')[0].stacks).toBe(2);
    expect(bossIntent(d.tollkeeper)).toBe('toll');
    play(d, 'venom');
    expect(count(d, 'tollkeeper', 'venom')).toHaveLength(0);

    const e = new Duel();
    for (let i = 0; i < 7; i++) {
      e.hero.res.focus = 10;
      e.tollkeeper.res.cycle = 0; // never reach Toll in this test
      play(e, 'venom');
    }
    expect(count(e, 'tollkeeper', 'venom')[0].stacks).toBe(5);
  });

  it('independent: each Regrowth runs on its own timer', () => {
    const d = new Duel();
    play(d, 'regrowth');
    d.hero.res.focus = 10;
    play(d, 'regrowth');
    expect(count(d, 'hero', 'regrowth').map((a) => a.remaining)).toEqual([1, 2]);
  });
});

describe('timing', () => {
  it('Brace cuts the Toll to 40%', () => {
    const toll = (brace: boolean) => {
      const d = new Duel();
      play(d, 'jab');
      play(d, 'jab');
      const before = d.hero.res.health;
      play(d, brace ? 'brace' : 'jab');
      return before - d.hero.res.health;
    };
    expect(toll(false)).toBe(27);
    expect(toll(true)).toBe(11);
  });

  it('Wind up armour blunts jabs, Recoil exposure doubles them, Kindle adds 8', () => {
    const d = new Duel();
    const dealt = (evs: GameEvent[]) =>
      evs.filter((e) => e.type === 'DamageDealt' && e.source === d.player && !(e.tags as string[]).includes('poison')).map((e) => e.amount);
    expect(dealt(play(d, 'jab'))).toEqual([5]); // vs swipe turn
    expect(dealt(play(d, 'jab'))).toEqual([5]); // wound up only after this
    expect(dealt(play(d, 'kindle'))).toEqual([]); // boss Tolls; armour wears off
    expect(dealt(play(d, 'jab'))).toEqual([13]); // 5 + 8; boss Recoils after this
    expect(dealt(play(d, 'jab'))).toEqual([26]); // (5 + 8) × 2 while exposed
  });

  it('overwinds once, at half health', () => {
    const d = new Duel();
    d.tollkeeper.res.health = 82;
    play(d, 'jab');
    expect(count(d, 'tollkeeper', 'overwound')).toHaveLength(1);
    play(d, 'jab');
    expect(count(d, 'tollkeeper', 'overwound')).toHaveLength(1);
  });
});

describe('solving', () => {
  it('jabbing alone loses', () => {
    expect(playWith(() => 'jab').phase).toBe('lost');
  });

  it('the known winning line still wins', () => {
    let i = 0;
    const d = playWith(() => WINNING_LINE[i++]);
    expect(d.phase).toBe('won');
    expect(d.hero.res.health).toBeGreaterThan(0);
  });

  it('undo is replay without the last command', () => {
    const d = new Duel();
    for (const a of WINNING_LINE.slice(0, 6)) play(d, a);
    const before = Duel.replay(d.history.slice(0, 5));
    const fresh = new Duel();
    for (const a of WINNING_LINE.slice(0, 5)) play(fresh, a);
    expect(before.combat.state).toEqual(fresh.combat.state);
  });

  it('the solver finds a win from the opening', { timeout: 60_000 }, () => {
    const s = solve(200);
    expect(s.won).toBe(true);
    let i = 0;
    expect(playWith(() => s.actions[i++]).phase).toBe('won');
  });
});
