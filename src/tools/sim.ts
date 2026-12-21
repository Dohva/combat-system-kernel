// Headless balance runs: npm run sim [-- runs]
import { playHeadless, WAVES, type Run } from '../game/run.js';
import { upgrades, type Upgrade } from '../content/gauntlet.js';
import { nextRandom } from '../kernel/rng.js';

const N = Number(process.argv[2] ?? 2000);

function report(label: string, choose: (o: Upgrade[], r: Run) => string) {
  const reached = new Array(WAVES + 1).fill(0);
  let wins = 0;
  const t0 = Date.now();
  for (let s = 1; s <= N; s++) {
    const run = playHeadless(s, choose);
    if (run.phase === 'won') wins++;
    reached[run.phase === 'won' ? WAVES : run.wave]++;
  }
  const ms = Date.now() - t0;
  console.log(`${label.padEnd(18)} win ${(100 * wins / N).toFixed(1).padStart(5)}%  died at wave: ${reached.slice(0, WAVES).map((n, i) => `${i + 1}:${n}`).join(' ')}  (${N} runs, ${ms} ms)`);
}

const rand = { rng: 99 };
report('random picks', (o) => o[Math.floor(nextRandom(rand) * o.length)].id);
report('always first', (o) => o[0].id);
for (const u of upgrades) {
  report(`favour ${u.id}`, (o) => (o.find((x) => x.id === u.id) ?? o[0]).id);
}
