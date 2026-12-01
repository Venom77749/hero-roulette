import { RNG } from './rng';
import { World } from './world';
import type { ClassId, Enemy, EnemyDef, Phase, Unit } from './types';
import { UNITS, hybridFor, legendFor } from '../data/units';
import { BOSS_ORDER, DAY_POOL, ENEMIES, NIGHT_POOL } from '../data/enemies';
import { BOONS, BOON_BY_ID } from '../data/boons';
import { RARITY_MULT, RARITY_WEIGHTS, SELL_VALUE, STAR_MULT, PITY_SPINS } from '../data/rarity';
import type { MetaBonuses } from '../data/meta';

export const DAY_LEN = 22;
export const DUSK_LEN = 3;
export const BASE_FIRE_HP = 500;
export const CAMP_R = 225;
export const MIN_FIRE_GAP = 52;
export const START_GOLD = 30;

export type UiEvent =
  | { t: 'toast'; key: string; color?: string }
  | { t: 'gold'; amount: number; x?: number; y?: number }
  | { t: 'phase'; phase: Phase; night: number; boss: boolean }
  | { t: 'merge'; kind: 'star' | 'hybrid' | 'legend'; unit: Unit; isNew: boolean }
  | { t: 'combo'; n: number }
  | { t: 'over' }
  | { t: 'dawn' }
  | { t: 'bossKill'; e: Enemy };

export interface SpinOutcome { defId: string; rarity: number; golden: boolean; options?: { defId: string; rarity: number }[]; unit?: Unit }

export type MergeKind = 'star' | 'hybrid' | 'legend' | 'none';
export interface MergePreview { kind: MergeKind; defId: string; rarity: number; stars: number; known: boolean }

interface WaveState { budget: number; total: number; spawnT: number; interval: number; lanes: number[]; boss: string | null; bossAt: number; bossSpawned: boolean }

export class Run {
  rng: RNG;
  world: World;
  night = 1;
  phase: Phase = 'day';
  phaseT = 0;
  gold: number;
  spinsCycle = 0;
  pity = 0;
  totalSpins = 0;
  freeSpins = 0;
  bench: (Unit | null)[];
  boons: Record<string, number> = {};
  boonOptions: string[] = [];
  kills = 0;
  bosses = 0;
  combo = 0;
  comboT = 0;
  bestCombo = 0;
  newDiscoveries: string[] = [];
  over = false;
  revived = false;
  paused = false;
  holdSpawns = false; // tutorial: wait for first placement
  spawnRadius = 560;
  /** optional: distance from the fire to the visible edge in a direction (set by the view) */
  spawnDist: ((angle: number) => number) | null = null;
  ui: UiEvent[] = [];
  forced: { defId: string; rarity: number }[] = [];
  classes: string[];
  private wave: WaveState = { budget: 0, total: 0, spawnT: 0, interval: 1, lanes: [], boss: null, bossAt: 0, bossSpawned: false };
  private nextUid = 1;

  constructor(public meta: MetaBonuses, public discovered: Set<string>, seed?: number) {
    this.rng = new RNG(seed);
    this.world = new World(this.rng);
    this.gold = START_GOLD + meta.startGold;
    this.bench = new Array(6 + meta.benchBonus).fill(null);
    const fmax = BASE_FIRE_HP * meta.fireHpMult;
    this.world.fire.hp = fmax; this.world.fire.maxHp = fmax;
    this.classes = this.pickClasses();
    this.world.onKill = (e) => this.handleKill(e);
    this.world.makeSummon = (x, y, src) => {
      const s = this.makeUnit('summon_wolf', Math.min(5, src.rarity), src.stars);
      s.x = x; s.y = y; s.postX = 0; s.postY = 0; s.onField = true; s.lifeT = 9;
      this.computeStats(s);
      s.hp = s.maxHp;
      return s;
    };
    if (meta.startUnit > 0) {
      const u = this.makeUnit(this.rng.pick(this.classes), meta.startUnit >= 2 ? 3 : 2, 1);
      this.addToBench(u);
    }
    this.applyMods();
    this.startPhase('day');
  }

