// The browser host. It is only an event consumer: it starts waves, animates
// the event log the kernel returns, and reads stats through the view.
import { content, upgrades } from '../content/gauntlet.js';
import { replay, WAVES } from './run.js';
import { sprite } from './sprites.js';
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
let run;
let speed = 1;
let skipping = false;
let token = 0;
let inspected = '';
const openStats = new Set(['attack']);
const names = {};
const STATS = [
    ['attack', 'Attack', 'num'],
    ['damage_dealt', 'Damage dealt', 'mult'],
    ['damage_reduction', 'Damage reduction', 'num'],
    ['crit_chance', 'Crit chance', 'pct'],
    ['crit_mult', 'Crit multiplier', 'mult'],
    ['accuracy', 'Accuracy', 'pct'],
    ['evasion', 'Evasion', 'pct'],
    ['max_health', 'Max health', 'num'],
];
const num = (v) => (Math.abs(v - Math.round(v)) < 0.05 ? String(Math.round(v)) : v.toFixed(1));
const fmt = (v, k) => (k === 'pct' ? `${Math.round(v * 100)}%` : k === 'mult' ? `×${v.toFixed(2)}` : num(v));
// ------------------------------------------------------------------ persistence
const hot = globalThis.claude?.hot;
hot?.snapshot(() => ({ seed: run?.seed, picks: run?.picks ?? [], speed }));
function boot(d) {
    speed = d.speed ?? 1;
    bindControls();
    start(d.seed ?? newSeed(), d.picks ?? []);
}
function newSeed() {
    return Math.floor(Math.random() * 900000) + 100000;
}
// ------------------------------------------------------------------ flow
function start(seed, picks) {
    token++;
    $('log').innerHTML = '';
    run = replay(seed, picks);
    inspected = run.hero;
    $('seed').textContent = String(seed);
    if (run.phase === 'fight')
        void playWave();
    else {
        buildCards();
        renderAll();
        showEnd();
    }
}
async function playWave() {
    const my = ++token;
    skipping = false;
    hideOverlay();
    const first = run.startWave();
    buildCards();
    renderAll();
    $('skip').hidden = false;
    await banner(`Wave ${run.wave + 1}`);
    log(`<b>Wave ${run.wave + 1}</b> begins: ${run.enemies.map((id) => esc(names[id])).join(', ')}`, 'wave');
    for (const ev of first.events)
        await show(ev);
    for (const step of run.fight()) {
        if (my !== token)
            return;
        for (const ev of step.events) {
            if (my !== token)
                return;
            await show(ev);
        }
        renderAll();
    }
    if (my !== token)
        return;
    $('skip').hidden = true;
    renderAll();
    if (run.phase === 'pick')
        showOffers();
    else
        showEnd();
}
// ------------------------------------------------------------------ event animation
const wait = (ms) => (skipping || ms <= 0 ? Promise.resolve() : new Promise((r) => setTimeout(r, ms / speed)));
function card(id) {
    return typeof id === 'string' ? document.querySelector(`[data-id="${CSS.escape(id)}"]`) : null;
}
function float(id, text, cls) {
    const el = card(id);
    if (!el || skipping)
        return;
    const s = document.createElement('span');
    s.className = `float ${cls}`;
    s.textContent = text;
    el.querySelector('.fx').append(s);
    setTimeout(() => s.remove(), 1400);
}
function flash(id, cls) {
    const el = card(id);
    if (!el || skipping || reduced)
        return;
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
}
function setBar(id, left) {
    const el = card(id);
    const e = typeof id === 'string' ? run.combat.state.entities[id] : undefined;
    if (!el || !e || typeof left !== 'number')
        return;
    const max = run.combat.maxOf(e, 'health');
    el.querySelector('.hp i').style.width = `${Math.max(0, (100 * left) / max)}%`;
    el.querySelector('.hp span').textContent = `${num(left)} / ${num(max)}`;
}
const via = (ev) => {
    const a = content.attachments[ev.cause];
    return a ? ` <small>via ${esc(a.name)}</small>` : '';
};
const n = (id) => esc(names[id] ?? id);
async function show(ev) {
    switch (ev.type) {
        case 'TurnStart':
            document.querySelectorAll('.fighter.turn').forEach((x) => x.classList.remove('turn'));
            card(ev.entity)?.classList.add('turn');
            return;
        case 'ActionUsed': {
            const act = content.actions[ev.action];
            flash(ev.source, 'act');
            if (ev.action !== 'strike')
                log(`${n(ev.source)} uses <b>${esc(act.name)}</b>`, 'act');
            return wait(260);
        }
        case 'Missed':
            float(ev.target, 'miss', 'miss');
            log(`${n(ev.source)} misses ${n(ev.target)}`, 'miss');
            return wait(380);
        case 'Absorbed':
            float(ev.target, `${num(ev.amount)} absorbed`, 'shield');
            renderCard(ev.target);
            return wait(220);
        case 'DamageDealt': {
            const crit = ev.crit ? ' crit' : '';
            float(ev.target, `−${num(ev.amount)}`, `dmg${crit}`);
            flash(ev.target, 'hit');
            setBar(ev.target, ev.left);
            const tags = ev.tags.filter((t) => t !== 'aoe');
            log(`${n(ev.source)} ${ev.crit ? '<b class="crit">crits</b>' : 'hits'} ${n(ev.target)} for <b>${num(ev.amount)}</b>${tags.length ? ` ${esc(tags.join(', '))}` : ''}${via(ev)}`, ev.target === run.hero ? 'hurt' : 'dmg');
            return wait(ev.crit ? 520 : 400);
        }
        case 'Healed':
            float(ev.target, `+${num(ev.amount)}`, 'heal');
            setBar(ev.target, ev.left);
            log(`${n(ev.target)} heals <b>${num(ev.amount)}</b>${via(ev)}`, 'heal');
            return wait(300);
        case 'Applied': {
            const a = content.attachments[ev.attachment];
            renderCard(ev.target);
            if (ev.cause !== 'host')
                log(`${n(ev.target)} gains <b>${esc(a.name)}</b>${ev.stacks > 1 ? ` ×${ev.stacks}` : ''}${via(ev)}`, 'buff');
            return wait(200);
        }
        case 'Expired':
            renderCard(ev.target);
            log(`${esc(content.attachments[ev.attachment].name)} fades from ${n(ev.target)}`, 'buff');
            return;
        case 'ResourceChanged':
            renderCard(ev.target);
            return;
        case 'DiedPrevented':
            float(ev.target, 'Undying!', 'crit');
            renderCard(ev.target);
            log(`${n(ev.target)} refuses to die`, 'heal');
            return wait(700);
        case 'Died':
            renderCard(ev.target);
            log(`${n(ev.target)} falls`, 'died');
            return wait(500);
        case 'ReactionCapped':
            log(`Reaction chain capped${via(ev)}`, 'miss');
            return;
    }
}
function log(html, cls) {
    const ol = $('log');
    const li = document.createElement('li');
    li.className = cls;
    li.innerHTML = html;
    ol.prepend(li);
    while (ol.children.length > 150)
        ol.lastElementChild.remove();
}
// ------------------------------------------------------------------ rendering
function buildCards() {
    const c = run.combat;
    for (const e of c.entities())
        names[e.id] = e.name;
    const html = (e) => `
    <button class="fighter${e.alive ? '' : ' dead'}${e.id === inspected ? ' sel' : ''}" data-id="${esc(e.id)}" data-t="${esc(e.template)}" aria-label="Inspect ${esc(e.name)}">
      <div class="fx"></div>
      <div class="sp">${sprite(e.template)}</div>
      <div class="nm">${esc(e.name)}</div>
      <div class="hp"><i></i><span></span></div>
      <div class="chips"></div>
    </button>`;
    $('heroSide').innerHTML = html(c.entity(run.hero));
    $('foeSide').innerHTML = run.enemies.map((id) => html(c.entity(id))).join('');
    $('foeSide').dataset.count = String(run.enemies.length);
}
function renderCard(id) {
    const el = card(id);
    const e = run.combat.state.entities[id];
    if (!el || !e)
        return;
    const c = run.combat;
    setBar(id, e.res.health);
    el.classList.toggle('dead', !e.alive);
    el.classList.toggle('sel', id === inspected);
    const chips = [];
    if (e.res.shield)
        chips.push(`<span class="chip shield">Shield ${num(e.res.shield)}</span>`);
    if (c.legalActions(e).includes('whirlwind') || (e.res.rage && e.attachments.some((a) => a.def === 'berserker'))) {
        chips.push(`<span class="chip rage">Rage ${num(e.res.rage ?? 0)}</span>`);
    }
    for (const a of e.attachments) {
        if (a.remaining === null)
            continue;
        const name = content.attachments[a.def].name;
        chips.push(`<span class="chip timed">${esc(name)}${a.stacks > 1 ? ` ×${a.stacks}` : ''}</span>`);
    }
    el.querySelector('.chips').innerHTML = chips.join('');
}
function renderAll() {
    for (const e of run.combat.entities())
        renderCard(e.id);
    renderSheet();
    $('status').textContent = run.phase === 'won' ? 'Gauntlet cleared' : `Wave ${run.wave + 1} of ${WAVES}`;
    const pct = ((run.wave + (run.phase === 'fight' ? 0 : 1)) / WAVES) * 100;
    $('prog').style.width = `${Math.min(100, pct)}%`;
}
function renderSheet() {
    const c = run.combat;
    const e = c.state.entities[inspected] ?? c.entity(run.hero);
    const res = Object.keys(e.res)
        .filter((r) => r === 'health' || e.res[r] > 0 || (r === 'rage' && e.attachments.some((a) => a.def === 'berserker')))
        .map((r) => `<li><span>${r[0].toUpperCase() + r.slice(1)}</span><b>${num(e.res[r])}${r === 'health' ? ` / ${num(c.maxOf(e, 'health'))}` : ''}</b></li>`)
        .join('');
    const stats = STATS.map(([id, label, kind]) => {
        const b = c.statBreakdown(e, id);
        const lines = b.lines
            .map((l) => {
            const v = l.op === 'base' ? fmt(l.value, kind) : l.op === 'add' ? `+${fmt(l.value, kind)}` : l.op === 'add_pct' ? `+${Math.round(l.value * 100)}%` : `×${(1 + l.value).toFixed(2)}`;
            return `<li class="${l.active ? '' : 'off'}"><span>${esc(l.label)}${l.active ? '' : ' (not now)'}</span><b>${v}</b></li>`;
        })
            .join('');
        const mods = b.lines.length - 1;
        return `<details data-stat="${id}"${openStats.has(id) ? ' open' : ''}>
      <summary><span>${label}</span>${mods ? `<em>${mods} modifier${mods > 1 ? 's' : ''}</em>` : ''}<b>${fmt(b.value, kind)}</b></summary>
      <ol>${lines}</ol></details>`;
    }).join('');
    const atts = e.attachments
        .map((a) => {
        const d = content.attachments[a.def];
        const up = upgrades.find((u) => u.attachment === a.def);
        const life = a.remaining === null ? '' : ` · ${a.remaining} turn${a.remaining > 1 ? 's' : ''} left`;
        return `<li><b>${esc(d.name)}${a.stacks > 1 ? ` ×${a.stacks}` : ''}</b><span>${esc(up?.text ?? d.description ?? '')}${life}</span></li>`;
    })
        .join('');
    $('sheet').innerHTML = `
    <h2>${esc(e.name)} ${e.alive ? '' : '<small>fallen</small>'}</h2>
    <p class="hint">Every number is resolved through the modifier stack. Open a stat to see why.</p>
    <ul class="res">${res}</ul>
    <div class="stats">${stats}</div>
    <h3>Attachments</h3>
    ${atts ? `<ul class="atts">${atts}</ul>` : '<p class="hint">None yet.</p>'}`;
    $('sheet').querySelectorAll('details').forEach((d) => d.addEventListener('toggle', () => {
        const id = d.dataset.stat;
        if (d.open)
            openStats.add(id);
        else
            openStats.delete(id);
    }));
}
// ------------------------------------------------------------------ overlays
async function banner(text) {
    if (skipping)
        return;
    const b = $('banner');
    b.textContent = text;
    b.hidden = false;
    await wait(900);
    b.hidden = true;
}
function hideOverlay() {
    $('overlay').hidden = true;
}
function showOffers() {
    const offers = run.offers();
    const o = $('overlay');
    o.innerHTML = `
    <h2>Wave ${run.wave + 1} cleared</h2>
    <p>Choose one upgrade. It becomes an attachment on the hero.</p>
    <div class="offers">${offers
        .map((u) => {
        const a = content.attachments[u.attachment];
        return `<button class="offer" data-up="${esc(u.id)}"><b>${esc(a.name)}</b><span>${esc(u.text)}</span><em>${esc(u.uses)}</em></button>`;
    })
        .join('')}</div>`;
    o.hidden = false;
    o.querySelectorAll('.offer').forEach((btn) => btn.addEventListener('click', () => {
        const name = content.attachments[offers.find((x) => x.id === btn.dataset.up).attachment].name;
        run.pick(btn.dataset.up);
        log(`Hero takes <b>${esc(name)}</b>`, 'buff');
        void playWave();
    }));
    o.querySelector('.offer')?.focus();
}
function showEnd() {
    const c = run.combat;
    const won = run.phase === 'won';
    const dealt = c.state.log.filter((e) => e.type === 'DamageDealt' && e.source === run.hero).reduce((s, e) => s + e.amount, 0);
    const crits = c.state.log.filter((e) => e.type === 'DamageDealt' && e.source === run.hero && e.crit).length;
    const taken = c.state.log.filter((e) => e.type === 'DamageDealt' && e.target === run.hero).reduce((s, e) => s + e.amount, 0);
    const picks = run.picks.map((p) => content.attachments[upgrades.find((u) => u.id === p).attachment].name);
    const o = $('overlay');
    o.innerHTML = `
    <h2>${won ? 'The gauntlet is yours' : `Fallen on wave ${run.wave + 1}`}</h2>
    <ul class="sum">
      <li><b>${num(dealt)}</b><span>damage dealt</span></li>
      <li><b>${crits}</b><span>critical hits</span></li>
      <li><b>${num(taken)}</b><span>damage taken</span></li>
      <li><b>${c.state.log.length}</b><span>events logged</span></li>
    </ul>
    <p>${picks.length ? `Build: ${esc(picks.join(', '))}` : 'No upgrades taken.'}</p>
    <div class="row"><button id="again" class="primary">New run</button><button id="same">Same seed, new picks</button></div>`;
    o.hidden = false;
    $('again').addEventListener('click', () => start(newSeed(), []));
    $('same').addEventListener('click', () => start(run.seed, []));
    $('again').focus();
}
// ------------------------------------------------------------------ controls
function bindControls() {
    const sp = document.querySelectorAll('[data-speed]');
    const mark = () => sp.forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.speed) === speed)));
    sp.forEach((b) => b.addEventListener('click', () => {
        speed = Number(b.dataset.speed);
        mark();
    }));
    mark();
    $('skip').addEventListener('click', () => {
        skipping = true;
    });
    $('new').addEventListener('click', () => start(newSeed(), []));
    document.addEventListener('click', (ev) => {
        const f = ev.target.closest('.fighter');
        if (!f)
            return;
        inspected = f.dataset.id;
        document.querySelectorAll('.fighter').forEach((x) => x.classList.toggle('sel', x === f));
        renderSheet();
    });
}
if (hot)
    hot.ready(boot);
else
    boot({});
