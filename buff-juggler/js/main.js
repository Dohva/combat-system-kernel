// The browser host for Buff Juggler. The player is just another policy: a
// click becomes a Command. Everything shown is read from the view or from the
// events the kernel returned.
import { content, INTENT_TEXT, PATTERN } from './content.js';
import { bossIntent, Duel, MAX_ROUNDS } from './duel.js';
import { solve } from './solver.js';
import { sprite } from './sprites.js';
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const KEY = 'buff-juggler:v1';
const ACTIONS = ['jab', 'brace', 'kindle', 'regrowth', 'venom', 'frail'];
const BLURB = {
    jab: 'Hit for your attack.',
    brace: 'Hits on you deal 40% until your next turn ends.',
    kindle: '+8 attack for three turns.',
    regrowth: 'Heal 6 on each of your next two turns. Casts overlap.',
    venom: '+1 stack (max 5): 4 per stack each boss turn.',
    frail: 'Boss deals 35% less for two of its turns.',
};
let duel;
let busy = false;
let hint = '';
// ------------------------------------------------------------------ persistence
function save() {
    try {
        localStorage.setItem(KEY, JSON.stringify(actions()));
    }
    catch {
        /* storage unavailable: the run just won't survive a reload */
    }
}
function load() {
    try {
        const v = JSON.parse(localStorage.getItem(KEY) ?? '[]');
        return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [];
    }
    catch {
        return [];
    }
}
const actions = () => duel.history.map((c) => (c.kind === 'use' ? c.action : ''));
function restore(list) {
    const d = new Duel();
    for (const a of list) {
        if (d.phase !== 'player' || !d.legal().includes(a))
            break;
        d.play(d.command(a));
    }
    return d;
}
// ------------------------------------------------------------------ flow
function start(list) {
    duel = restore(list);
    hint = '';
    $('log').innerHTML = '';
    for (const s of duel.opening)
        for (const e of s.events)
            logEvent(e);
    if (list.length)
        log(`Resumed at round ${duel.round}`, 'round');
    render();
    save();
}
async function act(action) {
    if (busy || duel.phase !== 'player' || !duel.legal().includes(action))
        return;
    busy = true;
    hint = '';
    log(`Round ${duel.round}`, 'round');
    const steps = duel.play(duel.command(action));
    render(true);
    for (const s of steps) {
        for (const e of s.events) {
            logEvent(e);
            await animate(e);
        }
        renderFighters();
    }
    busy = false;
    save();
    render();
}
function undo() {
    if (busy || !duel.history.length)
        return;
    start(actions().slice(0, -1));
    log('Undid the last move', 'round');
}
function restart() {
    if (busy)
        return;
    start([]);
}
async function askSolver() {
    if (busy || duel.phase !== 'player')
        return;
    busy = true;
    hint = 'Thinking…';
    renderHint();
    await new Promise((r) => setTimeout(r, 30));
    const s = solve(150, duel);
    const next = s.actions[duel.history.length];
    hint = s.won
        ? `A win is still possible (${Math.round(s.heroHealth)} health left in round ${s.rounds}). Try <b>${esc(content.actions[next].name)}</b> next.`
        : 'The solver found no win from here. Try undoing a few moves.';
    busy = false;
    render();
}
// ------------------------------------------------------------------ animation
const wait = (ms) => (reduced ? Promise.resolve() : new Promise((r) => setTimeout(r, ms)));
function card(id) {
    return typeof id === 'string' ? document.querySelector(`[data-id="${CSS.escape(id)}"]`) : null;
}
function float(id, text, cls) {
    const el = card(id);
    if (!el)
        return;
    const s = document.createElement('span');
    s.className = `float ${cls}`;
    s.textContent = text;
    const fx = el.querySelector('.fx');
    s.style.top = `${18 + 11 * (fx.children.length % 4)}%`; // stagger labels that land together
    fx.append(s);
    setTimeout(() => s.remove(), 1300);
}
function flash(id, cls) {
    const el = card(id);
    if (!el || reduced)
        return;
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
}
async function animate(e) {
    switch (e.type) {
        case 'ActionUsed':
            flash(e.source, 'act');
            return wait(260);
        case 'DamageDealt':
            float(e.target, `−${Math.round(e.amount)}`, e.tags.includes('poison') ? 'poison' : 'dmg');
            flash(e.target, 'hit');
            return wait(380);
        case 'Healed':
            float(e.target, `+${Math.round(e.amount)}`, 'heal');
            return wait(260);
        case 'Applied':
            float(e.target, content.attachments[e.attachment].name, 'buff');
            renderFighters();
            return wait(260);
        case 'Removed':
        case 'Expired':
            renderFighters();
            return wait(120);
        case 'Died':
            return wait(500);
    }
}
// ------------------------------------------------------------------ log
const name = (id) => (id === duel.player ? 'You' : 'The Tollkeeper');
function logEvent(e) {
    const via = content.attachments[e.cause] ? ` <small>via ${esc(content.attachments[e.cause].name)}</small>` : '';
    switch (e.type) {
        case 'ActionUsed': {
            const a = content.actions[e.action];
            log(`${name(e.source)} ${e.source === duel.player ? 'use' : 'uses'} <b>${esc(a.name)}</b>`, e.source === duel.player ? 'you' : 'boss');
            return;
        }
        case 'DamageDealt':
            log(`${name(e.target)} ${e.target === duel.player ? 'take' : 'takes'} <b>${Math.round(e.amount)}</b> damage${via}`, e.target === duel.player ? 'hurt' : 'dmg');
            return;
        case 'Healed':
            log(`You heal <b>${Math.round(e.amount)}</b>${via}`, 'heal');
            return;
        case 'Applied': {
            const a = content.attachments[e.attachment];
            const stacks = e.stacks > 1 ? ` (${e.stacks} stacks)` : '';
            log(`${name(e.target)} ${e.target === duel.player ? 'gain' : 'gains'} <b>${esc(a.name)}</b>${stacks}${via}`, 'buff');
            return;
        }
        case 'Removed':
            log(`${esc(content.attachments[e.attachment].name)} is shaken off${via}`, 'boss');
            return;
        case 'Expired':
            log(`${esc(content.attachments[e.attachment].name)} wears off ${e.target === duel.player ? 'you' : 'the Tollkeeper'}`, 'fade');
            return;
        case 'Died':
            log(e.target === duel.player ? 'You fall' : 'The Tollkeeper stops', 'died');
            return;
    }
}
function log(html, cls) {
    const ol = $('log');
    const li = document.createElement('li');
    li.className = cls;
    li.innerHTML = html;
    ol.prepend(li);
    while (ol.children.length > 200)
        ol.lastElementChild.remove();
}
// ------------------------------------------------------------------ rendering
function render(locked = false) {
    $('round').textContent = duel.phase === 'player' ? `Round ${duel.round} of ${MAX_ROUNDS}` : duel.phase === 'won' ? 'Victory' : 'Defeat';
    $('undo').disabled = !duel.history.length;
    renderFighters();
    renderIntent();
    renderActions(locked || busy);
    renderHint();
    renderEffects();
    renderEnd();
}
function chips(e) {
    return e.attachments
        .filter((a) => a.remaining !== null || a.def === 'overwound')
        .map((a) => chip(a))
        .join('');
}
function chip(a) {
    const d = content.attachments[a.def];
    const pips = a.remaining === null ? '' : `<i aria-label="${a.remaining} turns left">${'●'.repeat(a.remaining)}</i>`;
    const kind = ['wound_up', 'overwound'].includes(a.def) ? 'bad' : 'good';
    return `<span class="chip ${kind}" title="${esc(d.description ?? '')}">${esc(d.name)}${a.stacks > 1 ? ` ×${a.stacks}` : ''} ${pips}</span>`;
}
function renderFighters() {
    for (const e of [duel.hero, duel.tollkeeper]) {
        const el = card(e.id);
        const max = duel.combat.maxOf(e, 'health');
        el.querySelector('.hp i').style.width = `${(100 * e.res.health) / max}%`;
        el.querySelector('.hp span').textContent = `${Math.round(e.res.health)} / ${Math.round(max)}`;
        el.querySelector('.chips').innerHTML = chips(e);
        el.classList.toggle('dead', !e.alive);
    }
    const f = duel.hero.res.focus;
    $('focus').innerHTML = Array.from({ length: 10 }, (_, i) => `<i class="${i < f ? 'on' : ''}"></i>`).join('');
    $('focusN').textContent = String(f);
}
function renderIntent() {
    const b = duel.tollkeeper;
    if (duel.phase !== 'player') {
        $('intent').innerHTML = '';
        return;
    }
    const now = bossIntent(b);
    const next = [1, 2, 3].map((n) => bossIntent(b, n));
    const atk = duel.combat.stat(b, 'attack') * duel.combat.stat(b, 'damage_dealt');
    const dmg = now === 'swipe' ? Math.round(atk) : now === 'toll' ? Math.round(atk * 3) : 0;
    $('intent').innerHTML = `
    <div class="now ${esc(now)}"><span>Next</span><b>${esc(content.actions[now].name)}${dmg ? ` <em>${dmg}</em>` : ''}</b><small>${esc(INTENT_TEXT[now])}</small></div>
    <ol class="after">${next.map((a) => `<li class="${esc(a)}">${esc(content.actions[a].name)}</li>`).join('')}</ol>`;
}
function renderActions(locked) {
    const legal = duel.legal();
    $('actions').innerHTML = ACTIONS.map((id, i) => {
        const a = content.actions[id];
        const cost = a.cost?.focus ?? 0;
        const off = locked || !legal.includes(id);
        return `<button class="action ${esc(a.tags?.[0] ?? 'attack')}" data-a="${id}" id="act-${id}" ${off ? 'disabled' : ''}>
      <span class="k">${i + 1}</span><b>${esc(a.name)}</b>
      <span class="cost">${cost ? `${cost} focus` : 'free'}</span>
      <small>${esc(BLURB[id])}</small></button>`;
    }).join('');
}
function renderHint() {
    $('hint').innerHTML = hint || 'Stuck? The solver searches ahead from your current position.';
    $('ask').disabled = busy || duel.phase !== 'player';
}
function renderEffects() {
    const list = (e) => e.attachments.length
        ? e.attachments
            .map((a) => {
            const d = content.attachments[a.def];
            const t = a.remaining === null ? 'permanent' : `${a.remaining} turn${a.remaining === 1 ? '' : 's'} left`;
            return `<li><b>${esc(d.name)}${a.stacks > 1 ? ` ×${a.stacks}` : ''}</b> <em>${t}</em><span>${esc(d.description ?? '')}</span></li>`;
        })
            .join('')
        : '<li><span>Nothing.</span></li>';
    const stat = (e, s, label, pct = false) => {
        const b = duel.combat.statBreakdown(e, s);
        const why = b.lines.slice(1).filter((l) => l.active).map((l) => l.label).join(', ');
        return `<li><span>${label}</span><b>${pct ? `×${b.value.toFixed(2)}` : Math.round(b.value)}</b>${why ? `<small>${esc(why)}</small>` : ''}</li>`;
    };
    $('effects').innerHTML = `
    <div><h3>You</h3><ul class="stats">${stat(duel.hero, 'attack', 'Attack')}</ul><ul class="fx-list">${list(duel.hero)}</ul></div>
    <div><h3>The Tollkeeper</h3><ul class="stats">${stat(duel.tollkeeper, 'attack', 'Attack')}${stat(duel.tollkeeper, 'damage_reduction', 'Armour')}${stat(duel.tollkeeper, 'damage_dealt', 'Damage dealt', true)}</ul><ul class="fx-list">${list(duel.tollkeeper)}</ul></div>`;
}
function renderEnd() {
    const o = $('end');
    if (duel.phase === 'player') {
        o.hidden = true;
        return;
    }
    const won = duel.phase === 'won';
    const line = actions().map((a) => content.actions[a].name).join(' · ');
    o.innerHTML = `
    <h2>${won ? 'The bell is silent' : duel.round > MAX_ROUNDS ? 'Out of time' : 'The bell tolls for you'}</h2>
    <p>${won ? `Won in round ${duel.round} with ${Math.round(duel.hero.res.health)} health left.` : `The Tollkeeper had ${Math.round(duel.tollkeeper.res.health)} health left.`}</p>
    <p class="line">${esc(line)}</p>
    <div class="row"><button id="endUndo">Undo last move</button><button id="endAgain" class="primary">Play again</button></div>`;
    o.hidden = false;
    $('endUndo').addEventListener('click', undo);
    $('endAgain').addEventListener('click', restart);
    $('endAgain').focus();
}
// ------------------------------------------------------------------ setup
function build() {
    $('stage').insertAdjacentHTML('beforeend', `<div class="fighter you" data-id="${esc(duel.player)}"><div class="fx"></div>${sprite('warden')}<div class="nm">Warden</div><div class="hp"><i></i><span></span></div><div class="chips"></div></div>
     <div class="fighter boss" data-id="${esc(duel.boss)}"><div class="fx"></div>${sprite('tollkeeper')}<div class="nm">The Tollkeeper</div><div class="hp"><i></i><span></span></div><div class="chips"></div></div>`);
    $('actions').addEventListener('click', (ev) => {
        const b = ev.target.closest('[data-a]');
        if (b && !b.disabled)
            void act(b.dataset.a);
    });
    document.addEventListener('keydown', (ev) => {
        if (ev.target instanceof HTMLInputElement || ev.metaKey || ev.ctrlKey || ev.altKey)
            return;
        const i = Number(ev.key) - 1;
        if (i >= 0 && i < ACTIONS.length)
            void act(ACTIONS[i]);
        else if (ev.key === 'u' || ev.key === 'z')
            undo();
    });
    $('undo').addEventListener('click', undo);
    $('restart').addEventListener('click', restart);
    $('ask').addEventListener('click', () => void askSolver());
    $('pattern').textContent = PATTERN.map((a) => content.actions[a].name).join(' → ');
}
duel = new Duel();
build();
start(load());