  // ================================================================= helpers
  get fieldUnits(): Unit[] { return this.world.units.filter((u) => u.onField && u.lifeT === 0); }
  get fieldCount(): number { return this.fieldUnits.length; }
  get fieldCap(): number { return Math.min(14, 4 + Math.floor((this.night - 1) / 3) + this.meta.capBonus + (this.boons.reinforce || 0)); }
  static hpMult(n: number): number { return Math.pow(1.26, n - 1) * (1 + 0.015 * (n - 1) * (n - 1)) * (n >= 3 ? 1.75 : 1 + 0.375 * (n - 1)); }
  static atkMult(n: number): number { return Math.pow(1.19, n - 1) * (n >= 3 ? 1.4 : 1 + 0.2 * (n - 1)); }
  get luck(): number { return this.meta.luck + (this.boons.star || 0) * 4 + (this.night - 1) * 0.6; }
  get spinCost(): number {
    const base = (10 + 2 * this.spinsCycle) * (1 - this.meta.discount) * (1 - 0.2 * (this.boons.luckycoin || 0));
    return Math.max(3, Math.round(base));
  }
  get nightsSurvived(): number { return this.night - 1; }
  isBossNight(n = this.night): boolean { return n % 5 === 0; }

  makeUnit(defId: string, rarity: number, stars: number): Unit {
    const def = UNITS[defId];
    const u: Unit = {
      uid: this.nextUid++, def, rarity, stars, bonus: 0, x: 0, y: 0, postX: 0, postY: 0,
      hp: 1, maxHp: 1, atk: 1, aspd: 1, range: def.range, crit: def.crit, splash: def.splash, heal: 0, dr: 0, shield: 0,
      cd: 0.3, hits: 0, frenzy: 0, stun: 0, ko: false, target: -1, summonT: 2, shieldT: 1.5, pulseT: 1, blinkT: 0, lifeT: 0,
      revived: false, healMult: 1, lifesteal: 0, facing: 1, attackAnim: 0, onField: false,
    };
    this.computeStats(u);
    u.hp = u.maxHp;
    return u;
  }

  private has(u: Unit, c: ClassId): boolean { return u.def.classes.includes(c); }

  classCounts(): Record<ClassId, number> {
    const c: Record<ClassId, number> = { warrior: 0, archer: 0, mage: 0, priest: 0, rogue: 0, shield: 0 };
    for (const u of this.fieldUnits) for (const k of u.def.classes) c[k]++;
    return c;
  }

  synergyTier(cls: ClassId, counts = this.classCounts()): number { const n = counts[cls]; return n >= 4 ? 2 : n >= 2 ? 1 : 0; }

  computeStats(u: Unit, counts = this.classCounts()): void {
    const b = this.boons;
    const d = u.def;
    const m = RARITY_MULT[u.rarity] * STAR_MULT[u.stars] * (1 + u.bonus) * this.meta.power;
    const tier = (c: ClassId) => (this.has(u, c) ? this.synergyTier(c, counts) : 0);
    let hp = d.hp * m * (1 + 0.3 * (b.steel || 0));
    let atk = d.atk * m * (1 + 0.15 * (b.warcry || 0));
    let aspd = d.aspd;
    let crit = d.crit + 0.12 * (b.shadowstep || 0);
    let splash = d.splash;
    let heal = 1 + 0.5 * (b.grace || 0);
    let dr = 0;
    const tw = tier('warrior'); if (tw) { hp *= tw === 2 ? 1.4 : 1.2; if (tw === 2) atk *= 1.2; }
    const ta = tier('archer'); if (ta) aspd *= ta === 2 ? 1.45 : 1.2;
    const tm = tier('mage'); if (tm) atk *= tm === 2 ? 1.45 : 1.2;
    const tp = tier('priest'); if (tp) heal *= tp === 2 ? 1.6 : 1.3;
    const tr = tier('rogue'); if (tr) crit += tr === 2 ? 0.28 : 0.12;
    const ts = this.synergyTier('shield', counts); if (ts) dr += ts === 2 ? 0.25 : 0.12;
    if (this.has(u, 'archer')) atk *= 1 + 0.3 * (b.sharp || 0);
    if (this.has(u, 'warrior')) aspd *= 1 + 0.25 * (b.fury || 0);
    if (this.has(u, 'mage')) { atk *= 1 + 0.25 * (b.arcana || 0); splash *= 1 + 0.15 * (b.arcana || 0); }
    if (d.kind === 'summon') { hp *= 0.8; }
    const ratio = u.maxHp > 0 ? u.hp / u.maxHp : 1;
    u.maxHp = hp; u.hp = Math.max(u.ko ? 0 : 1, Math.min(hp, hp * ratio));
    u.atk = atk; u.aspd = aspd; u.crit = Math.min(0.9, crit); u.splash = splash; u.healMult = heal; u.dr = dr;
    u.lifesteal = (d.ab.lifesteal || 0);
    u.range = d.range;
  }

