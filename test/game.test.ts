import { describe, expect, it } from 'vitest';
import { lintContent } from '../src/kernel/lint.js';
import { content, customEvents, upgrades } from '../src/content/gauntlet.js';
import { playHeadless, replay, rules, Run, WAVES } from '../src/game/run.js';

describe('content linter', () => {
  it('passes the shipped content', () => {
    expect(lintContent(rules, content, customEvents)).toEqual([]);
  });

  it('names the exact path of a broken reference', () => {
    const broken = structuredClone(content);
    broken.attachments.berserker.grants = ['whirlwnd'];
    broken.attachments.bloodthirst.triggers![0].effects = [{ heal: { target: 'self', amount: 'event.damage * self.helth' } }];
    broken.templates.hero.passives = ['second_breath', 'nope'];
    broken.attachments.thornmail.triggers![0].on = 'HitResolvd';
    expect(lintContent(rules, broken, customEvents)).toEqual([
      'attachments.bloodthirst.triggers[0].effects[0].heal.amount: unknown stat or resource "helth"',
      'attachments.thornmail.triggers[0]: unknown event "HitResolvd"',
      'attachments.berserker.grants: unknown action "whirlwnd"',
      'templates.hero.passives: unknown attachment "nope"',
    ]);
  });

  it('reports expressions that do not parse', () => {
    const broken = structuredClone(content);
    broken.actions.strike.effects = [{ damage: { amount: 'source.attack *' } }];
    expect(lintContent(rules, broken, customEvents)[0]).toMatch(/^actions\.strike\.effects\[0\]\.damage\.amount: Unexpected end/);
  });
});

describe('a gauntlet run', () => {
  it('plays to the end headless', () => {
    const run = playHeadless(5, (o) => o[0].id);
    expect(['won', 'lost']).toContain(run.phase);
  });

  it('offers three distinct upgrades, deterministically, never a unique one twice', () => {
    const run = playHeadless(11, (o) => (o.find((u) => u.unique) ?? o[0]).id);
    const again = replay(11, run.picks);
    expect(again.picks).toEqual(run.picks);
    expect(new Set(run.picks.filter((p) => upgrades.find((u) => u.id === p)!.unique)).size)
      .toBe(run.picks.filter((p) => upgrades.find((u) => u.id === p)!.unique).length);
    const fresh = new Run(11);
    expect(fresh.offers().length).toBe(3);
    expect(new Set(fresh.offers().map((o) => o.id)).size).toBe(3);
  });

  it('replaying seed + picks reproduces the same state', () => {
    const run = playHeadless(21, (o) => o[1].id);
    const re = replay(21, run.picks);
    re.playWave();
    expect(re.combat.state).toEqual(run.combat.state);
  });

  it('picking an upgrade that is not offered is refused', () => {
    const run = new Run(3);
    run.playWave();
    if (run.phase === 'pick') expect(() => run.pick('definitely_not')).toThrow(/not on offer/);
  });

  it('is beatable: some seeds win with a sensible strategy', () => {
    let wins = 0;
    for (let s = 1; s <= 60; s++) if (playHeadless(s, (o) => o[0].id).phase === 'won') wins++;
    expect(wins).toBeGreaterThan(0);
    expect(WAVES).toBe(10);
  });
});
