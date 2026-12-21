// Public API of the combat kernel library. Examples and games import from
// "@combat/kernel" and never reach into the files behind it.

export { Combat, DEPTH_CAP } from './kernel/combat.js';
export type { HitCtx, PhaseDef, Ruleset } from './kernel/combat.js';
export { evaluate, parse, refs } from './kernel/expr.js';
export type { Node as ExprNode, Resolver } from './kernel/expr.js';
export { lintContent } from './kernel/lint.js';
export { nextRandom } from './kernel/rng.js';
export type * from './kernel/types.js';

export { defaultRuleset, insertPhase, phases as defaultPhases } from './ruleset/default.js';
export { withShields } from './modules/shield.js';
export { roundRobin } from './modules/turnOrder.js';
export type { Policy, Step } from './modules/turnOrder.js';
