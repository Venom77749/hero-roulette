/* Headless balance simulation: npm run sim -- [runs] [metaLevel] */
declare const process: { argv: string[]; env: Record<string, string | undefined> };
import { Run } from '../src/core/run';
import { metaBonuses, UPGRADES } from '../src/data/meta';
import type { Unit } from '../src/core/types';
import { RNG } from '../src/core/rng';
let botRng = new RNG(1);

const runs = Number(process.argv[2] || 30);
const metaLvl = Number(process.argv[3] || 0);
const lv: Record<string, number> = {};
for (const u of UPGRADES) lv[u.id] = Math.min(u.max, metaLvl >= 1 && u.max === 1 ? 1 : Math.round((u.max * metaLvl) / 10));
if (process.argv[4] === 'nounlock') { lv.unlockRogue = 0; lv.unlockShield = 0; }
if (process.argv[4] && process.argv[4].startsWith('only:')) { for (const k in lv) lv[k] = 0; const id = process.argv[4].slice(5); lv[id] = UPGRADES.find((u) => u.id === id)!.max; }

function bot(r: Run): void {
  // spin
  let guard = 0;
  while (r.canSpin() === 'ok' && guard++ < 20) {
    const o = r.spin();
    if (o?.golden && o.options) r.pickGolden(o.options.reduce((a, b) => (b.rarity > a.rarity ? b : a)));
  }
  // merges: stars first, then hybrids, then legends
  const all = (): Unit[] => [...r.bench.filter((x): x is Unit => !!x), ...r.fieldUnits];
  for (let pass = 0; pass < 6; pass++) {
    const us = all();
    let done = false;
    for (const a of us) {
      for (const b of us) {
        const pv = r.mergePreview(a, b);
        if (pv.kind === 'star' || pv.kind === 'legend' || (pv.kind === 'hybrid' && (r.benchFree() < 0 || r.fieldCount >= r.fieldCap))) {
          r.merge(a, b.onField ? b : a.onField ? (r.merge(b, a), null as unknown as Unit) : b);
          done = true; break;
        }
      }
      if (done) break;
    }
    if (!done) break;
  }
  // place
  for (let i = 0; i < r.bench.length; i++) {
    const u = r.bench[i];
    if (!u || r.fieldCount >= r.fieldCap) continue;
    const melee = u.def.proj === 'none';
    const a = botRng.next() * Math.PI * 2;
    const d = melee ? 110 + botRng.next() * 60 : 60 + botRng.next() * 40;
    r.placeFromBench(i, Math.cos(a) * d, Math.sin(a) * d);
  }
  // swap weak field units for stronger bench units when full
  if (r.fieldCount >= r.fieldCap) {
    const weakest = r.fieldUnits.slice().sort((a, b) => a.maxHp * a.atk - b.maxHp * b.atk)[0];
    const bi = r.bench.findIndex((b) => b && weakest && b.maxHp * b.atk > weakest.maxHp * weakest.atk * 1.3);
    if (weakest && bi >= 0) {
      const strong = r.bench[bi]!;
      r.bench[bi] = null;
      r.fieldToBench(weakest, bi);
      r.bench[r.bench.indexOf(weakest)] = null; r.bench[bi] = strong;
      const slot = r.bench.indexOf(null);
      if (slot >= 0) { r.bench[slot] = weakest; }
      r.placeFromBench(bi, weakest.postX, weakest.postY);
    }
  }
}

const nights: number[] = [];
const rar = [0, 0, 0, 0, 0, 0];
let totalEmbers = 0;
const t0 = Date.now();
for (let i = 0; i < runs; i++) {
  const mb = metaBonuses(lv); if (process.argv[5]) mb.classes = process.argv[5].split(',');
  botRng = new RNG(77 + i);
  const r = new Run(mb, new Set(), 1000 + i);
  r.spawnRadius = Number(process.env.SPAWN || 560);
  let t = 0; let botT = 0;
  const dt = 1 / 30;
  while (!r.over && r.night < 45 && t < 3600) {
    if (r.phase === 'dawn') { r.chooseBoon(r.boonOptions[0]); continue; }
    r.update(dt);
    r.world.events.length = 0; r.ui.length = 0;
    t += dt; botT += dt;
    if (botT > 0.5) { botT = 0; bot(r); }
  }
  nights.push(r.nightsSurvived);
  if (r.nightsSurvived < 3) console.log("early death seed", 1000 + i, "night", r.night, "phase", r.phase, "field", r.fieldCount, "bench", r.bench.filter(Boolean).length, "gold", r.gold);
  totalEmbers += r.embersEarned();
  void rar;
}
nights.sort((a, b) => a - b);
const avg = nights.reduce((a, b) => a + b, 0) / nights.length;
console.log(`meta=${metaLvl} runs=${runs} nights: min=${nights[0]} median=${nights[Math.floor(nights.length / 2)]} avg=${avg.toFixed(1)} max=${nights[nights.length - 1]} embers/run=${(totalEmbers / runs).toFixed(0)} (${Date.now() - t0}ms)`);

// rarity distribution check
const r = new Run(metaBonuses({}), new Set(), 7);
const N = 20000;
for (let i = 0; i < N; i++) rar[r.rollRarity()]++;
console.log('rarity %:', rar.map((c) => ((c / N) * 100).toFixed(1)).join(' / '));
