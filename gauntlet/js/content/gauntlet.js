// The Gauntlet's content: pure data. No game rules live here, only tables.
export const content = {
    attachments: {
        // ---- hero passives
        second_breath: {
            name: 'Second breath',
            description: 'Recover 40% of max health when a fight starts.',
            triggers: [{ on: 'FightStart', role: 'owner', effects: [{ heal: { target: 'self', amount: 'self.health.max * 0.4' } }] }],
        },
        // ---- upgrades: plain modifiers
        whetstone: { name: 'Whetstone', modifiers: [{ stat: 'attack', op: 'add', value: 3 }] },
        iron_skin: { name: 'Iron skin', modifiers: [{ stat: 'damage_reduction', op: 'add', value: 2 }] },
        keen_edge: { name: 'Keen edge', modifiers: [{ stat: 'crit_chance', op: 'add', value: 0.1 }] },
        brutality: { name: 'Brutality', modifiers: [{ stat: 'damage_dealt', op: 'add_pct', value: 0.2 }] },
        giants_blood: {
            name: "Giant's blood",
            modifiers: [{ stat: 'max_health', op: 'add_pct', value: 0.25 }],
        },
        executioner: { name: 'Executioner', modifiers: [{ stat: 'damage_dealt', op: 'add_pct', value: 0.5, vsTag: 'elite' }] },
        // ---- upgrades: triggers
        bloodthirst: {
            name: 'Bloodthirst ring',
            triggers: [{ on: 'HitResolved', role: 'source', when: 'event.crit', effects: [{ heal: { target: 'self', amount: 'event.damage * 0.6' } }] }],
        },
        thornmail: {
            name: 'Thornmail',
            modifiers: [{ stat: 'damage_reduction', op: 'add', value: 1 }],
            triggers: [
                { on: 'HitResolved', role: 'target', when: 'event.crit', effects: [{ apply: { attachment: 'braced', target: 'self' } }] },
                { on: 'HitResolved', role: 'target', effects: [{ damage: { target: 'source', amount: 2, pure: true, tags: ['thorns'] } }] },
            ],
        },
        braced: {
            name: 'Braced',
            modifiers: [{ stat: 'damage_reduction', op: 'add', value: 4 }],
            lifetime: { count: 2, on: 'TurnEnd', of: 'owner' },
            stacking: 'refresh',
        },
        venom_blade: {
            name: 'Venom blade',
            triggers: [
                { on: 'HitResolved', role: 'source', when: 'event.damage > 0', effects: [{ chance: { p: 0.4, then: [{ apply: { attachment: 'poisoned', target: 'target' } }] } }] },
            ],
        },
        poisoned: {
            name: 'Poisoned',
            lifetime: { count: 3, on: 'TurnEnd', of: 'owner' },
            stacking: { stack: 5 },
            triggers: [{ on: 'TurnStart', role: 'owner', effects: [{ damage: { target: 'self', by: 'applier', amount: '3 * stacks', pure: true, tags: ['poison'] } }] }],
        },
        berserker: {
            name: "Berserker's oath",
            grants: ['whirlwind'],
            triggers: [
                { on: 'DamageDealt', role: 'target', effects: [{ modify_resource: { resource: 'rage', delta: 15 } }] },
                { on: 'DamageDealt', role: 'source', effects: [{ modify_resource: { resource: 'rage', delta: 6 } }] },
            ],
        },
        undying: {
            name: 'Undying',
            triggers: [{
                    on: 'Died', timing: 'before', role: 'target', limit: { per: 'FightStart' },
                    effects: [{ heal: { target: 'self', amount: 'self.health.max * 0.3 - self.health' } }, { cancel: true }],
                }],
        },
        arcane_ward: {
            name: 'Arcane ward',
            triggers: [
                { on: 'FightStart', role: 'owner', effects: [{ modify_resource: { resource: 'shield', delta: 20 } }] },
                { on: 'TurnStart', role: 'owner', effects: [{ modify_resource: { resource: 'shield', delta: 3 } }] },
            ],
        },
        parry: {
            name: 'Parry',
            triggers: [{
                    on: 'Calculate', timing: 'before', role: 'target', limit: { per: 'TurnStart' },
                    effects: [{ modify_context: { op: 'mul', value: 0.5 } }],
                }],
        },
        // ---- enemy passives
        frenzy: {
            name: 'Frenzy',
            triggers: [{ on: 'HitResolved', role: 'source', when: 'event.crit', effects: [{ apply: { attachment: 'frenzied', target: 'self' } }] }],
        },
        frenzied: {
            name: 'Frenzied',
            modifiers: [{ stat: 'attack', op: 'mult_pct', value: 0.3 }],
            lifetime: { count: 2, on: 'TurnEnd', of: 'owner' },
            stacking: 'refresh',
        },
        troll_blood: {
            name: 'Troll blood',
            triggers: [{ on: 'TurnStart', role: 'owner', effects: [{ heal: { target: 'self', amount: 'self.health.max * 0.04' } }] }],
        },
        wave_power: {
            name: 'Deeper in the gauntlet',
            stacking: { stack: 20 },
            modifiers: [
                { stat: 'max_health', op: 'add_pct', value: 0.11 },
                { stat: 'attack', op: 'add_pct', value: 0.07 },
            ],
        },
    },
    actions: {
        strike: { name: 'Strike', targeting: 'enemy', effects: [{ damage: { amount: 'source.attack' } }] },
        whirlwind: {
            name: 'Whirlwind', cost: { rage: 40 }, targeting: 'all_enemies', tags: ['aoe'],
            effects: [{ damage: { amount: 'source.attack * 0.8' } }],
        },
        mend: { name: 'Mend', targeting: 'ally', tags: ['heal'], effects: [{ heal: { amount: '4 + source.attack * 1.5' } }] },
    },
    templates: {
        hero: { name: 'Hero', tags: ['hero'], stats: { max_health: 120, attack: 14, damage_reduction: 1 }, resources: ['health', 'rage', 'shield'], actions: ['strike'], passives: ['second_breath'] },
        goblin: { name: 'Goblin', tags: ['goblin'], stats: { max_health: 26, attack: 5, evasion: 0.08 }, resources: ['health'], actions: ['strike'] },
        wolf: { name: 'Wolf', tags: ['beast'], stats: { max_health: 20, attack: 4, crit_chance: 0.2, evasion: 0.12 }, resources: ['health'], actions: ['strike'], passives: ['frenzy'] },
        shaman: { name: 'Shaman', tags: ['goblin', 'caster'], stats: { max_health: 26, attack: 4 }, resources: ['health'], actions: ['strike', 'mend'] },
        orc: { name: 'Orc brute', tags: ['elite'], stats: { max_health: 60, attack: 9, damage_reduction: 2 }, resources: ['health'], actions: ['strike'] },
        troll: { name: 'Troll', tags: ['elite', 'boss'], stats: { max_health: 150, attack: 11, damage_reduction: 3 }, resources: ['health'], actions: ['strike'], passives: ['troll_blood'] },
    },
};
export const upgrades = [
    { id: 'whetstone', attachment: 'whetstone', text: '+3 attack', uses: 'Flat modifier' },
    { id: 'iron_skin', attachment: 'iron_skin', text: '+2 damage reduction', uses: 'Flat modifier' },
    { id: 'keen_edge', attachment: 'keen_edge', text: '+10% crit chance', uses: 'Flat modifier' },
    { id: 'brutality', attachment: 'brutality', text: '+20% damage dealt', uses: 'Additive % modifier' },
    { id: 'giants_blood', attachment: 'giants_blood', text: '+25% max health', uses: 'Additive % modifier' },
    { id: 'executioner', attachment: 'executioner', text: '+50% damage against elites', uses: 'Conditional modifier', unique: true },
    { id: 'bloodthirst', attachment: 'bloodthirst', text: 'When you crit, heal 60% of the damage', uses: 'Trigger as source', unique: true },
    { id: 'thornmail', attachment: 'thornmail', text: '+1 damage reduction. Attackers take 2 damage. When crit, gain Braced (+4 reduction, 2 turns)', uses: 'Trigger as target, timed buff', unique: true },
    { id: 'venom_blade', attachment: 'venom_blade', text: 'Hits have a 40% chance to poison: 3 damage a turn per stack, up to 5 stacks', uses: 'Chance, stacking debuff', unique: true },
    { id: 'berserker', attachment: 'berserker', text: 'Gain rage when hit or hitting. Unlocks Whirlwind: 40 rage, hits every enemy', uses: 'Granted action, resource cost', unique: true },
    { id: 'undying', attachment: 'undying', text: 'Once per fight, when you would die, survive at 30% health', uses: 'Before-death hook', unique: true },
    { id: 'arcane_ward', attachment: 'arcane_ward', text: 'Start each fight with a 20 shield, +3 each turn', uses: 'Inserted pipeline phase', unique: true },
    { id: 'parry', attachment: 'parry', text: 'The first hit you take each turn deals half damage', uses: 'Pipeline interceptor', unique: true },
];
/** Waves of enemy templates. Each wave also scales enemies with "wave_power" stacks. */
export const waves = [
    ['goblin', 'goblin'],
    ['goblin', 'wolf'],
    ['wolf', 'wolf', 'wolf'],
    ['goblin', 'shaman', 'goblin'],
    ['orc'],
    ['wolf', 'shaman', 'wolf'],
    ['goblin', 'orc', 'goblin'],
    ['wolf', 'orc', 'shaman'],
    ['orc', 'orc'],
    ['goblin', 'troll', 'goblin'],
];
export const customEvents = ['FightStart'];
