// Chequeos rápidos antes de deployar: sintaxis de todos los .js y geometría de las pistas.
// Uso: npm run check
import { execFileSync } from 'node:child_process';
import { readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TRACKS } from '../shared/tracks.js';
import { buildTrack, validateTrack } from '../public/js/game/trackgeo.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else if (/\.(m?js)$/.test(name)) out.push(p);
  }
  return out;
}

let problems = 0;
const files = ['server', 'shared', 'public/js', 'scripts'].flatMap((d) => walk(join(root, d)));
for (const f of files) {
  try {
    execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' });
  } catch (e) {
    problems++;
    console.error(`✗ ${f}\n${e.stderr}`);
  }
}
console.log(`Sintaxis: ${files.length} archivos revisados`);

for (const t of TRACKS) {
  const v = validateTrack(buildTrack(t));
  const mark = v.ok ? '✓' : '✗';
  console.log(`${mark} ${t.id.padEnd(10)} largo ${v.length}px · curva mín ${v.minR}/${v.needR} · separación mín ${v.minSep}/${v.needSep}`);
  if (!v.ok) problems++;
}

if (problems) {
  console.error(`\n${problems} problema(s)`);
  process.exit(1);
}
console.log('\nTodo OK');
