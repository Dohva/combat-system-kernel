// A Gauntlet run: ten waves, one upgrade pick between each. Headless; the UI
// and the balance simulator both drive it. A run is fully determined by its
// seed plus the list of picks, which is what the page saves.

import { Combat } from '../kernel/combat.js';
import { nextRandom } from '../kernel/rng.js';
import type { Id } from '../kernel/types.js';
import { content, upgrades, waves, type Upgrade } from '../content/gauntlet.js';
import { defaultRuleset } from '../ruleset/default.js';
import { withShields } from '../modules/shield.js';
import { roundRobin, type Step } from '../modules/turnOrder.js';
import { simpleAI } from './ai.js';

export const rules = withShields(defaultRuleset());
export const WAVES = waves.length;

export type Phase = 'fight' | 'pick' | 'won' | 'lost';

export class Run {
  readonly combat: Combat;
  readonly hero: Id;
  wave = 0;
  enemies: Id[] = [];
  picks: Id[] = [];
  phase: Phase = 'fight';

  constructor(readonly seed: number) {
    this.combat = Combat.create(rules, content, seed);
    this.hero = this.combat.addEntity('hero', 0);
  }

  /** Spawn the current wave and announce the fight. */
  startWave(): Step {
    for (const id of this.enemies) this.combat.removeEntity(id);
    const list = waves[this.wave];
    const counts: Record<string, number> = {};
    this.enemies = list.map((t) => {
      const n = list.filter((x) => x === t).length;
      counts[t] = (counts[t] ?? 0) + 1;
      const name = content.templates[t].name + (n > 1 ? ` ${'ABC'[counts[t] - 1]}` : '');
      const attachments = this.wave > 0 ? [{ id: 'wave_power', stacks: this.wave }] : [];
      return this.combat.addEntity(t, 1, { name, attachments });
    });
    this.phase = 'fight';
    return { actor: this.hero, events: this.combat.submit({ kind: 'signal', event: 'FightStart', entity: this.hero }) };
  }

  /** The fight as a stream of steps (one per submitted command). Updates phase when it ends. */
  *fight(): Generator<Step> {
    const c = this.combat;
    const over = () => !c.entity(this.hero).alive || this.enemies.every((id) => !c.entity(id).alive);
    yield* roundRobin(c, simpleAI, over);
    if (!c.entity(this.hero).alive || !over()) this.phase = 'lost';
    else this.phase = this.wave === WAVES - 1 ? 'won' : 'pick';
  }

  /** Three upgrade offers: a pure function of seed, wave and earlier picks. */
  offers(): Upgrade[] {
    const rng = { rng: (this.seed * 31 + this.wave * 7919) | 0 };
    const pool = upgrades.filter((u) => !(u.unique && this.picks.includes(u.id)));
    const out: Upgrade[] = [];
    while (out.length < 3 && pool.length) out.push(pool.splice(Math.floor(nextRandom(rng) * pool.length), 1)[0]);
    return out;
  }

  pick(upgradeId: Id): void {
    if (this.phase !== 'pick') throw new Error('Not picking now');
    const u = this.offers().find((o) => o.id === upgradeId);
    if (!u) throw new Error(`"${upgradeId}" is not on offer`);
    this.combat.submit({ kind: 'apply', target: this.hero, attachment: u.attachment });
    this.picks.push(u.id);
    this.wave += 1;
    this.phase = 'fight';
  }

  /** Play the current wave to its end without animation. */
  playWave(): void {
    this.startWave();
    for (const _ of this.fight());
  }
}

/** Rebuild a run from seed + picks, stopping where the player left off. */
export function replay(seed: number, picks: Id[]): Run {
  const run = new Run(seed);
  for (const p of picks) {
    run.playWave();
    if (run.phase !== 'pick') break;
    run.pick(p);
  }
  return run;
}

/** Play a whole run headless with a pick strategy. */
export function playHeadless(seed: number, choose: (offers: Upgrade[], run: Run) => Id): Run {
  const run = new Run(seed);
  for (;;) {
    run.playWave();
    if (run.phase !== 'pick') return run;
    run.pick(choose(run.offers(), run));
  }
}
