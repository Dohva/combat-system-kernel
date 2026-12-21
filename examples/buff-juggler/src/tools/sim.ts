// Headless checks of the puzzle: npm run buff-juggler:sim
import { bossIntent, playWith, type Duel } from '../duel.js';
import { actionsOf, solve } from '../solver.js';

function report(label: string, d: Duel) {
  console.log(`${label.padEnd(16)} ${d.phase.padEnd(4)} round ${String(d.round).padStart(2)}  warden ${Math.round(d.hero.res.health)} hp  tollkeeper ${Math.round(d.tollkeeper.res.health)} hp`);
}

report('jab only', playWith(() => 'jab'));
report('venom spam', playWith((d) => (d.legal().includes('venom') ? 'venom' : 'jab')));
// A reasonable player: brace before tolls, keep venom up after them, kindle otherwise.
report('sensible', playWith((d) => {
  const legal = d.legal();
  const next = bossIntent(d.tollkeeper);
  const has = (id: string) => d.hero.attachments.some((a) => a.def === id);
  if (next === 'toll' && legal.includes('brace') && !has('braced')) return 'brace';
  if (next === 'recoil' && legal.includes('kindle') && !has('kindled')) return 'kindle';
  if (d.tollkeeper.attachments.some((a) => a.def === 'exposed')) return 'jab';
  if (next !== 'toll' && legal.includes('venom')) return 'venom';
  if (d.hero.res.health < 45 && legal.includes('regrowth')) return 'regrowth';
  if (legal.includes('frail') && next === 'toll') return 'frail';
  return 'jab';
}));

const t0 = Date.now();
const s = solve(Number(process.argv[2] ?? 200));
console.log(`solver           ${s.won ? 'won' : 'lost'} in ${s.rounds} rounds with ${Math.round(s.heroHealth)} hp left (${s.explored} states, ${Date.now() - t0} ms)`);
console.log(`  line: ${s.actions.join(' ')}`);
void actionsOf;
