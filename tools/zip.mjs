// Packs dist/ into release/hero-roulette.zip (index.html at the archive root) for Yandex Games.
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, statSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const dist = resolve(root, 'dist');
const out = resolve(root, 'release', 'hero-roulette.zip');
mkdirSync(resolve(root, 'release'), { recursive: true });
rmSync(out, { force: true });
const html = readFileSync(resolve(dist, 'index.html'), 'utf8');
if (/(src|href)="\/(?!sdk\.js)/.test(html)) throw new Error('dist/index.html has absolute asset paths');
execFileSync('zip', ['-r', '-q', '-9', out, '.'], { cwd: dist });
console.log(`zip: ${out} (${(statSync(out).size / 1024).toFixed(0)} KB)`);