  recalcAll(): void {
    const counts = this.classCounts();
    for (const u of this.world.units) this.computeStats(u, counts);
    for (const u of this.bench) if (u) this.computeStats(u, counts);
  }

  applyMods(): void {
    const b = this.boons;
    const tp = this.synergyTier('priest');
    this.world.mods = {
      vamp: 0.1 * (b.vamp || 0), critBonus: 0, volley: 0.25 * (b.volley || 0), corpse: b.corpse || 0, frost: b.frost || 0,
      firebolt: 1 + (b.firebolt || 0), fireAura: this.meta.fireAura, fireRegen: tp === 2 ? 4 + this.night * 0.6 : 0, rally: !!b.rally,
      fireBoltDmg: (10 + 12 * (b.firebolt || 0)) * Math.pow(Run.hpMult(this.night), 0.6),
    };
  }

  // ================================================================= update
  update(dt: number): void {
    if (this.over || this.paused || this.phase === 'dawn') return;
    this.phaseT += dt;
    if (this.comboT > 0) { this.comboT -= dt; if (this.comboT <= 0) { this.combo = 0; } }
    this.updateWave(dt);
    this.world.update(dt);
    if (this.world.fire.hp <= 0 && !this.over) {
      this.world.fire.hp = 0;
      this.over = true;
      this.ui.push({ t: 'over' });
      return;
    }
    if (this.phase === 'day' && this.phaseT >= DAY_LEN) this.startPhase('dusk');
    else if (this.phase === 'dusk' && this.phaseT >= DUSK_LEN) this.startPhase('night');
    else if (this.phase === 'night' && this.wave.budget <= 0 && (!this.wave.boss || this.wave.bossSpawned) && this.world.enemies.length === 0 && this.phaseT > 8) {
      this.startPhase('dawn');
    }
  }

  private startPhase(p: Phase): void {
    this.phase = p;
    this.phaseT = 0;
    const n = this.night;
    if (p === 'day') {
      const budget = Math.round(3 + n * 2.6 + Math.pow(n, 1.25));
      this.wave = { budget, total: budget, spawnT: 2.5, interval: (DAY_LEN - 4) / Math.max(1, budget / 1.6), lanes: this.pickLanes(n < 3 ? 1 : 2), boss: null, bossAt: 0, bossSpawned: true };
    } else if (p === 'night') {
      const boss = this.isBossNight();
      let budget = Math.round(8 + n * 6 + Math.pow(n, 1.5));
      if (boss) budget = Math.round(budget * 0.6);
      const dur = Math.min(42, 24 + n * 1.2);
      this.wave = { budget, total: budget, spawnT: 1.2, interval: dur / Math.max(1, budget / 2.2), lanes: this.pickLanes(n < 2 ? 2 : 3), boss: boss ? BOSS_ORDER[(n / 5 - 1) % BOSS_ORDER.length] : null, bossAt: dur * 0.45, bossSpawned: !boss };
    } else if (p === 'dawn') {
      this.boonOptions = this.rollBoons();
      this.ui.push({ t: 'dawn' });
    }
    if (p !== 'dawn') this.ui.push({ t: 'phase', phase: p, night: n, boss: p === 'night' && this.isBossNight() });
    this.world.emit({ t: 'phase', phase: p, night: n });
  }

