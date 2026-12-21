#!/usr/bin/env node
// Build examples, and assemble the GitHub Pages site.
//
//   node scripts/examples.mjs build <name>   build examples/<name>/site
//   node scripts/examples.mjs pages          build every example into pages-dist/
//   node scripts/examples.mjs typecheck      type-check every example against the built library
//
// An example is any folder in examples/ with an example.json, a tsconfig.json
// and a public/ folder. Its site is: compiled JS in js/, public/ files at the
// root, and the kernel library in lib/ (the page's import map points there).

import { execSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const run = (cmd) => execSync(cmd, { cwd: root, stdio: 'inherit' });
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function examples() {
  const dir = join(root, 'examples');
  return readdirSync(dir)
    .filter((d) => existsSync(join(dir, d, 'example.json')))
    .map((name) => ({ name, ...JSON.parse(readFileSync(join(dir, name, 'example.json'), 'utf8')) }))
    .sort((a, b) => String(a.label ?? '').localeCompare(String(b.label ?? ''), 'en', { numeric: true }) || a.name.localeCompare(b.name));
}

function buildLibrary() {
  run('npm run build --silent');
}

function buildExample(name) {
  const ex = join(root, 'examples', name);
  if (!existsSync(join(ex, 'example.json'))) throw new Error(`No example "${name}" (examples/${name}/example.json is missing)`);
  const site = join(ex, 'site');
  rmSync(site, { recursive: true, force: true });
  run(`npx tsc -p ${JSON.stringify(relative(root, ex))}`);
  cpSync(join(ex, 'public'), site, { recursive: true });
  cpSync(join(root, 'dist'), join(site, 'lib'), { recursive: true });
  return site;
}

/** Only what a browser needs: no type declarations, no command-line tools. */
const servable = (src) => !src.endsWith('.d.ts') && !src.split(sep).join('/').includes('/js/tools');

function landing(list) {
  const cards = list
    .map(
      (e) => `
      <li>
        <a href="./${esc(e.name)}/">
          <span class="label">${esc(e.label ?? '')}</span>
          <b>${esc(e.title)}</b>
          <span>${esc(e.summary)}</span>
          ${e.exercises?.length ? `<ul>${e.exercises.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
          <em>Play at /${esc(e.name)}</em>
        </a>
      </li>`,
    )
    .join('');
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Combat system kernel examples</title>
<style>
:root{color-scheme:dark;--bg:#2a1416;--panel:#371b1d;--line:#5a3030;--ink:#f6eadb;--mute:#cdb5a0;--sand:#d9a35b;--acc:#2fc4a7}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:var(--bg);color:var(--ink);font:17px/1.55 system-ui,sans-serif}
main{max-width:900px;margin:0 auto;padding:48px max(4vw,16px)}
h1{font:800 clamp(32px,6vw,48px)/1.05 Georgia,serif;margin:0 0 10px}
p{color:var(--mute);margin:0 0 32px;max-width:62ch}
ol{list-style:none;margin:0;padding:0;display:grid;gap:16px}
ol>li>a{display:flex;flex-direction:column;gap:6px;padding:20px;border-radius:14px;background:var(--panel);border:2px solid var(--line);color:inherit;text-decoration:none}
ol>li>a:hover,ol>li>a:focus-visible{border-color:var(--sand);outline:none}
.label{font-size:14px;color:var(--acc)}
b{font:700 24px/1.2 Georgia,serif;color:var(--sand)}
ul{display:flex;flex-wrap:wrap;gap:6px;list-style:none;margin:6px 0 0;padding:0}
ul li{font-size:14px;padding:2px 8px;border-radius:6px;background:var(--bg);color:var(--mute)}
em{font-style:normal;font-size:15px;color:var(--acc);margin-top:4px}
footer{margin-top:40px;font-size:15px;color:var(--mute)}
a{color:var(--sand)}
</style>
</head>
<body>
<main>
  <h1>Combat system kernel</h1>
  <p>Small games built on a modular, data-driven RPG combat kernel. Each one tests a different part of the system.</p>
  <ol>${cards}
  </ol>
  <footer>Built automatically from the main branch.</footer>
</main>
</body>
</html>
`;
}

function pages() {
  const out = join(root, 'pages-dist');
  const list = examples();
  buildLibrary();
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out);
  for (const e of list) {
    const site = buildExample(e.name);
    cpSync(site, join(out, e.name), { recursive: true, filter: servable });
  }
  writeFileSync(join(out, 'index.html'), landing(list));
  writeFileSync(join(out, '.nojekyll'), '');
  console.log(`Pages site in pages-dist/: ${list.map((e) => `/${e.name}/`).join(', ')}`);
}

const [cmd, name] = process.argv.slice(2);
if (cmd === 'build' && name) {
  buildLibrary();
  buildExample(name);
} else if (cmd === 'pages') {
  pages();
} else if (cmd === 'typecheck') {
  buildLibrary();
  for (const e of examples()) run(`npx tsc -p ${JSON.stringify(join('examples', e.name))} --noEmit`);
} else {
  console.error('Usage: node scripts/examples.mjs build <name> | pages | typecheck');
  process.exit(1);
}
