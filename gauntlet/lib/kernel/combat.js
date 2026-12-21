// The kernel: a pure state machine. Commands go in, events come out.
// It never asks anyone anything and never reads input.
import { evaluate } from './expr.js';
import { nextRandom } from './rng.js';
/** Reactions nested deeper than this are dropped (and logged), which stops trigger loops. */
export const DEPTH_CAP = 6;
const STAGE = { base: 0, add: 1, add_pct: 2, mult_pct: 3 };
export class Combat {
    state;
    rules;
    content;
    out = [];
    queue = [];
    depth = 0;
    statGuard = new Set();
    constructor(state, rules, content) {
        this.state = state;
        this.rules = rules;
        this.content = content;
    }
    static create(rules, content, seed) {
        return new Combat({ entities: {}, order: [], rng: seed | 0, nextUid: 1, seq: 0, log: [] }, rules, content);
    }
    /** Rebuild a combat from serialized state. */
    static restore(json, rules, content) {
        return new Combat(JSON.parse(json), rules, content);
    }
    serialize() {
        return JSON.stringify(this.state);
    }
    // ------------------------------------------------------------------ setup
    addEntity(templateId, team, opts = {}) {
        const t = this.content.templates[templateId];
        if (!t)
            throw new Error(`Unknown template "${templateId}"`);
        const id = `${templateId}#${this.state.nextUid++}`;
        const e = {
            id, name: opts.name ?? t.name, template: templateId, team, tags: [...(t.tags ?? [])],
            base: { ...t.stats }, res: {}, attachments: [], alive: true,
        };
        this.state.entities[id] = e;
        this.state.order.push(id);
        for (const p of t.passives ?? [])
            this.attach(e, p, e, 1);
        for (const a of opts.attachments ?? [])
            this.attach(e, a.id, e, a.stacks ?? 1);
        for (const r of t.resources) {
            const d = this.rules.resources[r];
            if (!d)
                throw new Error(`Unknown resource "${r}" on template "${templateId}"`);
            e.res[r] = d.start === 'full' ? this.maxOf(e, r) : d.start;
        }
        return id;
    }
    removeEntity(id) {
        delete this.state.entities[id];
        this.state.order = this.state.order.filter((x) => x !== id);
    }
    // ------------------------------------------------------------------ view (read-only)
    entity(id) {
        const e = this.state.entities[id];
        if (!e)
            throw new Error(`Unknown entity "${id}"`);
        return e;
    }
    entities() {
        return this.state.order.map((id) => this.state.entities[id]);
    }
    living(team) {
        return this.entities().filter((e) => e.alive && (team === undefined || e.team === team));
    }
    stat(e, id, vs) {
        return this.statBreakdown(e, id, vs).value;
    }
    /** base → flat add → additive % (summed) → multiplicative → clamp, with the reasons. */
    statBreakdown(e, id, vs) {
        const def = this.rules.stats[id];
        if (!def)
            throw new Error(`Unknown stat "${id}"`);
        const key = `${e.id}.${id}`;
        if (this.statGuard.has(key))
            throw new Error(`Circular stat definition for "${id}"`);
        this.statGuard.add(key);
        try {
            const self = { self: e, stacks: 1, cause: 'stat' };
            const base = e.base[id] ?? evaluate(def.base, this.resolver(self));
            const lines = [{ label: 'Base', op: 'base', value: base, active: true }];
            let flat = 0;
            let pct = 0;
            let mult = 1;
            for (const inst of e.attachments) {
                const ad = this.content.attachments[inst.def];
                for (const m of ad.modifiers ?? []) {
                    if (m.stat !== id)
                        continue;
                    const active = !m.vsTag || !!vs?.tags.includes(m.vsTag);
                    const v = evaluate(m.value, this.resolver({ ...self, stacks: inst.stacks })) * inst.stacks;
                    const label = ad.name + (inst.stacks > 1 ? ` ×${inst.stacks}` : '') + (m.vsTag ? ` (vs ${m.vsTag})` : '');
                    lines.push({ label, op: m.op, value: v, active });
                    if (!active)
                        continue;
                    if (m.op === 'add')
                        flat += v;
                    else if (m.op === 'add_pct')
                        pct += v;
                    else
                        mult *= 1 + v;
                }
            }
            let value = (base + flat) * (1 + pct) * mult;
            if (def.clamp)
                value = Math.min(def.clamp[1], Math.max(def.clamp[0], value));
            lines.sort((a, b) => STAGE[a.op] - STAGE[b.op]);
            return { stat: id, value, lines };
        }
        finally {
            this.statGuard.delete(key);
        }
    }
    maxOf(e, r) {
        return evaluate(this.rules.resources[r].max, this.resolver({ self: e, stacks: 1, cause: 'resource' }));
    }
    /** Action ids the entity can use right now (its template's plus those its attachments grant). */
    legalActions(e) {
        if (!e.alive)
            return [];
        const ids = new Set(this.content.templates[e.template].actions);
        for (const inst of e.attachments)
            for (const g of this.content.attachments[inst.def].grants ?? [])
                ids.add(g);
        return [...ids].filter((a) => {
            const cost = this.content.actions[a].cost ?? {};
            return Object.entries(cost).every(([r, n]) => (e.res[r] ?? 0) >= n);
        });
    }
    /** Each entry is one legal target list for the action. */
    validTargets(e, actionId) {
        const act = this.content.actions[actionId];
        const enemies = this.living().filter((x) => x.team !== e.team).map((x) => x.id);
        const allies = this.living(e.team).map((x) => x.id);
        switch (act.targeting) {
            case 'enemy': return enemies.map((x) => [x]);
            case 'ally': return allies.map((x) => [x]);
            case 'self': return [[e.id]];
            case 'all_enemies': return enemies.length ? [enemies] : [];
        }
    }
    random() {
        return nextRandom(this.state);
    }
    // ------------------------------------------------------------------ the only mutator
    submit(cmd) {
        this.out = [];
        switch (cmd.kind) {
            case 'use':
                this.useAction(cmd.actor, cmd.action, cmd.targets);
                break;
            case 'signal':
                this.emit({ type: cmd.event, entity: cmd.entity, cause: 'host' });
                break;
            case 'apply': {
                const t = this.entity(cmd.target);
                const inst = this.attach(t, cmd.attachment, t, cmd.stacks ?? 1);
                this.emit({ type: 'Applied', target: t.id, attachment: cmd.attachment, stacks: inst.stacks, cause: 'host' });
                break;
            }
            case 'remove':
                this.detach(this.entity(cmd.target), cmd.attachment, 'host');
                break;
        }
        this.settle();
        return this.out;
    }
    useAction(actorId, actionId, targets) {
        const actor = this.entity(actorId);
        if (!this.legalActions(actor).includes(actionId))
            throw new Error(`${actor.name} cannot use "${actionId}" now`);
        const act = this.content.actions[actionId];
        const legal = this.validTargets(actor, actionId).map((t) => t.join());
        if (!legal.includes(targets.join()))
            throw new Error(`Invalid targets for "${actionId}"`);
        for (const [r, n] of Object.entries(act.cost ?? {}))
            this.changeRes(actor, r, -n, actionId);
        this.emit({ type: 'ActionUsed', source: actor.id, action: actionId, targets, cause: actionId });
        for (const tid of targets) {
            const t = this.state.entities[tid];
            if (!t?.alive || !actor.alive)
                continue;
            this.run(act.effects, { self: actor, source: actor, target: t, stacks: 1, cause: actionId });
            this.settle();
        }
    }
    // ------------------------------------------------------------------ events and triggers
    /** Broadcast an event: log it, queue "after" reactions, then advance lifetimes. */
    emit(ev) {
        const e = { ...ev, seq: this.state.seq++ };
        this.state.log.push(e);
        this.out.push(e);
        if (e.entity)
            this.resetLimits(e.entity, e.type);
        for (const m of this.matching(e, 'after'))
            this.queue.push({ ...m, event: e, depth: this.depth + 1 });
        this.tickLifetimes(e);
        return e;
    }
    /** Run "before" interceptors for a hook in place. They may edit or cancel the context. */
    intercept(hook, ic) {
        const ev = { ...hook, seq: -1 };
        for (const m of this.matching(ev, 'before', ic)) {
            this.fire(m, ev, ic);
            if (ic.cancelled)
                return;
        }
    }
    resetLimits(entityId, type) {
        const e = this.state.entities[entityId];
        if (!e)
            return;
        for (const inst of e.attachments) {
            (this.content.attachments[inst.def].triggers ?? []).forEach((t, i) => {
                if (t.limit?.per === type)
                    delete inst.counters[`t${i}`];
            });
        }
    }
    matching(ev, timing, ic) {
        const found = [];
        for (const owner of this.entities()) {
            if (!owner.alive)
                continue;
            for (const inst of owner.attachments) {
                const triggers = this.content.attachments[inst.def].triggers ?? [];
                triggers.forEach((trig, i) => {
                    if (trig.on !== ev.type || (trig.timing ?? 'after') !== timing)
                        return;
                    if (!roleMatches(trig, owner.id, ev))
                        return;
                    const key = `t${i}`;
                    if (trig.limit && inst.counters[key])
                        return;
                    if (trig.when) {
                        const ctx = this.trigCtx({ inst, trig, owner }, ev, ic);
                        if (!evaluate(trig.when, this.resolver(ctx)))
                            return;
                    }
                    if (trig.limit)
                        inst.counters[key] = 1;
                    found.push({ inst, trig, owner, order: inst.uid });
                });
            }
        }
        // Ordered by (priority, application order): deterministic.
        return found.sort((a, b) => (a.trig.priority ?? 0) - (b.trig.priority ?? 0) || a.order - b.order);
    }
    trigCtx(m, ev, ic) {
        const ent = (id) => (typeof id === 'string' ? this.state.entities[id] : undefined);
        return {
            self: m.owner, source: ent(ev.source), target: ent(ev.target), applier: ent(m.inst.applier),
            event: ev, intercept: ic, stacks: m.inst.stacks, cause: m.inst.def,
        };
    }
    fire(m, ev, ic) {
        this.run(m.trig.effects, this.trigCtx(m, ev, ic));
    }
    /** Check deaths, then process queued reactions FIFO, checking deaths after each. */
    settle() {
        this.checkDeaths();
        while (this.queue.length) {
            const r = this.queue.shift();
            if (!r.owner.alive || !r.owner.attachments.includes(r.inst))
                continue;
            if (r.depth > DEPTH_CAP) {
                this.emit({ type: 'ReactionCapped', entity: r.owner.id, attachment: r.inst.def, cause: r.inst.def });
                continue;
            }
            const prev = this.depth;
            this.depth = r.depth;
            this.fire(r, r.event);
            this.checkDeaths();
            this.depth = prev;
        }
    }
    /** Death is checked at the end of an effect, never mid-pipeline, with a "before" hook. */
    checkDeaths() {
        for (const e of this.entities()) {
            if (!e.alive)
                continue;
            for (const [r, def] of Object.entries(this.rules.resources)) {
                if (!def.onZero || e.res[r] === undefined || e.res[r] > 0)
                    continue;
                const ic = { cancelled: false };
                this.intercept({ type: def.onZero, target: e.id, entity: e.id, cause: r }, ic);
                if (ic.cancelled && e.res[r] > 0) {
                    this.emit({ type: `${def.onZero}Prevented`, target: e.id, entity: e.id, cause: r });
                    continue;
                }
                if (def.onZero === 'Died')
                    e.alive = false;
                this.emit({ type: def.onZero, target: e.id, entity: e.id, cause: r });
                break;
            }
        }
    }
    // ------------------------------------------------------------------ attachments
    attach(t, defId, applier, n) {
        const def = this.content.attachments[defId];
        if (!def)
            throw new Error(`Unknown attachment "${defId}"`);
        const life = def.lifetime ?? 'permanent';
        const dur = life === 'permanent' ? null : life.count;
        const st = def.stacking ?? 'independent';
        const cap = typeof st === 'object' ? st.stack : Infinity;
        const existing = t.attachments.find((a) => a.def === defId);
        if (existing && st !== 'independent') {
            existing.remaining = dur;
            existing.applier = applier.id;
            if (typeof st === 'object')
                existing.stacks = Math.min(cap, existing.stacks + n);
            return existing;
        }
        const inst = {
            uid: this.state.nextUid++, def: defId, owner: t.id, applier: applier.id,
            remaining: dur, stacks: Math.min(cap, n), counters: {},
        };
        t.attachments.push(inst);
        return inst;
    }
    detach(t, defId, cause) {
        const before = t.attachments.length;
        t.attachments = t.attachments.filter((a) => a.def !== defId);
        if (t.attachments.length !== before)
            this.emit({ type: 'Removed', target: t.id, attachment: defId, cause });
        this.clampResources(t);
    }
    /** Durations are counters driven by events, so "3 turns" works under any time system. */
    tickLifetimes(ev) {
        if (!ev.entity)
            return;
        const e = this.state.entities[ev.entity];
        if (!e)
            return;
        for (const inst of [...e.attachments]) {
            const life = this.content.attachments[inst.def].lifetime;
            if (!life || life === 'permanent' || life.on !== ev.type || inst.remaining === null)
                continue;
            inst.remaining -= 1;
            if (inst.remaining <= 0) {
                e.attachments = e.attachments.filter((a) => a !== inst);
                this.clampResources(e);
                this.emit({ type: 'Expired', target: e.id, entity: undefined, attachment: inst.def, cause: inst.def });
            }
        }
    }
    // ------------------------------------------------------------------ resources
    changeRes(e, r, delta, cause) {
        if (e.res[r] === undefined)
            return 0;
        const def = this.rules.resources[r];
        const before = e.res[r];
        e.res[r] = Math.min(this.maxOf(e, r), Math.max(def.min ?? 0, before + delta));
        return e.res[r] - before;
    }
    clampResources(e) {
        for (const r of Object.keys(e.res))
            e.res[r] = Math.min(e.res[r], this.maxOf(e, r));
    }
    // ------------------------------------------------------------------ effect interpreter
    run(effects, c) {
        for (const ef of effects)
            this.runOne(ef, c);
    }
    runOne(ef, c) {
        const R = this.resolver(c);
        if ('damage' in ef) {
            const d = ef.damage;
            const source = d.by === 'applier' ? c.applier ?? c.self : c.self;
            for (const t of this.select(d.target ?? 'target', c)) {
                this.dealDamage({ source, target: t, amount: evaluate(d.amount, R), tags: d.tags ?? [], pure: !!d.pure, cause: c.cause });
            }
        }
        else if ('heal' in ef) {
            for (const t of this.select(ef.heal.target ?? 'target', c)) {
                const got = this.changeRes(t, 'health', Math.max(0, evaluate(ef.heal.amount, R)), c.cause);
                if (got > 0) {
                    this.emit({ type: 'Healed', source: c.self.id, target: t.id, amount: got, left: t.res.health, cause: c.cause });
                }
            }
        }
        else if ('modify_resource' in ef) {
            const m = ef.modify_resource;
            for (const t of this.select(m.target ?? 'self', c)) {
                const got = this.changeRes(t, m.resource, evaluate(m.delta, R), c.cause);
                if (got !== 0) {
                    this.emit({ type: 'ResourceChanged', target: t.id, resource: m.resource, delta: got, value: t.res[m.resource], cause: c.cause });
                }
            }
        }
        else if ('apply' in ef) {
            for (const t of this.select(ef.apply.target ?? 'target', c)) {
                const inst = this.attach(t, ef.apply.attachment, c.self, 1);
                this.emit({ type: 'Applied', source: c.self.id, target: t.id, attachment: ef.apply.attachment, stacks: inst.stacks, cause: c.cause });
            }
        }
        else if ('remove' in ef) {
            for (const t of this.select(ef.remove.target ?? 'target', c))
                this.detach(t, ef.remove.attachment, c.cause);
        }
        else if ('chance' in ef) {
            if (this.random() < evaluate(ef.chance.p, R))
                this.run(ef.chance.then, c);
        }
        else if ('modify_context' in ef) {
            const ic = c.intercept;
            if (!ic || ic.amount === undefined)
                throw new Error(`modify_context outside a pipeline hook (${c.cause})`);
            const v = evaluate(ef.modify_context.value, R);
            ic.amount = ef.modify_context.op === 'add' ? ic.amount + v : ef.modify_context.op === 'mul' ? ic.amount * v : v;
        }
        else if ('cancel' in ef) {
            if (!c.intercept)
                throw new Error(`cancel outside a "before" hook (${c.cause})`);
            c.intercept.cancelled = true;
        }
    }
    select(sel, c) {
        const one = (e) => (e?.alive ? [e] : []);
        switch (sel) {
            case 'self': return one(c.self);
            case 'source': return one(c.source);
            case 'target': return one(c.target);
            case 'applier': return one(c.applier);
            case 'enemies': return this.living().filter((e) => e.team !== c.self.team);
            case 'allies': return this.living(c.self.team);
        }
    }
    /** Run the ruleset's damage pipeline: an ordered list of named phases. */
    dealDamage(h) {
        const ctx = { ...h, crit: false, cancelled: false, absorbed: 0, dealt: 0 };
        for (const phase of this.rules.phases) {
            this.intercept({ type: phase.name, source: ctx.source.id, target: ctx.target.id, amount: ctx.amount, crit: ctx.crit, cause: ctx.cause }, ctx);
            if (ctx.cancelled)
                break;
            phase.run(this, ctx);
            if (ctx.cancelled)
                break;
        }
        return ctx;
    }
    // ------------------------------------------------------------------ expression lookups
    resolver(c) {
        return (path) => {
            const [head, key, sub] = path;
            if (head === 'stacks')
                return c.stacks;
            if (head === 'event') {
                const v = c.event?.[key] ?? c.intercept?.[key];
                return typeof v === 'boolean' ? +v : typeof v === 'number' ? v : 0;
            }
            const roles = { self: c.self, source: c.source, target: c.target, applier: c.applier };
            if (head in roles) {
                const e = roles[head];
                return e ? this.lookup(e, key, sub) : 0;
            }
            // A bare name is a property of self, so derived stats read "10 * vitality".
            return this.lookup(c.self, head, key);
        };
    }
    lookup(e, key, sub) {
        if (key in this.rules.resources) {
            const cur = e.res[key] ?? 0;
            if (!sub)
                return cur;
            const max = this.maxOf(e, key);
            if (sub === 'max')
                return max;
            if (sub === 'missing')
                return max - cur;
            if (sub === 'pct')
                return max ? cur / max : 0;
            throw new Error(`Unknown resource property "${key}.${sub}"`);
        }
        if (key in this.rules.stats)
            return this.stat(e, key);
        throw new Error(`Unknown property "${key}"`);
    }
}
function roleMatches(t, ownerId, ev) {
    switch (t.role) {
        case 'source': return ev.source === ownerId;
        case 'target': return ev.target === ownerId;
        case 'owner': return ev.entity === ownerId;
        case 'any': return true;
    }
}
