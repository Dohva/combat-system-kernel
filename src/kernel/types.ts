// Kernel vocabulary. The kernel knows mechanisms (stats, resources, events,
// effects, attachments), never content (swords, fireballs).

export type Id = string;
/** A number, or a tiny expression such as "source.attack * 1.5". */
export type Expr = number | string;

export interface StatDef {
  base: Expr;
  clamp?: [number, number];
}

export interface ResourceDef {
  max: Expr;
  start: 'full' | number;
  min?: number;
  /** Event emitted when the resource reaches zero. "Died" also marks the entity dead. */
  onZero?: string;
}

/** Fixed stat stages: base → flat add → additive % (summed) → multiplicative → clamp. */
export type ModOp = 'add' | 'add_pct' | 'mult_pct';

export interface Modifier {
  stat: Id;
  op: ModOp;
  value: Expr;
  /** Only applies when the stat is queried against an entity with this tag. */
  vsTag?: string;
}

export type Lifetime = 'permanent' | { count: number; on: string; of: 'owner' };
export type Stacking = 'refresh' | 'independent' | { stack: number };
export type Role = 'source' | 'target' | 'owner' | 'any';

export interface TriggerDef {
  on: string;
  role: Role;
  timing?: 'before' | 'after';
  when?: string;
  effects: Effect[];
  priority?: number;
  /** Fire at most once until the owner receives this event again (e.g. TurnStart). */
  limit?: { per: string };
}

export interface AttachmentDef {
  name: string;
  description?: string;
  modifiers?: Modifier[];
  triggers?: TriggerDef[];
  grants?: Id[];
  tags?: string[];
  lifetime?: Lifetime;
  stacking?: Stacking;
}

/** Relational selectors only: effects never ask anyone to pick. */
export type Selector = 'self' | 'source' | 'target' | 'applier' | 'enemies' | 'allies';

export type Effect =
  | { damage: { amount: Expr; target?: Selector; tags?: string[]; pure?: boolean; by?: 'self' | 'applier' } }
  | { heal: { amount: Expr; target?: Selector } }
  | { modify_resource: { resource: Id; delta: Expr; target?: Selector } }
  | { apply: { attachment: Id; target?: Selector } }
  | { remove: { attachment: Id; target?: Selector } }
  | { chance: { p: Expr; then: Effect[] } }
  | { modify_context: { op: 'add' | 'mul' | 'set'; value: Expr } }
  | { cancel: true };

export interface ActionDef {
  name: string;
  cost?: Record<Id, number>;
  targeting: 'enemy' | 'ally' | 'self' | 'all_enemies';
  tags?: string[];
  effects: Effect[];
}

export interface EntityTemplate {
  name: string;
  tags?: string[];
  stats: Record<Id, number>;
  resources: Id[];
  actions: Id[];
  passives?: Id[];
}

export interface Content {
  attachments: Record<Id, AttachmentDef>;
  actions: Record<Id, ActionDef>;
  templates: Record<Id, EntityTemplate>;
}

// ---- runtime state (plain JSON: serializable, replayable) ----

export interface AttachmentInstance {
  uid: number;
  def: Id;
  owner: Id;
  applier: Id;
  remaining: number | null;
  stacks: number;
  counters: Record<string, number>;
}

export interface Entity {
  id: Id;
  name: string;
  template: Id;
  team: number;
  tags: string[];
  base: Record<Id, number>;
  res: Record<Id, number>;
  attachments: AttachmentInstance[];
  alive: boolean;
}

export interface GameEvent {
  type: string;
  seq: number;
  /** What produced this event: an action id, attachment id, or "host". */
  cause: string;
  source?: Id;
  target?: Id;
  entity?: Id;
  [k: string]: unknown;
}

export interface CombatState {
  entities: Record<Id, Entity>;
  order: Id[];
  rng: number;
  nextUid: number;
  seq: number;
  log: GameEvent[];
}

export type Command =
  | { kind: 'use'; actor: Id; action: Id; targets: Id[] }
  | { kind: 'signal'; event: string; entity: Id }
  | { kind: 'apply'; target: Id; attachment: Id; stacks?: number }
  | { kind: 'remove'; target: Id; attachment: Id };

export interface BreakdownLine {
  label: string;
  op: 'base' | ModOp;
  value: number;
  active: boolean;
}

export interface StatBreakdown {
  stat: Id;
  value: number;
  lines: BreakdownLine[];
}
