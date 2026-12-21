// Inline SVG sprites, lit from the upper left by the clock face.

const warden = `
<ellipse cx="60" cy="134" rx="34" ry="6" fill="#000" opacity=".35"/>
<path d="M40 128 l8-40 h24 l8 40z" fill="#1f5c55"/>
<path d="M60 88 h12 l8 40 h-20z" fill="#164641"/>
<path d="M38 70 q22-30 44 0 l-4 26 h-36z" fill="#2a7a70"/>
<path d="M60 52 q14 6 22 18 l-4 26 h-18z" fill="#1f5c55"/>
<path d="M44 56 q16-30 32 0 q-2 12-16 14 q-14-2-16-14z" fill="#2f8a7e"/>
<path d="M60 36 q12 6 16 20 q-2 12-16 14z" fill="#226a61"/>
<ellipse cx="60" cy="58" rx="9" ry="10" fill="#1a1420"/>
<circle cx="56" cy="57" r="1.8" fill="#bff5e8"/><circle cx="64" cy="57" r="1.8" fill="#bff5e8"/>
<path d="M88 20 l3 110 h4 l-3-110z" fill="#7a5a3c"/>
<path d="M82 22 h18 v4 h-18z" fill="#c98b4a"/>
<rect x="83" y="26" width="16" height="20" rx="3" fill="#c98b4a"/>
<rect x="86" y="29" width="10" height="14" rx="2" fill="#bff5e8"/>
<circle cx="91" cy="36" r="10" fill="#4fd1b5" opacity=".25"/>
<path d="M78 80 q8-4 12-14 l4 2 q-4 12-14 16z" fill="#2a7a70"/>`;

const tollkeeper = `
<ellipse cx="80" cy="152" rx="56" ry="8" fill="#000" opacity=".35"/>
<path d="M44 120 l-10 32 h14 l8-30z M110 120 l12 32 h14 l-10-32z" fill="#3c3a46"/>
<path d="M36 150 h22 v4 h-24z M116 150 h24 l1 4 h-25z" fill="#24222c"/>
<path d="M80 14 q-42 4-46 64 q-2 26-12 42 h116 q-10-16-12-42 q-4-60-46-64z" fill="#c98b4a"/>
<path d="M80 14 q42 4 46 64 q2 26 12 42 h-58z" fill="#9a6532"/>
<path d="M22 120 h116 v8 q-58 8-116 0z" fill="#7d4f26"/>
<path d="M44 46 q6-16 18-22" stroke="#f0c48a" stroke-width="4" fill="none" stroke-linecap="round"/>
<path d="M40 96 q40 8 80 0" stroke="#4fd1b5" stroke-width="3" fill="none" opacity=".55"/>
<path d="M38 104 q42 8 84 0" stroke="#4fd1b5" stroke-width="2" fill="none" opacity=".35"/>
<circle cx="80" cy="66" r="22" fill="#efe3c8"/>
<path d="M80 44 a22 22 0 0 1 0 44z" fill="#d6c7a6"/>
<circle cx="80" cy="66" r="22" fill="none" stroke="#3c3a46" stroke-width="4"/>
<path d="M80 66 v-15 M80 66 l10 6" stroke="#1a1420" stroke-width="3" stroke-linecap="round"/>
<circle cx="80" cy="66" r="3" fill="#ff5a4a"/>
<g fill="#3c3a46"><circle cx="80" cy="47" r="1.6"/><circle cx="99" cy="66" r="1.6"/><circle cx="80" cy="85" r="1.6"/><circle cx="61" cy="66" r="1.6"/></g>
<path d="M76 6 h8 v10 h-8z" fill="#3c3a46"/>
<path d="M126 70 q20-6 26-26 l6 2 q-4 26-30 32z" fill="#3c3a46"/>
<rect x="144" y="20" width="24" height="16" rx="3" transform="rotate(20 156 28)" fill="#5a5866"/>
<rect x="146" y="22" width="10" height="12" rx="2" transform="rotate(20 156 28)" fill="#3c3a46"/>`;

export function sprite(kind: 'warden' | 'tollkeeper'): string {
  return kind === 'warden'
    ? `<svg viewBox="0 0 120 140" aria-hidden="true">${warden}</svg>`
    : `<svg viewBox="0 0 170 160" aria-hidden="true">${tollkeeper}</svg>`;
}