  private pickLanes(k: number): number[] {
    const base = this.rng.range(0, Math.PI * 2);
    const lanes: number[] = [];
    for (let i = 0; i < k; i++) lanes.push(base + (i * Math.PI * 2) / k + this.rng.range(-0.4, 0.4));
    return lanes;
  }

  private updateWave(dt: number): void {
    if (this.holdSpawns) return;
    if (this.phase !== 'day' && this.phase !== 'night') return;
    const w = this.wave;
    if (w.boss && !w.bossSpawned && this.phaseT >= w.bossAt) {
      w.bossSpawned = true;
      const a = this.rng.pick(w.lanes);
      const n = this.night;
      const bdef = ENEMIES[w.boss];
      const br = this.spawnDist ? this.spawnDist(a) + 30 : this.spawnRadius;
      this.world.spawnEnemy(bdef, Math.cos(a) * br, Math.sin(a) * br, Run.hpMult(n) / Run.hpMult(5), Run.atkMult(n) / Run.atkMult(5));
    }
    if (w.budget <= 0) return;
    w.spawnT -= dt;
    if (w.spawnT > 0) return;
    w.spawnT = w.interval * this.rng.range(0.7, 1.3);
    const n = this.night;
    const pool = (this.phase === 'day' ? DAY_POOL : NIGHT_POOL).filter((d) => d.minNight <= n);
    const packSize = Math.min(w.budget, this.rng.int(1, Math.min(5, 1 + Math.floor(n / 2))) + (this.phase === 'night' ? 1 : 0));
    const lane = this.rng.chance(0.85) ? this.rng.pick(w.lanes) : this.rng.range(0, Math.PI * 2);
    this.world.emit({ t: 'spawnPack', angle: lane });
    let left = packSize;
    while (left > 0 && w.budget > 0) {
      const affordable = pool.filter((d) => d.cost <= w.budget);
      if (!affordable.length) { w.budget = 0; break; }
      const def = this.rng.weighted(affordable, (d) => d.weight);
      w.budget -= def.cost; left -= def.cost;
      this.spawnOne(def, lane);
    }
  }

  private spawnOne(def: EnemyDef, lane: number): void {
    const n = this.night;
    const a = lane + this.rng.range(-0.28, 0.28);
    const r = (this.spawnDist ? this.spawnDist(a) + 20 : this.spawnRadius) + this.rng.range(0, 50);
    const hpMult = Run.hpMult(n) * (this.phase === 'day' ? 0.85 : 1);
    const atkMult = Run.atkMult(n);
    let elite: Enemy['elite'] = null;
    if (n >= 2 && this.rng.chance(Math.min(0.28, 0.02 + 0.012 * n))) elite = this.rng.pick(['fast', 'armored', 'vampire', 'giant'] as const);
    this.world.spawnEnemy(def, Math.cos(a) * r, Math.sin(a) * r, hpMult, atkMult, elite);
  }

  private handleKill(e: Enemy): number {
    this.kills++;
    this.combo++;
    this.comboT = 1.6;
    if (this.combo > this.bestCombo) this.bestCombo = this.combo;
    if (this.combo === 10 || this.combo === 25 || this.combo === 50 || this.combo === 100) {
      const bonus = this.combo;
      this.gold += bonus;
      this.ui.push({ t: 'combo', n: this.combo });
    }
    let g = e.def.gold * this.meta.goldMult;
    const special = !!e.elite || !!e.def.boss;
    if (e.elite) g *= 4;
    if (special && this.boons.bounty) g *= 3;
    g += this.boons.goldrush || 0;
    const gold = Math.max(1, Math.round(g));
    this.gold += gold;
    if (e.def.boss) { this.bosses++; this.ui.push({ t: 'bossKill', e }); }
    return gold;
  }

