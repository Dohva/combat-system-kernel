// Inline SVG sprites, lit from the upper left. Enemies face left, the hero right.

const shadow = '<ellipse cx="60" cy="132" rx="38" ry="7" fill="#000" opacity=".28"/>';

const hero = `
${shadow}
<path d="M44 96 l-4 32 h12 l4-30z M66 98 l4 30 h12 l-6-32z" fill="#4a3a33"/>
<path d="M38 126 h16 v6 h-18z M68 126 h16 l2 6 h-18z" fill="#2a1f1a"/>
<path d="M36 58 q24-12 48 0 l4 42 q-28 10-56 0z" fill="#9aa6b5"/>
<path d="M60 52 q14 2 24 6 l4 42 q-14 5-28 5z" fill="#6f7b8c"/>
<path d="M48 62 h24 l2 44 h-28z" fill="#b8323a"/>
<path d="M60 62 h12 l2 44 h-14z" fill="#8e2530"/>
<path d="M50 74 l10 8 l10-8" stroke="#e9c26b" stroke-width="3" fill="none"/>
<circle cx="60" cy="38" r="17" fill="#aeb9c7"/>
<path d="M60 21 a17 17 0 0 1 0 34z" fill="#7c8898"/>
<rect x="48" y="36" width="26" height="4" rx="2" fill="#1d1a22"/>
<path d="M58 21 q4-12 14-10 q-6 4-8 11z" fill="#c8323c"/>
<path d="M88 66 l22-46 l5 3 l-20 46z" fill="#d9dee6"/>
<path d="M110 20 l5 3 l-2-9z" fill="#eef1f5"/>
<rect x="84" y="62" width="16" height="5" rx="2" transform="rotate(-25 92 64)" fill="#c49a3a"/>
<circle cx="88" cy="70" r="6" fill="#9aa6b5"/>
<ellipse cx="32" cy="80" rx="16" ry="20" fill="#1f8f80"/>
<ellipse cx="29" cy="78" rx="11" ry="14" fill="#2fc4a7"/>
<circle cx="31" cy="79" r="4" fill="#e9c26b"/>`;

const goblin = `
${shadow}
<path d="M48 104 l-4 24 h10 l3-22z M66 106 l4 22 h10 l-4-24z" fill="#3f6b2c"/>
<path d="M40 70 q20-10 40 0 l4 38 q-24 8-48 0z" fill="#7a5a3c"/>
<path d="M60 64 q12 2 20 6 l4 38 q-12 4-24 4z" fill="#5d4330"/>
<path d="M30 30 l18 14 l-4 8z M90 30 l-18 14 l4 8z" fill="#6aa84f"/>
<circle cx="60" cy="48" r="18" fill="#76b85a"/>
<path d="M60 30 a18 18 0 0 1 0 36z" fill="#5a9442"/>
<circle cx="52" cy="46" r="3.5" fill="#ffe14d"/><circle cx="66" cy="46" r="3.5" fill="#ffe14d"/>
<path d="M50 57 q8 5 18 0" stroke="#2a3d1f" stroke-width="2" fill="none"/>
<path d="M52 58 l2 4 l2-4z M62 58 l2 4 l2-4z" fill="#f4efe0"/>
<path d="M30 82 l-14 -10 l3-4 l14 10z" fill="#c7ccd4"/>
<circle cx="34" cy="84" r="6" fill="#76b85a"/>`;

const wolf = `
${shadow}
<path d="M30 104 l-2 24 h9 l3-22z M46 106 l0 22 h9 l0-22z M78 104 l2 24 h9 l-2-24z M92 100 l4 28 h9 l-4-28z" fill="#5d636e"/>
<path d="M24 74 q26-22 74-8 q16 6 16 22 q0 18-24 20 h-52 q-18-4-14-34z" fill="#8a919c"/>
<path d="M60 100 h30 q24-2 24-20 q0 18-24 26 h-34z" fill="#666d79"/>
<path d="M98 70 q20-8 22-24 q-10 8-22 10z" fill="#8a919c"/>
<path d="M6 66 q8-20 30-20 l8 18 q-10 14-36 10z" fill="#9aa1ac"/>
<path d="M28 46 l4-16 l8 18z M38 48 l8-14 l4 18z" fill="#6f7682"/>
<path d="M6 66 l16 6 l-14 2z" fill="#3a3d44"/>
<circle cx="24" cy="56" r="3" fill="#ffcf3d"/>
<path d="M10 70 l3 5 l3-4 l3 5 l3-5" stroke="#f4efe0" stroke-width="2" fill="none"/>`;

