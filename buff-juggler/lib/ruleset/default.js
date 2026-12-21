// The default ruleset: base stats are registered table entries, not hardcoded
// fields, and the damage pipeline is an ordered list a module can extend.
export const phases = [
    {
        name: 'HitCheck',
        run(c, h) {
            if (h.pure)
                return;
            const p = c.stat(h.source, 'accuracy', h.target) - c.stat(h.target, 'evasion', h.source);
            if (c.random() >= p) {
                h.cancelled = true;
                c.emit({ type: 'Missed', source: h.source.id, target: h.target.id, cause: h.cause });
            }
        },
    },
    {
        name: 'CritCheck',
        run(c, h) {
            if (!h.pure)
                h.crit = c.random() < c.stat(h.source, 'crit_chance', h.target);
        },
    },
    {
        name: 'Calculate',
        run(c, h) {
            if (h.crit)
                h.amount *= c.stat(h.source, 'crit_mult', h.target);
            h.amount *= c.stat(h.source, 'damage_dealt', h.target);
        },
    },
    {
        name: 'Mitigate',
        run(c, h) {
            if (!h.pure)
                h.amount -= c.stat(h.target, 'damage_reduction', h.source);
            h.amount = Math.max(1, Math.round(h.amount));
        },
    },
    {
        name: 'Apply',
        run(c, h) {
            h.dealt = -c.changeRes(h.target, 'health', -h.amount, h.cause);
        },
    },
    {
        name: 'Resolve',
        run(c, h) {
            const t = h.target;
            c.emit({ type: 'HitResolved', source: h.source.id, target: t.id, crit: h.crit, damage: h.dealt, absorbed: h.absorbed, cause: h.cause });
            if (h.dealt > 0) {
                c.emit({
                    type: 'DamageDealt', source: h.source.id, target: t.id, amount: h.dealt, crit: h.crit,
                    tags: h.tags, left: t.res.health, cause: h.cause,
                });
            }
        },
    },
];
export function defaultRuleset() {
    return {
        stats: {
            max_health: { base: 100 },
            attack: { base: 0 },
            damage_dealt: { base: 1, clamp: [0, 10] },
            damage_reduction: { base: 0, clamp: [0, 999] },
            crit_chance: { base: 0.05, clamp: [0, 1] },
            crit_mult: { base: 1.5 },
            accuracy: { base: 0.95 },
            evasion: { base: 0.05, clamp: [0, 0.75] },
        },
        resources: {
            health: { max: 'max_health', start: 'full', onZero: 'Died' },
            rage: { max: 100, start: 0 },
        },
        phases: phases.slice(),
    };
}
/** Insert a phase before or after a named one. This is how modules extend the pipeline. */
export function insertPhase(r, phase, where) {
    const anchor = where.after ?? where.before;
    const i = r.phases.findIndex((p) => p.name === anchor);
    if (i < 0)
        throw new Error(`No phase "${anchor}" to insert "${phase.name}" next to`);
    const at = where.after ? i + 1 : i;
    return { ...r, phases: [...r.phases.slice(0, at), phase, ...r.phases.slice(at)] };
}