  // ================================================================= roulette
  rollRarity(): number {
    const luck = this.luck;
    const forcePity = this.pity >= PITY_SPINS - 1;
    const idx = [0, 1, 2, 3, 4, 5].filter((r) => !forcePity || r >= 3);
    const r = this.rng.weighted(idx, (r) => RARITY_WEIGHTS[r] * (r > 0 ? 1 + luck * 0.07 * r : 1));
    if (r >= 3) this.pity = 0; else this.pity++;
    return r;
  }

  /** 40% of the time the roulette favours classes already in the squad (keeps stars/hybrids reachable). */
  rollClass(): string {
    const owned = new Set<string>();
    for (const u of [...this.bench, ...this.fieldUnits]) if (u && u.def.kind === 'base') owned.add(u.def.id);
    const pool = this.classes.filter((c) => owned.has(c));
    if (pool.length && this.rng.chance(0.4)) return this.rng.pick(pool);
    return this.rng.pick(this.classes);
  }

  /** 4 classes per run from the unlocked ones: at least one shooter, at most two pure melee. */
  private pickClasses(): string[] {
    const all = this.meta.classes.slice();
    if (all.length <= 4) return all;
    const melee = ['warrior', 'rogue', 'shield'];
    for (let tries = 0; tries < 50; tries++) {
      const pool = all.slice(); const out: string[] = [];
      while (out.length < 4) out.push(pool.splice(Math.floor(this.rng.next() * pool.length), 1)[0]);
      const m = out.filter((c) => melee.includes(c)).length;
      if (m <= 2 && (out.includes('archer') || out.includes('mage'))) return out;
    }
    return ['warrior', 'archer', 'mage', 'priest'];
  }

  benchFree(): number { return this.bench.findIndex((b) => b === null); }

  canSpin(): 'ok' | 'gold' | 'bench' {
    if (this.benchFree() < 0) return 'bench';
    if (this.freeSpins <= 0 && this.gold < this.spinCost) return 'gold';
    return 'ok';
  }

  /** performs a spin. Golden spins return options and require pickGolden(). */
  spin(adFree = false): SpinOutcome | null {
    const can = this.canSpin();
    if (can === 'bench') return null;
    if (!adFree) {
      if (this.freeSpins > 0) this.freeSpins--;
      else { if (can === 'gold') return null; this.gold -= this.spinCost; this.spinsCycle++; }
    }
    this.totalSpins++;
    const forced = this.forced.shift();
    if (forced) {
      const u = this.makeUnit(forced.defId, forced.rarity, 1);
      this.addToBench(u);
      return { defId: forced.defId, rarity: forced.rarity, golden: false, unit: u };
    }
    if (this.totalSpins > 3 && this.rng.chance(0.06)) {
      const options = [0, 1, 2].map(() => ({ defId: this.rollClass(), rarity: Math.max(1, this.rollRarity()) }));
      const best = options.reduce((a, b) => (b.rarity > a.rarity ? b : a));
      return { defId: best.defId, rarity: best.rarity, golden: true, options };
    }
    const rarity = this.rollRarity();
    const defId = this.rollClass();
    const u = this.makeUnit(defId, rarity, 1);
    this.addToBench(u);
    return { defId, rarity, golden: false, unit: u };
  }

  pickGolden(o: { defId: string; rarity: number }): Unit | null {
    const u = this.makeUnit(o.defId, o.rarity, 1);
    return this.addToBench(u) ? u : null;
  }

  addToBench(u: Unit): boolean {
    const i = this.benchFree();
    if (i < 0) return false;
    u.onField = false;
    this.bench[i] = u;
    return true;
  }

