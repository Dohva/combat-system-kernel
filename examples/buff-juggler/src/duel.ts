// A headless Buff Juggler duel. Turn order is host code here (the player's
// turn waits for input), and the boss is a scripted policy that reads only
// the view. A duel is fully determined by the player's command list.

import { Combat, defaultRuleset } from '@combat/kernel';
import type { Command, Entity, Id, Policy, Ruleset, Step } from '@combat/kernel';
import { content, PATTERN } from './content.js';

/** The default ruleset, extended with this example's own resources. */
export const rules: Ruleset = (() => {
  const r = defaultRuleset();
  r.resources.focus = { max: 10, start: 0 };
  r.resources.cycle = { max: 999, start: 0 };
  return r;
})();

export const MAX_ROUNDS = 20;

export type Phase = 'player' | 'won' | 'lost';

export function bossIntent(boss: Entity, ahead = 0): Id {
  return PATTERN[(boss.res.cycle + ahead) % PATTERN.length];
}

export const bossPolicy: Policy = (c, id) => {
  const boss = c.entity(id);
  const action = bossIntent(boss);
  const targets = c.validTargets(boss, action)[0];
  return targets ? { kind: 'use', actor: id, action, targets } : null;
};

export class Duel {
  readonly combat: Combat;
  readonly player: Id;
  readonly boss: Id;
  round = 1;
  phase: Phase = 'player';
  history: Command[] = [];
  /** Events from the start of the fight up to the player's first decision. */
  readonly opening: Step[];

  constructor() {
    this.combat = Combat.create(rules, content, 1);
    this.player = this.combat.addEntity('warden', 0);
    this.boss = this.combat.addEntity('tollkeeper', 1);
    this.opening = [{ actor: this.player, events: this.combat.submit({ kind: 'signal', event: 'TurnStart', entity: this.player }) }];
  }

  /** Rebuild a duel from its player commands (undo is replay minus the last one). */
  static replay(commands: Command[]): Duel {
    const d = new Duel();
    for (const cmd of commands) d.play(cmd);
    return d;
  }

  /** An independent copy, via the kernel's serializable state. */
  clone(): Duel {
    const d = Object.create(Duel.prototype) as Duel;
    Object.assign(d, {
      combat: Combat.restore(this.combat.serialize(), rules, content),
      player: this.player, boss: this.boss, round: this.round, phase: this.phase,
      history: [...this.history], opening: [],
    });
    return d;
  }

  get hero(): Entity {
    return this.combat.entity(this.player);
  }

  get tollkeeper(): Entity {
    return this.combat.entity(this.boss);
  }

  legal(): Id[] {
    return this.phase === 'player' ? this.combat.legalActions(this.hero) : [];
  }

  /** The command for an action, with its only possible target (every action here has one). */
  command(action: Id): Command {
    const targets = this.combat.validTargets(this.hero, action)[0];
    return { kind: 'use', actor: this.player, action, targets };
  }

  /** Player acts, then the boss takes its turn, then the player's next turn starts. */
  play(cmd: Command): Step[] {
    if (this.phase !== 'player') throw new Error('The duel is over');
    const c = this.combat;
    const steps: Step[] = [];
    const go = (actor: Id, command: Command) => {
      steps.push({ actor, events: c.submit(command) });
      return this.settle();
    };
    this.history.push(cmd);
    if (go(this.player, cmd)) return steps;
    if (go(this.player, { kind: 'signal', event: 'TurnEnd', entity: this.player })) return steps;
    if (go(this.boss, { kind: 'signal', event: 'TurnStart', entity: this.boss })) return steps;
    const bossCmd = bossPolicy(c, this.boss);
    if (bossCmd && go(this.boss, bossCmd)) return steps;
    if (go(this.boss, { kind: 'signal', event: 'TurnEnd', entity: this.boss })) return steps;
    this.round += 1;
    if (this.round > MAX_ROUNDS) {
      this.phase = 'lost';
      return steps;
    }
    go(this.player, { kind: 'signal', event: 'TurnStart', entity: this.player });
    return steps;
  }

  /** Returns true when the duel has ended. */
  private settle(): boolean {
    if (!this.hero.alive) this.phase = 'lost';
    else if (!this.tollkeeper.alive) this.phase = 'won';
    return this.phase !== 'player';
  }
}

/** Play a whole duel with a player policy (a script, a heuristic, a test). */
export function playWith(policy: (d: Duel) => Id): Duel {
  const d = new Duel();
  while (d.phase === 'player') d.play(d.command(policy(d)));
  return d;
}
