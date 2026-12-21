// Buff Juggler content: pure data. The Warden has almost no direct damage;
// the fight is won by timing buffs and debuffs against a boss whose pattern
// is known in advance.
export const content = {
    attachments: {
        // ---- Warden
        focus_flow: {
            name: 'Focus flow',
            description: 'Gain 3 focus at the start of each of your turns.',
            triggers: [{ on: 'TurnStart', role: 'owner', effects: [{ modify_resource: { resource: 'focus', delta: 3 } }] }],
        },
        braced: {
            name: 'Braced',
            description: 'Hits against you deal 40% damage. Recasting refreshes it, it does not stack.',
            triggers: [{ on: 'Calculate', timing: 'before', role: 'target', effects: [{ modify_context: { op: 'mul', value: 0.4 } }] }],
            lifetime: { count: 2, on: 'TurnEnd', of: 'owner' },
            stacking: 'refresh',
        },
        kindled: {
            name: 'Kindled',
            description: '+8 attack. Recasting refreshes it, it does not stack.',
            modifiers: [{ stat: 'attack', op: 'add', value: 8 }],
            lifetime: { count: 3, on: 'TurnEnd', of: 'owner' },
            stacking: 'refresh',
        },
        regrowth: {
            name: 'Regrowth',
            description: 'Heal 6 at the start of your next two turns. Each cast runs on its own timer.',
            triggers: [{ on: 'TurnStart', role: 'owner', effects: [{ heal: { target: 'self', amount: 6 } }] }],
            lifetime: { count: 3, on: 'TurnEnd', of: 'owner' },
            stacking: 'independent',
        },
        // ---- debuffs the Warden puts on the boss
        venom: {
            name: 'Venom',
            description: '4 damage per stack at the start of its turn, ignoring armour. Up to 5 stacks; each cast adds one and resets the timer.',
            triggers: [{ on: 'TurnStart', role: 'owner', effects: [{ damage: { target: 'self', by: 'applier', amount: '4 * stacks', pure: true, tags: ['poison'] } }] }],
            lifetime: { count: 3, on: 'TurnEnd', of: 'owner' },
            stacking: { stack: 5 },
        },
        frail: {
            name: 'Frail',
            description: 'Deals 35% less damage.',
            modifiers: [{ stat: 'damage_dealt', op: 'mult_pct', value: -0.35 }],
            lifetime: { count: 2, on: 'TurnEnd', of: 'owner' },
            stacking: 'refresh',
        },
        // ---- the Tollkeeper
        clockwork: {
            name: 'Clockwork',
            description: 'Advances its pattern at the end of each of its turns.',
            triggers: [{ on: 'TurnEnd', role: 'owner', effects: [{ modify_resource: { resource: 'cycle', delta: 1 } }] }],
        },
        wound_up: {
            name: 'Wound up',
            description: '+5 damage reduction until the end of its next turn.',
            modifiers: [{ stat: 'damage_reduction', op: 'add', value: 5 }],
            lifetime: { count: 2, on: 'TurnEnd', of: 'owner' },
            stacking: 'refresh',
        },
        exposed: {
            name: 'Exposed',
            description: 'Takes double damage until the end of its next turn.',
            triggers: [{ on: 'Calculate', timing: 'before', role: 'target', effects: [{ modify_context: { op: 'mul', value: 2 } }] }],
            lifetime: { count: 2, on: 'TurnEnd', of: 'owner' },
            stacking: 'refresh',
        },
        cracked_casing: {
            name: 'Cracked casing',
            description: 'At half health it overwinds, once.',
            triggers: [{
                    on: 'DamageDealt', role: 'target', when: 'self.health.pct <= 0.5', limit: { per: 'FightStart' },
                    effects: [{ apply: { attachment: 'overwound', target: 'self' } }],
                }],
        },
        overwound: {
            name: 'Overwound',
            description: '+30% attack for the rest of the fight.',
            modifiers: [{ stat: 'attack', op: 'mult_pct', value: 0.3 }],
        },
    },
    actions: {
        jab: { name: 'Jab', targeting: 'enemy', effects: [{ damage: { amount: 'source.attack' } }] },
        brace: { name: 'Brace', cost: { focus: 2 }, targeting: 'self', tags: ['buff'], effects: [{ apply: { attachment: 'braced' } }] },
        kindle: { name: 'Kindle', cost: { focus: 2 }, targeting: 'self', tags: ['buff'], effects: [{ apply: { attachment: 'kindled' } }] },
        regrowth: { name: 'Regrowth', cost: { focus: 3 }, targeting: 'self', tags: ['buff'], effects: [{ apply: { attachment: 'regrowth' } }] },
        venom: { name: 'Venom', cost: { focus: 3 }, targeting: 'enemy', tags: ['debuff'], effects: [{ apply: { attachment: 'venom' } }] },
        frail: { name: 'Frail', cost: { focus: 2 }, targeting: 'enemy', tags: ['debuff'], effects: [{ apply: { attachment: 'frail' } }] },
        swipe: { name: 'Swipe', targeting: 'enemy', effects: [{ damage: { amount: 'source.attack' } }] },
        wind_up: { name: 'Wind up', targeting: 'self', effects: [{ apply: { attachment: 'wound_up' } }] },
        toll: {
            name: 'Toll', targeting: 'enemy',
            effects: [{ damage: { amount: 'source.attack * 3' } }, { remove: { attachment: 'venom', target: 'self' } }],
        },
        recoil: { name: 'Recoil', targeting: 'self', effects: [{ apply: { attachment: 'exposed' } }] },
    },
    templates: {
        warden: {
            name: 'Warden', tags: ['hero'],
            stats: { max_health: 100, attack: 5, accuracy: 1, evasion: 0, crit_chance: 0 },
            resources: ['health', 'focus'],
            actions: ['jab', 'brace', 'kindle', 'regrowth', 'venom', 'frail'],
            passives: ['focus_flow'],
        },
        tollkeeper: {
            name: 'The Tollkeeper', tags: ['boss', 'construct'],
            stats: { max_health: 160, attack: 9, accuracy: 1, evasion: 0, crit_chance: 0 },
            resources: ['health', 'cycle'],
            actions: ['swipe', 'wind_up', 'toll', 'recoil'],
            passives: ['clockwork', 'cracked_casing'],
        },
    },
};
/** The Tollkeeper's fixed pattern. Its "cycle" resource says where it is. */
export const PATTERN = ['swipe', 'wind_up', 'toll', 'recoil'];
/** What the player sees for each boss intent. */
export const INTENT_TEXT = {
    swipe: 'Swipe: a normal hit',
    wind_up: 'Wind up: +5 armour until its next turn ends',
    toll: 'Toll: triple damage, and it shakes off all Venom',
    recoil: 'Recoil: exposed, takes double damage until its next turn ends',
};
export const customEvents = ['FightStart'];