  // ================================================================= placement
  clampToCamp(x: number, y: number): { x: number; y: number } {
    let d = Math.hypot(x, y);
    if (d > CAMP_R) { x *= CAMP_R / d; y *= CAMP_R / d; d = CAMP_R; }
    if (d < MIN_FIRE_GAP) {
      if (d < 0.01) { x = 0; y = MIN_FIRE_GAP; } else { x *= MIN_FIRE_GAP / d; y *= MIN_FIRE_GAP / d; }
    }
    return { x, y };
  }

  inCamp(x: number, y: number): boolean { return Math.hypot(x, y) <= CAMP_R + 40; }

  /** bench -> field */
  placeFromBench(slot: number, x: number, y: number): 'ok' | 'cap' {
    const u = this.bench[slot];
    if (!u) return 'ok';
    if (this.fieldCount >= this.fieldCap) return 'cap';
    this.bench[slot] = null;
    const p = this.clampToCamp(x, y);
    u.x = u.postX = p.x; u.y = u.postY = p.y;
    u.onField = true; u.target = -1;
    if (!this.world.units.includes(u)) this.world.units.push(u);
    this.holdSpawns = false;
    this.afterRosterChange();
    return 'ok';
  }

  moveOnField(u: Unit, x: number, y: number): void {
    const p = this.clampToCamp(x, y);
    u.postX = p.x; u.postY = p.y;
    if (u.ko || this.phase !== 'night') { u.x = p.x; u.y = p.y; }
    else { u.x = p.x; u.y = p.y; }
    u.target = -1;
  }

  fieldToBench(u: Unit, slot: number): boolean {
    if (this.bench[slot]) return false;
    this.world.units = this.world.units.filter((x) => x !== u);
    u.onField = false; u.target = -1;
    if (u.ko) { u.ko = false; u.hp = u.maxHp * 0.3; }
    this.bench[slot] = u;
    this.afterRosterChange();
    return true;
  }

  benchSwap(a: number, b: number): void { const t = this.bench[a]; this.bench[a] = this.bench[b]; this.bench[b] = t; }

  sellValue(u: Unit): number { return Math.round(SELL_VALUE[u.rarity] * (u.stars === 1 ? 1 : u.stars === 2 ? 2.2 : 5) * (u.def.kind === 'base' ? 1 : u.def.kind === 'hybrid' ? 2 : 4)); }

  sell(u: Unit): number {
    const v = this.sellValue(u);
    this.removeUnit(u);
    this.gold += v;
    this.afterRosterChange();
    return v;
  }

  private removeUnit(u: Unit): void {
    const bi = this.bench.indexOf(u);
    if (bi >= 0) this.bench[bi] = null;
    this.world.units = this.world.units.filter((x) => x !== u);
    u.onField = false;
  }

  afterRosterChange(): void {
    this.recalcAll();
    this.applyMods();
  }

  // ================================================================= merge
  mergePreview(a: Unit, b: Unit): MergePreview {
    const none: MergePreview = { kind: 'none', defId: '', rarity: 0, stars: 0, known: false };
    if (a === b || a.def.kind === 'summon' || b.def.kind === 'summon') return none;
    const rarity = Math.max(a.rarity, b.rarity);
    if (a.def.id === b.def.id && a.stars === b.stars && a.stars < 3) {
      return { kind: 'star', defId: a.def.id, rarity, stars: a.stars + 1, known: true };
    }
    if (a.def.kind === 'base' && b.def.kind === 'base' && a.def.id !== b.def.id) {
      const h = hybridFor(a.def.classes[0], b.def.classes[0]);
      if (h) return { kind: 'hybrid', defId: h, rarity, stars: Math.min(a.stars, b.stars), known: this.discovered.has(h) };
    }
    if (a.def.kind === 'hybrid' && b.def.kind === 'hybrid') {
      const l = legendFor(a.def.id, b.def.id);
      if (l) return { kind: 'legend', defId: l, rarity, stars: Math.min(a.stars, b.stars), known: this.discovered.has(l) };
    }
    return none;
  }

