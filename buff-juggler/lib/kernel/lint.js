// Load-time content linter: every string id and expression is checked, so a
// typo fails at startup with its path instead of mid-fight.
import { refs } from './expr.js';
const ROLES = new Set(['self', 'source', 'target', 'applier']);
const RES_PROPS = new Set(['max', 'missing', 'pct']);
export function lintContent(rules, content, knownEvents = []) {
    const errors = [];
    const err = (path, msg) => errors.push(`${path}: ${msg}`);
    const isStat = (s) => s in rules.stats;
    const isRes = (s) => s in rules.resources;
    const events = new Set([
        ...knownEvents, ...rules.phases.map((p) => p.name),
        'ActionUsed', 'Missed', 'HitResolved', 'DamageDealt', 'Healed', 'Applied', 'Removed', 'Expired',
        'ResourceChanged', 'Absorbed', 'TurnStart', 'TurnEnd', 'Died', 'DiedPrevented',
    ]);
    const expr = (path, e) => {
        let found;
        try {
            found = refs(e);
        }
        catch (x) {
            err(path, x.message);
            return;
        }
        for (const [head, key, sub] of found) {
            if (head === 'stacks' || head === 'event')
                continue;
            const [prop, p2] = ROLES.has(head) ? [key, sub] : [head, key];
            if (prop === undefined)
                err(path, `"${head}" needs a property, like ${head}.attack`);
            else if (isRes(prop)) {
                if (p2 !== undefined && !RES_PROPS.has(p2))
                    err(path, `unknown resource property "${prop}.${p2}"`);
            }
            else if (!isStat(prop))
                err(path, `unknown stat or resource "${prop}"`);
        }
    };
    const effects = (path, list) => list.forEach((ef, i) => {
        const p = `${path}[${i}]`;
        if ('damage' in ef)
            expr(`${p}.damage.amount`, ef.damage.amount);
        else if ('heal' in ef)
            expr(`${p}.heal.amount`, ef.heal.amount);
        else if ('modify_resource' in ef) {
            if (!isRes(ef.modify_resource.resource))
                err(p, `unknown resource "${ef.modify_resource.resource}"`);
            expr(`${p}.modify_resource.delta`, ef.modify_resource.delta);
        }
        else if ('apply' in ef) {
            if (!(ef.apply.attachment in content.attachments))
                err(p, `unknown attachment "${ef.apply.attachment}"`);
        }
        else if ('remove' in ef) {
            if (!(ef.remove.attachment in content.attachments))
                err(p, `unknown attachment "${ef.remove.attachment}"`);
        }
        else if ('chance' in ef) {
            expr(`${p}.chance.p`, ef.chance.p);
            effects(`${p}.chance.then`, ef.chance.then);
        }
        else if ('modify_context' in ef)
            expr(`${p}.modify_context.value`, ef.modify_context.value);
    });
    for (const [id, a] of Object.entries(content.attachments)) {
        const p = `attachments.${id}`;
        a.modifiers?.forEach((m, i) => {
            if (!isStat(m.stat))
                err(`${p}.modifiers[${i}]`, `unknown stat "${m.stat}"`);
            expr(`${p}.modifiers[${i}].value`, m.value);
        });
        a.grants?.forEach((g) => {
            if (!(g in content.actions))
                err(`${p}.grants`, `unknown action "${g}"`);
        });
        a.triggers?.forEach((t, i) => {
            const tp = `${p}.triggers[${i}]`;
            if (!events.has(t.on))
                err(tp, `unknown event "${t.on}"`);
            if (t.limit && !events.has(t.limit.per))
                err(tp, `unknown limit event "${t.limit.per}"`);
            if (t.when)
                expr(`${tp}.when`, t.when);
            effects(`${tp}.effects`, t.effects);
        });
        if (a.lifetime && a.lifetime !== 'permanent' && !events.has(a.lifetime.on)) {
            err(`${p}.lifetime`, `unknown event "${a.lifetime.on}"`);
        }
    }
    for (const [id, a] of Object.entries(content.actions)) {
        for (const r of Object.keys(a.cost ?? {}))
            if (!isRes(r))
                err(`actions.${id}.cost`, `unknown resource "${r}"`);
        effects(`actions.${id}.effects`, a.effects);
    }
    for (const [id, t] of Object.entries(content.templates)) {
        const p = `templates.${id}`;
        for (const s of Object.keys(t.stats))
            if (!isStat(s))
                err(`${p}.stats`, `unknown stat "${s}"`);
        for (const r of t.resources)
            if (!isRes(r))
                err(`${p}.resources`, `unknown resource "${r}"`);
        for (const a of t.actions)
            if (!(a in content.actions))
                err(`${p}.actions`, `unknown action "${a}"`);
        for (const a of t.passives ?? [])
            if (!(a in content.attachments))
                err(`${p}.passives`, `unknown attachment "${a}"`);
    }
    return errors;
}