const shaman = `
${shadow}
<path d="M38 66 q22-12 44 0 l8 62 h-60z" fill="#5e3a74"/>
<path d="M60 58 q14 2 22 8 l8 62 h-30z" fill="#47295a"/>
<path d="M32 30 l16 14 l-4 8z M88 30 l-16 14 l4 8z" fill="#6aa84f"/>
<circle cx="60" cy="46" r="17" fill="#76b85a"/>
<path d="M46 34 q14-8 28 0 q2 18-14 22 q-16-4-14-22z" fill="#efe6d2"/>
<path d="M60 30 q8 0 14 4 q2 18-14 22z" fill="#cfc4ac"/>
<circle cx="53" cy="42" r="3" fill="#1d1a22"/><circle cx="67" cy="42" r="3" fill="#1d1a22"/>
<path d="M54 50 h12" stroke="#1d1a22" stroke-width="2"/>
<path d="M24 20 l4 108 h5 l-3-108z" fill="#7a5a3c"/>
<circle cx="26" cy="18" r="9" fill="#2fc4a7" opacity=".35"/>
<circle cx="26" cy="18" r="5" fill="#8ff0dc"/>
<path d="M22 30 q-6 6 0 12 M30 30 q6 6 0 12" stroke="#efe6d2" stroke-width="2" fill="none"/>`;

const orc = `
${shadow}
<path d="M38 100 l-6 28 h14 l4-26z M72 102 l6 26 h14 l-6-28z" fill="#2f4d22"/>
<path d="M22 56 q38-18 76 0 l2 50 q-40 12-80 0z" fill="#4e7d3a"/>
<path d="M60 48 q22 2 38 8 l2 50 q-20 6-40 6z" fill="#3b6129"/>
<path d="M34 76 h52 v22 h-52z" fill="#5d4330"/>
<path d="M20 54 q8-14 24-10 l-4 18 q-14 2-20-8z" fill="#7d8794"/>
<path d="M100 54 q-8-14-24-10 l4 18 q14 2 20-8z" fill="#5c6571"/>
<circle cx="60" cy="38" r="19" fill="#5a8f43"/>
<path d="M60 19 a19 19 0 0 1 0 38z" fill="#44702f"/>
<path d="M46 34 h10 M64 34 h10" stroke="#2a1f1a" stroke-width="3"/>
<circle cx="51" cy="38" r="2.5" fill="#ff5a3c"/><circle cx="69" cy="38" r="2.5" fill="#ff5a3c"/>
<path d="M50 50 l3-9 l3 9z M64 50 l3-9 l3 9z" fill="#f4efe0"/>
<path d="M16 20 l6 90 h5 l-5-90z" fill="#6b4c32"/>
<path d="M2 18 q16-12 26 2 q-4 16-24 14 q-6-6-2-16z" fill="#c7ccd4"/>
<path d="M2 18 q8 8 26 2 q-4 16-24 14z" fill="#9aa1ac"/>`;

const troll = `
${shadow}
<path d="M30 98 l-8 30 h20 l6-28z M74 100 l8 28 h20 l-8-30z" fill="#4c6470"/>
<path d="M14 50 q46-26 92 0 q8 34-4 58 q-42 12-84 0 q-12-24-4-58z" fill="#6f8b98"/>
<path d="M60 38 q26 2 46 12 q8 34-4 58 q-20 6-42 6z" fill="#56707d"/>
<path d="M24 60 q10-6 18 4 q-6 10-18 4z M80 84 q10-6 16 2 q-6 8-16 4z" fill="#6f9a52"/>
<circle cx="60" cy="34" r="20" fill="#7d99a6"/>
<path d="M60 14 a20 20 0 0 1 0 40z" fill="#62808d"/>
<path d="M42 28 q8-6 14 0 M64 28 q8-6 14 0" stroke="#2c3a42" stroke-width="3" fill="none"/>
<circle cx="50" cy="32" r="3" fill="#ffcf3d"/><circle cx="70" cy="32" r="3" fill="#ffcf3d"/>
<path d="M46 46 q14 8 28 0" stroke="#2c3a42" stroke-width="3" fill="none"/>
<path d="M50 46 l2 6 l2-6z M66 46 l2 6 l2-6z" fill="#f4efe0"/>
<path d="M2 24 q12-8 18 2 l12 74 h-10z" fill="#6b4c32"/>
<path d="M2 24 q12-8 18 2 q-6 6-14 4z" fill="#8a6644"/>
<circle cx="6" cy="22" r="3" fill="#c7ccd4"/><circle cx="16" cy="18" r="3" fill="#c7ccd4"/>`;

const SPRITES: Record<string, string> = { hero, goblin, wolf, shaman, orc, troll };

export function sprite(template: string): string {
  return `<svg viewBox="0 0 120 140" aria-hidden="true">${SPRITES[template] ?? goblin}</svg>`;
}