  /** drag a onto b. Result replaces b (keeps its place). */
  merge(a: Unit, b: Unit): Unit | null {
    const pv = this.mergePreview(a, b);
    if (pv.kind === 'none') return null;
    const nu = this.makeUnit(pv.defId, pv.rarity, pv.stars);
    nu.bonus = Math.max(a.bonus, b.bonus) + 0.15 * (this.boons.fusion || 0);
    const benchIdx = this.bench.indexOf(b);
    const wasField = b.onField;
    nu.x = b.x; nu.y = b.y; nu.postX = b.postX; nu.postY = b.postY;
    this.removeUnit(a);
    this.removeUnit(b);
    if (wasField) { nu.onField = true; this.world.units.push(nu); }
    else if (benchIdx >= 0) this.bench[benchIdx] = nu;
    else this.addToBench(nu);
    let isNew = false;
    if (pv.kind !== 'star' && !this.discovered.has(pv.defId)) {
      this.discovered.add(pv.defId);
      this.newDiscoveries.push(pv.defId);
      isNew = true;
    }
    this.afterRosterChange();
    nu.hp = nu.maxHp;
    this.ui.push({ t: 'merge', kind: pv.kind as 'star' | 'hybrid' | 'legend', unit: nu, isNew });
    return nu;
  }

  // ================================================================= boons / dawn
  rollBoons(): string[] {
    const avail = BOONS.filter((b) => (this.boons[b.id] || 0) < b.max);
    const out: string[] = [];
    const pool = avail.slice();
    while (out.length < this.meta.boonChoices && pool.length) {
      const b = this.rng.weighted(pool, (x) => (x.id === 'freespins' ? 6 : 10));
      out.push(b.id);
      pool.splice(pool.indexOf(b), 1);
    }
    return out;
  }

  chooseBoon(id: string): void {
    if (this.phase !== 'dawn') return;
    const def = BOON_BY_ID[id];
    if (def) {
      this.boons[id] = (this.boons[id] || 0) + 1;
      if (id === 'freespins') this.freeSpins += 3;
      if (id === 'hearth') { this.world.fire.maxHp *= 1.3; this.world.fire.hp = this.world.fire.maxHp; }
    }
    // new day
    this.night++;
    this.spinsCycle = 0;
    const bonus = 15 + 5 * this.night;
    this.gold += bonus;
    this.ui.push({ t: 'gold', amount: bonus });
    const f = this.world.fire;
    f.hp = Math.min(f.maxHp, f.hp + f.maxHp * 0.15);
    for (const u of this.world.units) { u.ko = false; u.revived = false; u.stun = 0; u.x = u.postX; u.y = u.postY; u.hp = u.maxHp; u.frenzy = 0; }
    this.world.units = this.world.units.filter((u) => u.lifeT === 0);
    this.afterRosterChange();
    for (const u of this.world.units) u.hp = u.maxHp;
    this.startPhase('day');
  }

  // ================================================================= end
  revive(): void {
    if (!this.over || this.revived) return;
    this.revived = true;
    this.over = false;
    const f = this.world.fire;
    f.hp = f.maxHp * 0.6;
    for (const e of this.world.enemies) if (!e.def.boss && Math.hypot(e.x, e.y) < 260) { e.dead = true; this.world.emit({ t: 'explode', x: e.x, y: e.y, r: 30, kind: 'holy' }); }
    for (const e of this.world.enemies) if (e.def.boss) { e.hp = Math.max(1, e.hp * 0.7); const a = Math.atan2(e.y, e.x); e.x = Math.cos(a) * 320; e.y = Math.sin(a) * 320; }
    this.world.emit({ t: 'explode', x: 0, y: 0, r: 260, kind: 'holy' });
    for (const u of this.world.units) if (u.ko) { u.ko = false; u.hp = u.maxHp * 0.6; }
  }

  embersEarned(): number {
    const n = this.nightsSurvived;
    let e = n * 4 + Math.pow(n, 1.5) * 1.2 + this.kills / 12 + this.bosses * 12;
    for (const d of this.newDiscoveries) e += UNITS[d].kind === 'legend' ? 25 : 5;
    return Math.max(1, Math.floor(e));
  }
}
