import type { DmgType, Enemy, EnemyDef, GameEvent, Proj, ProjKind, Unit } from './types';
import type { RNG } from './rng';
import { ENEMIES } from '../data/enemies';

export interface Mods {
  vamp: number; critBonus: number; volley: number; corpse: number; frost: number; firebolt: number;
  fireAura: number; fireRegen: number; rally: boolean; fireBoltDmg: number;
}

export interface Fire { hp: number; maxHp: number; shield: number; r: number; boltT: number; auraT: number }

const PROJ_SPEED: Record<ProjKind, number> = { none: 0, arrow: 560, fire: 400, ice: 400, bolt: 480, orb: 360, poison: 420, holy: 440 };
const FIRE_R = 34;

const d2 = (ax: number, ay: number, bx: number, by: number) => (ax - bx) * (ax - bx) + (ay - by) * (ay - by);
const dist = (ax: number, ay: number, bx: number, by: number) => Math.sqrt(d2(ax, ay, bx, by));

export class World {
  units: Unit[] = [];
  enemies: Enemy[] = [];
  projs: Proj[] = [];
  events: GameEvent[] = [];
  fire: Fire = { hp: 500, maxHp: 500, shield: 0, r: FIRE_R, boltT: 2, auraT: 1 };
  mods: Mods = { vamp: 0, critBonus: 0, volley: 0, corpse: 0, frost: 0, firebolt: 0, fireAura: 0, fireRegen: 0, rally: false, fireBoltDmg: 12 };
  time = 0;
  private nextId = 1;
  /** called when an enemy dies (not by bomber self-explosion); returns gold granted */
  onKill: (e: Enemy) => number = () => 0;
  onUnitKo: (u: Unit) => void = () => {};
  onSummon: (u: Unit) => void = () => {};
  makeSummon: ((x: number, y: number, src: Unit) => Unit) | null = null;

  constructor(public rng: RNG) {}

  id(): number { return this.nextId++; }

  emit(e: GameEvent): void { if (this.events.length < 600) this.events.push(e); }

  fieldUnits(): Unit[] { return this.units.filter((u) => u.onField && !u.ko); }

  // ------------------------------------------------------------------ spawn
  spawnEnemy(def: EnemyDef, x: number, y: number, hpMult: number, atkMult: number, elite: Enemy['elite'] = null): Enemy {
    let hp = def.hp * hpMult; let atk = def.atk * atkMult; let speed = def.speed; let scale = def.scale;
    if (elite) {
      hp *= 2.2; atk *= 1.3;
      if (elite === 'giant') { hp *= 1.5; scale *= 1.35; speed *= 0.85; }
      if (elite === 'fast') speed *= 1.55;
    }
    const e: Enemy = {
      eid: this.id(), def, elite, x, y, hp, maxHp: hp, atk, speed, cd: this.rng.range(0.2, 1),
      targetUid: -1, slowT: 0, slowPct: 0, stunT: 0, poisonT: 0, poisonDps: 0, poisonSrc: -1,
      kbx: 0, kby: 0, flash: 0, dead: false, scale, bossT: 3, attackAnim: 0,
    };
    this.enemies.push(e);
    if (def.boss) this.emit({ t: 'boss', e });
    return e;
  }

  // ------------------------------------------------------------------ main update
  update(dt: number): void {
    this.time += dt;
    this.updateFire(dt);
    for (const u of this.units) if (u.onField) this.updateUnit(u, dt);
    for (const e of this.enemies) if (!e.dead) this.updateEnemy(e, dt);
    this.separate();
    for (const p of this.projs) if (!p.dead) this.updateProj(p, dt);
    // cleanup
    this.enemies = this.enemies.filter((e) => !e.dead);
    this.projs = this.projs.filter((p) => !p.dead);
    const before = this.units.length;
    this.units = this.units.filter((u) => !(u.lifeT < 0));
    if (before !== this.units.length) { /* summons expired */ }
  }

  private updateFire(dt: number): void {
    const f = this.fire;
    if (this.mods.fireRegen > 0) f.hp = Math.min(f.maxHp, f.hp + this.mods.fireRegen * dt);
    if (this.mods.firebolt > 0) {
      f.boltT -= dt;
      if (f.boltT <= 0) {
        const e = this.nearestEnemy(0, 0, 230 + this.mods.firebolt * 15, true);
        if (e) {
          f.boltT = Math.max(0.45, 2.2 - this.mods.firebolt * 0.3);
          this.shoot(null, 0, -20, e, this.mods.fireBoltDmg, 'magic', 'fire', false, 45, 0);
        } else f.boltT = 0.3;
      }
    }
    if (this.mods.fireAura > 0) {
      f.auraT -= dt;
      if (f.auraT <= 0) {
        f.auraT = 1;
        const r = 80 + this.mods.fireAura * 10;
        let any = false;
        for (const e of this.enemies) {
          if (!e.dead && d2(e.x, e.y, 0, 0) < r * r) { this.damageEnemy(e, 6 + this.mods.fireAura * 6 + this.time * 0.015, 'magic', null, false); any = true; }
        }
        if (any) this.emit({ t: 'explode', x: 0, y: 0, r, kind: 'fire' });
      }
    }
  }

  // ------------------------------------------------------------------ units
  private updateUnit(u: Unit, dt: number): void {
    if (u.ko) return;
    if (u.attackAnim > 0) u.attackAnim -= dt;
    if (u.lifeT > 0) { u.lifeT -= dt; if (u.lifeT <= 0) { u.lifeT = -1; return; } }
    if (u.stun > 0) { u.stun -= dt; return; }
    const ab = u.def.ab;
    const frenzyMul = 1 + u.frenzy;
    u.cd -= dt * frenzyMul;
    u.blinkT -= dt;

    if (ab.summonEvery && this.enemies.length) {
      u.summonT -= dt;
      if (u.summonT <= 0 && this.makeSummon) {
        u.summonT = ab.summonEvery;
        const s = this.makeSummon(u.x + this.rng.range(-20, 20), u.y + this.rng.range(-20, 20), u);
        this.units.push(s);
        this.emit({ t: 'summon', u: s });
      }
    }
    if (ab.shieldEvery) {
      u.shieldT -= dt;
      if (u.shieldT <= 0 && this.enemies.length) {
        u.shieldT = ab.shieldEvery;
        const amt = u.atk * 2.5;
        for (const a of this.units) if (a.onField && !a.ko && d2(a.x, a.y, u.x, u.y) < 170 * 170) { a.shield = Math.min(a.maxHp, a.shield + amt); this.emit({ t: 'shield', x: a.x, y: a.y }); }
        this.fire.shield = Math.min(this.fire.maxHp * 0.5, this.fire.shield + amt * 1.5);
        this.emit({ t: 'shield', x: 0, y: 0 });
      }
    }
    if (ab.pulseEvery) {
      u.pulseT -= dt;
      if (u.pulseT <= 0) {
        const r = 95;
        const near = this.enemies.filter((e) => !e.dead && d2(e.x, e.y, u.x, u.y) < r * r);
        if (near.length) {
          u.pulseT = ab.pulseEvery;
          for (const e of near) this.damageEnemy(e, u.atk * 1.6, 'magic', u, false);
          this.emit({ t: 'explode', x: u.x, y: u.y, r, kind: 'holy' });
        } else u.pulseT = 0.3;
      }
    }

    // healers
    if (ab.heal && u.cd <= 0) {
      const tgt = this.mostInjured(u);
      if (tgt) {
        u.cd = 1 / u.aspd;
        u.attackAnim = 0.2;
        const amount = u.atk * ab.heal * u.healMult;
        if (tgt === 'fire') {
          this.fire.hp = Math.min(this.fire.maxHp, this.fire.hp + amount * 1.5);
          this.emit({ t: 'heal', x: 0, y: -10, v: amount * 1.5 });
        } else {
          tgt.hp = Math.min(tgt.maxHp, tgt.hp + amount);
          this.emit({ t: 'heal', x: tgt.x, y: tgt.y, v: amount });
        }
        this.emit({ t: 'shoot', kind: 'holy' });
        return;
      }
    }

    const ranged = u.def.proj !== 'none';
    let target: Enemy | null = null;
    if (ranged) {
      target = this.bestRangedTarget(u);
    } else {
      const cur = u.target >= 0 ? this.enemies.find((e) => e.eid === u.target && !e.dead) : undefined;
      const canHit = (e: Enemy) => !e.def.flying || !!u.def.ab.reach;
      const reachR = u.def.leash + u.range;
      if (cur && canHit(cur) && d2(cur.x, cur.y, u.postX, u.postY) < (reachR + 30) ** 2) target = cur;
      else {
        let best = Infinity;
        for (const e of this.enemies) {
          if (e.dead || !canHit(e)) continue;
          if (d2(e.x, e.y, u.postX, u.postY) > reachR * reachR) continue;
          const dd = d2(e.x, e.y, u.x, u.y);
          if (dd < best) { best = dd; target = e; }
        }
      }
    }
    u.target = target ? target.eid : -1;

    if (!ranged || u.lifeT > 0) {
      if (target) {
        const dd = dist(u.x, u.y, target.x, target.y);
        const er = 8 * target.scale;
        if (ab.blink && dd > u.range + 30 && u.blinkT <= 0) {
          const a = Math.atan2(u.y - target.y, u.x - target.x);
          u.x = target.x + Math.cos(a) * (u.range * 0.8);
          u.y = target.y + Math.sin(a) * (u.range * 0.8);
          u.blinkT = 2.5;
          this.emit({ t: 'blink', x: u.x, y: u.y });
        } else if (dd > u.range + er) {
          this.moveToward(u, target.x, target.y, u.def.move * dt, u.range + er - 2);
        }
      } else {
        u.frenzy = Math.max(0, u.frenzy - dt * 0.5);
        if (u.hp < u.maxHp) u.hp = Math.min(u.maxHp, u.hp + u.maxHp * 0.04 * dt);
        if (d2(u.x, u.y, u.postX, u.postY) > 9) this.moveToward(u, u.postX, u.postY, u.def.move * dt, 0);
      }
    }

    if (target && u.cd <= 0) {
      const dd = dist(u.x, u.y, target.x, target.y);
      if (dd <= u.range + 10 * target.scale + 4) {
        u.cd = 1 / u.aspd;
        u.hits++;
        u.attackAnim = 0.22;
        u.facing = target.x < u.x ? -1 : 1;
        this.unitAttack(u, target);
      }
    }
  }

  private mostInjured(u: Unit): Unit | 'fire' | null {
    let best: Unit | 'fire' | null = null; let ratio = 0.88;
    const r2 = u.range * u.range;
    for (const a of this.units) {
      if (!a.onField || a.ko) continue;
      if (d2(a.x, a.y, u.x, u.y) > r2) continue;
      const rr = a.hp / a.maxHp;
      if (rr < ratio) { ratio = rr; best = a; }
    }
    const fr = this.fire.hp / this.fire.maxHp;
    if (fr < Math.min(ratio, 0.92) && d2(0, 0, u.x, u.y) < (u.range + FIRE_R) ** 2) best = 'fire';
    return best;
  }

  private bestRangedTarget(u: Unit): Enemy | null {
    let best: Enemy | null = null; let bestScore = Infinity;
    const r = u.range + 6;
    for (const e of this.enemies) {
      if (e.dead) continue;
      if (d2(e.x, e.y, u.x, u.y) > (r + 8 * e.scale) ** 2) continue;
      const score = d2(e.x, e.y, 0, 0) - (e.def.boss ? 20000 : 0);
      if (score < bestScore) { bestScore = score; best = e; }
    }
    return best;
  }

  private critRoll(u: Unit): boolean { return this.rng.chance(u.crit + this.mods.critBonus); }

  private unitAttack(u: Unit, target: Enemy): void {
    const crit = this.critRoll(u);
    const critMul = u.def.id === 'h_sniper' || u.def.id === 'l_reaper' ? 3 : 2;
    const dmg = u.atk * (crit ? critMul : 1);
    const ab = u.def.ab;
    if (u.def.proj !== 'none') {
      const splash = u.splash;
      this.shoot(u, u.x, u.y - 10, target, dmg, u.def.dmg, u.def.proj, crit, splash, ab.bounce || 0);
      let extra = ab.multishot || 0;
      if (this.mods.volley > 0 && this.rng.chance(this.mods.volley)) extra++;
      if (extra > 0) {
        const others = this.enemies.filter((e) => !e.dead && e !== target && d2(e.x, e.y, u.x, u.y) < (u.range + 10) ** 2)
          .sort((a, b) => d2(a.x, a.y, 0, 0) - d2(b.x, b.y, 0, 0));
        for (let i = 0; i < extra; i++) {
          const o = others[i] || target;
          this.shoot(u, u.x, u.y - 10, o, dmg * 0.8, u.def.dmg, u.def.proj, crit, splash, ab.bounce || 0);
        }
      }
      this.emit({ t: 'shoot', kind: u.def.proj });
      return;
    }
    // melee
    if (ab.whirl) {
      const r = u.range + 26;
      const near = this.enemies.filter((e) => !e.dead && d2(e.x, e.y, u.x, u.y) < r * r);
      for (const e of near) this.onHit(u, e, e === target ? dmg : dmg * 0.75, crit, e === target);
      this.emit({ t: 'explode', x: u.x, y: u.y, r, kind: 'stun' });
    } else {
      this.onHit(u, target, dmg, crit, true);
    }
    this.emit({ t: 'hit', x: target.x, y: target.y, kind: 'melee' });
  }

  /** applies damage + all on-hit abilities of the source unit */
  onHit(u: Unit | null, e: Enemy, dmg: number, crit: boolean, primary: boolean, type?: DmgType): void {
    if (e.dead) return;
    const ab = u ? u.def.ab : {};
    const t: DmgType = type ?? (u ? u.def.dmg : 'magic');
    if (u && primary && ab.execute && !e.def.boss && e.hp / e.maxHp < ab.execute) {
      this.emit({ t: 'execute', x: e.x, y: e.y });
      this.damageEnemy(e, e.hp + 1, t, u, true);
      return;
    }
    const dealt = this.damageEnemy(e, dmg, t, u, crit);
    if (!u) return;
    const ls = u.lifesteal;
    if (ls > 0 && dealt > 0) u.hp = Math.min(u.maxHp, u.hp + dealt * ls);
    if (ab.frenzy) u.frenzy = Math.min(1.2, u.frenzy + ab.frenzy);
    if (ab.healOnHit && dealt > 0) {
      let best: Unit | null = null; let ratio = 0.95;
      for (const a of this.units) if (a.onField && !a.ko && d2(a.x, a.y, u.x, u.y) < 130 * 130 && a.hp / a.maxHp < ratio) { ratio = a.hp / a.maxHp; best = a; }
      if (best) { const h = dealt * ab.healOnHit * u.healMult; best.hp = Math.min(best.maxHp, best.hp + h); this.emit({ t: 'heal', x: best.x, y: best.y, v: h }); }
    }
    if (ab.fireHeal && dealt > 0) {
      const h = dealt * ab.fireHeal * u.healMult;
      this.fire.hp = Math.min(this.fire.maxHp, this.fire.hp + h);
    }
    if (primary && u.def.proj === 'none') {
      if (ab.cleave) {
        for (const o of this.enemies) if (!o.dead && o !== e && d2(o.x, o.y, e.x, e.y) < 55 * 55) this.damageEnemy(o, dmg * ab.cleave, t, u, false);
      }
      if (u.splash > 0) {
        for (const o of this.enemies) if (!o.dead && o !== e && d2(o.x, o.y, e.x, e.y) < u.splash * u.splash) this.damageEnemy(o, dmg * 0.7, t, u, false);
        this.emit({ t: 'explode', x: e.x, y: e.y, r: u.splash, kind: t === 'magic' ? 'magic' : 'fire' });
      }
    }
    if (ab.stunEvery && primary && u.hits % ab.stunEvery === 0) {
      for (const o of this.enemies) if (!o.dead && d2(o.x, o.y, u.x, u.y) < 80 * 80) o.stunT = Math.max(o.stunT, o.def.boss ? 0.3 : 1.1);
      this.emit({ t: 'explode', x: u.x, y: u.y, r: 80, kind: 'stun' });
    }
    if (ab.knockback && !e.def.boss) {
      const a = Math.atan2(e.y, e.x);
      e.kbx += Math.cos(a) * ab.knockback * 6; e.kby += Math.sin(a) * ab.knockback * 6;
    }
    if (ab.slow) { e.slowT = 1.6; e.slowPct = Math.max(e.slowPct, ab.slow); }
    if (ab.poison) { e.poisonT = 3; e.poisonDps = Math.max(e.poisonDps, u.atk * ab.poison); e.poisonSrc = u.uid; }
  }

  damageEnemy(e: Enemy, amount: number, type: DmgType, src: Unit | null, crit: boolean): number {
    if (e.dead) return 0;
    let m = 1;
    if (e.def.ghost) m *= type === 'phys' ? 0.5 : 1.5;
    if (type === 'phys') {
      if (e.def.armor) m *= 1 - e.def.armor;
      if (e.elite === 'armored') m *= 0.55;
    }
    const v = amount * m;
    e.hp -= v;
    e.flash = 0.08;
    if (v >= 0.5) this.emit({ t: 'dmg', x: e.x, y: e.y - 14 * e.scale, v, crit, magic: type === 'magic' });
    if (src && this.mods.vamp > 0) src.hp = Math.min(src.maxHp, src.hp + v * this.mods.vamp);
    if (e.hp <= 0) this.killEnemy(e);
    return v;
  }

  private killEnemy(e: Enemy): void {
    if (e.dead) return;
    e.dead = true;
    const gold = this.onKill(e);
    this.emit({ t: 'kill', x: e.x, y: e.y, gold, e });
    if (e.def.split) {
      const child = ENEMIES[e.def.split.id];
      for (let i = 0; i < e.def.split.count; i++) {
        const c = this.spawnEnemy(child, e.x + this.rng.range(-16, 16), e.y + this.rng.range(-16, 16), e.maxHp / e.def.hp * (e.elite ? 1 / 2.2 : 1), e.atk / Math.max(1, e.def.atk));
        c.kbx = this.rng.range(-60, 60); c.kby = this.rng.range(-60, 60);
      }
    }
    if (this.mods.corpse > 0 && !e.def.boss) {
      const r = 55;
      const dmg = e.maxHp * 0.18 * this.mods.corpse;
      for (const o of this.enemies) if (!o.dead && d2(o.x, o.y, e.x, e.y) < r * r) this.damageEnemy(o, dmg, 'magic', null, false);
      this.emit({ t: 'explode', x: e.x, y: e.y, r, kind: 'fire' });
    }
  }

  // ------------------------------------------------------------------ enemies
  private updateEnemy(e: Enemy, dt: number): void {
    if (e.flash > 0) e.flash -= dt;
    if (e.attackAnim > 0) e.attackAnim -= dt;
    if (e.poisonT > 0) {
      e.poisonT -= dt;
      e.hp -= e.poisonDps * dt;
      if (e.hp <= 0) { this.killEnemy(e); return; }
    }
    // knockback
    if (e.kbx !== 0 || e.kby !== 0) {
      e.x += e.kbx * dt; e.y += e.kby * dt;
      const k = Math.pow(0.002, dt);
      e.kbx *= k; e.kby *= k;
      if (Math.abs(e.kbx) < 2 && Math.abs(e.kby) < 2) { e.kbx = 0; e.kby = 0; }
    }
    if (e.stunT > 0) { e.stunT -= dt; return; }
    if (e.slowT > 0) { e.slowT -= dt; if (e.slowT <= 0) e.slowPct = 0; }
    e.cd -= dt;
    if (e.def.boss) this.bossAbility(e, dt);

    let speed = e.speed * (1 - e.slowPct) * (1 - 0.12 * this.mods.frost);
    if (e.def.id === 'b_demonlord' && e.hp < e.maxHp * 0.5) speed *= 1.4;
    const ranged = !!e.def.proj;
    const er = 8 * e.scale;

    // bomber: run to the fire and explode
    if (e.def.bomber) {
      const dd = dist(e.x, e.y, 0, 0);
      if (dd < FIRE_R + er + 4) {
        const dmg = e.def.bomber * (e.atk > 0 ? 1 : 1) * (e.maxHp / e.def.hp) ** 0.6;
        this.damageFire(dmg);
        for (const u of this.fieldUnits()) if (d2(u.x, u.y, e.x, e.y) < 70 * 70) this.damageUnit(u, dmg * 0.5, null);
        this.emit({ t: 'explode', x: e.x, y: e.y, r: 70, kind: 'fire' });
        e.dead = true;
        return;
      }
      this.moveEnemy(e, 0, 0, speed * dt, 0);
      return;
    }

    // choose target
    let tu: Unit | null = null;
    if (!e.def.flying || e.def.boss) {
      const aggro = ranged ? e.def.range + 45 : 75 + er;
      let best = Infinity;
      for (const u of this.units) {
        if (!u.onField || u.ko) continue;
        const dd = d2(u.x, u.y, e.x, e.y);
        const taunt = u.def.ab.taunt || 0;
        const limit = Math.max(aggro, taunt);
        if (dd > limit * limit) continue;
        const score = dd - (taunt ? 1e6 : 0);
        if (score < best) { best = score; tu = u; }
      }
    }
    e.targetUid = tu ? tu.uid : -1;
    const tx = tu ? tu.x : 0; const ty = tu ? tu.y : 0;
    const tr = tu ? 10 : FIRE_R;
    const reach = (ranged ? e.def.range : e.def.range + tr + er - 6);
    const dd = dist(e.x, e.y, tx, ty);
    if (dd > reach) {
      this.moveEnemy(e, tx, ty, speed * dt, reach - 2);
    } else if (e.cd <= 0) {
      e.cd = 1 / e.def.aspd;
      e.attackAnim = 0.25;
      if (ranged) {
        const p = this.makeProj(e.x, e.y - 8, e.def.proj!, true);
        p.dmg = e.atk; p.type = 'magic';
        if (tu) p.targetUid = tu.uid; else p.toFire = true;
        p.tx = tx; p.ty = ty;
        p.splash = e.def.boss ? 60 : 0;
        this.projs.push(p);
      } else if (tu) {
        this.damageUnit(tu, e.atk, e);
        if (e.def.lifesteal || e.elite === 'vampire') e.hp = Math.min(e.maxHp, e.hp + e.atk * (e.def.lifesteal || 0.5));
        if (e.def.slowOnHit) tu.cd += 0.25;
      } else {
        this.damageFire(e.atk);
      }
    }
  }

  private bossAbility(e: Enemy, dt: number): void {
    e.bossT -= dt;
    if (e.bossT > 0) return;
    switch (e.def.id) {
      case 'b_ogre': {
        e.bossT = 5;
        for (const u of this.fieldUnits()) if (d2(u.x, u.y, e.x, e.y) < 110 * 110) { this.damageUnit(u, e.atk * 1.2, null); u.stun = 0.8; }
        this.emit({ t: 'explode', x: e.x, y: e.y, r: 110, kind: 'stun' });
        break;
      }
      case 'b_lich': {
        e.bossT = 6;
        const sk = ENEMIES.skeleton;
        for (let i = 0; i < 3; i++) {
          const a = this.rng.range(0, Math.PI * 2);
          this.spawnEnemy(sk, e.x + Math.cos(a) * 40, e.y + Math.sin(a) * 40, (e.maxHp / e.def.hp) * 0.8, e.atk / e.def.atk);
        }
        this.emit({ t: 'explode', x: e.x, y: e.y, r: 60, kind: 'magic' });
        break;
      }
      case 'b_demonlord': {
        e.bossT = 7;
        const imp = ENEMIES.imp;
        for (let i = 0; i < 2; i++) this.spawnEnemy(imp, e.x + this.rng.range(-30, 30), e.y + this.rng.range(-30, 30), (e.maxHp / e.def.hp) * 0.7, e.atk / e.def.atk);
        this.emit({ t: 'explode', x: e.x, y: e.y, r: 70, kind: 'fire' });
        break;
      }
      case 'b_beholder': {
        e.bossT = 4;
        const us = this.fieldUnits();
        for (let i = 0; i < 3 && us.length; i++) {
          const u = this.rng.pick(us);
          const p = this.makeProj(e.x, e.y, 'bolt', true);
          p.dmg = e.atk * 0.8; p.type = 'magic'; p.targetUid = u.uid; p.tx = u.x; p.ty = u.y;
          this.projs.push(p);
        }
        break;
      }
      case 'b_dragon': {
        e.bossT = 6;
        const p = this.makeProj(e.x, e.y, 'fire', true);
        p.dmg = e.atk * 2; p.type = 'magic'; p.toFire = true; p.tx = 0; p.ty = 0; p.splash = 90;
        this.projs.push(p);
        break;
      }
      default: e.bossT = 99;
    }
  }

  private moveEnemy(e: Enemy, tx: number, ty: number, step: number, stopAt: number): void {
    const dx = tx - e.x; const dy = ty - e.y;
    const dd = Math.sqrt(dx * dx + dy * dy);
    if (dd <= stopAt || dd < 0.001) return;
    const s = Math.min(step, dd - stopAt);
    e.x += (dx / dd) * s; e.y += (dy / dd) * s;
  }

  private moveToward(u: Unit, tx: number, ty: number, step: number, stopAt: number): void {
    const dx = tx - u.x; const dy = ty - u.y;
    const dd = Math.sqrt(dx * dx + dy * dy);
    if (dd <= stopAt || dd < 0.001) return;
    const s = Math.min(step, dd - stopAt);
    u.x += (dx / dd) * s; u.y += (dy / dd) * s;
    if (Math.abs(dx) > 2) u.facing = dx < 0 ? -1 : 1;
  }

  private separate(): void {
    const es = this.enemies;
    const n = es.length;
    for (let i = 0; i < n; i++) {
      const a = es[i];
      if (a.dead || a.def.flying) continue;
      for (let j = i + 1; j < n; j++) {
        const b = es[j];
        if (b.dead || b.def.flying) continue;
        const r = 7 * (a.scale + b.scale);
        const dx = b.x - a.x; const dy = b.y - a.y;
        const q = dx * dx + dy * dy;
        if (q < r * r && q > 0.01) {
          const dd = Math.sqrt(q); const push = (r - dd) * 0.5;
          const nx = dx / dd; const ny = dy / dd;
          const wa = a.def.boss ? 0.1 : 1; const wb = b.def.boss ? 0.1 : 1;
          a.x -= nx * push * wa; a.y -= ny * push * wa;
          b.x += nx * push * wb; b.y += ny * push * wb;
        }
      }
    }
  }

  damageUnit(u: Unit, amount: number, attacker: Enemy | null): void {
    if (u.ko) return;
    let dr = u.dr;
    for (const a of this.units) {
      if (a.onField && !a.ko && a.def.ab.aura && d2(a.x, a.y, u.x, u.y) < 125 * 125) dr += a.def.ab.aura;
    }
    dr = Math.min(0.75, dr);
    let v = amount * (1 - dr);
    if (u.shield > 0) { const s = Math.min(u.shield, v); u.shield -= s; v -= s; }
    u.hp -= v;
    if (v >= 1) this.emit({ t: 'dmg', x: u.x, y: u.y - 16, v, crit: false, magic: false, toUnit: true });
    if (attacker && u.def.ab.thorns && !attacker.dead) {
      this.damageEnemy(attacker, amount * u.def.ab.thorns, 'phys', u, false);
    }
    if (u.hp <= 0) {
      if (u.lifeT > 0) { u.lifeT = -1; return; }
      if (this.mods.rally && !u.revived) { u.revived = true; u.hp = u.maxHp * 0.5; this.emit({ t: 'heal', x: u.x, y: u.y, v: u.hp }); return; }
      u.hp = 0; u.ko = true; u.target = -1;
      this.emit({ t: 'ko', u });
      this.onUnitKo(u);
    }
  }

  damageFire(amount: number): void {
    let v = amount;
    if (this.fire.shield > 0) { const s = Math.min(this.fire.shield, v); this.fire.shield -= s; v -= s; }
    this.fire.hp -= v;
    if (v > 0) this.emit({ t: 'fireHit', v });
  }

  // ------------------------------------------------------------------ projectiles
  makeProj(x: number, y: number, kind: ProjKind, enemy: boolean): Proj {
    return { id: this.id(), x, y, speed: PROJ_SPEED[kind] * (enemy ? 0.7 : 1), kind, dead: false, enemy, targetEid: -1, targetUid: -1, toFire: false, tx: 0, ty: 0, dmg: 0, type: 'phys', crit: false, splash: 0, bounce: 0, hit: [], src: null, angle: 0 };
  }

  shoot(src: Unit | null, x: number, y: number, target: Enemy, dmg: number, type: DmgType, kind: ProjKind, crit: boolean, splash: number, bounce: number): void {
    const p = this.makeProj(x, y, kind, false);
    p.targetEid = target.eid; p.tx = target.x; p.ty = target.y; p.dmg = dmg; p.type = type; p.crit = crit; p.splash = splash; p.bounce = bounce; p.src = src;
    this.projs.push(p);
  }

  private updateProj(p: Proj, dt: number): void {
    if (!p.enemy && p.targetEid >= 0) {
      const t = this.enemies.find((e) => e.eid === p.targetEid && !e.dead);
      if (t) { p.tx = t.x; p.ty = t.y - 6; }
    } else if (p.enemy && p.targetUid >= 0) {
      const u = this.units.find((x) => x.uid === p.targetUid && !x.ko);
      if (u) { p.tx = u.x; p.ty = u.y - 6; }
    }
    const dx = p.tx - p.x; const dy = p.ty - p.y;
    const dd = Math.sqrt(dx * dx + dy * dy);
    p.angle = Math.atan2(dy, dx);
    const step = p.speed * dt;
    if (dd <= step + 6) {
      p.x = p.tx; p.y = p.ty;
      this.projArrive(p);
      return;
    }
    p.x += (dx / dd) * step; p.y += (dy / dd) * step;
  }

  private projArrive(p: Proj): void {
    p.dead = true;
    if (p.enemy) {
      if (p.splash > 0) {
        for (const u of this.fieldUnits()) if (d2(u.x, u.y, p.x, p.y) < p.splash * p.splash) this.damageUnit(u, p.dmg, null);
        if (p.toFire || d2(p.x, p.y, 0, 0) < (p.splash + FIRE_R) ** 2) this.damageFire(p.dmg);
        this.emit({ t: 'explode', x: p.x, y: p.y, r: p.splash, kind: 'fire' });
        return;
      }
      if (p.toFire) this.damageFire(p.dmg * 0.6);
      else {
        const u = this.units.find((x) => x.uid === p.targetUid && !x.ko);
        if (u) this.damageUnit(u, p.dmg, null);
      }
      this.emit({ t: 'hit', x: p.x, y: p.y, kind: p.kind });
      return;
    }
    const target = this.enemies.find((e) => e.eid === p.targetEid && !e.dead);
    this.emit({ t: 'hit', x: p.x, y: p.y, kind: p.kind });
    if (p.splash > 0) {
      const r2 = p.splash * p.splash;
      for (const e of this.enemies) {
        if (e.dead) continue;
        if (d2(e.x, e.y, p.x, p.y) < r2) this.onHit(p.src, e, e === target ? p.dmg : p.dmg * 0.75, p.crit, e === target, p.type);
      }
      this.emit({ t: 'explode', x: p.x, y: p.y, r: p.splash, kind: p.kind === 'ice' ? 'ice' : p.kind === 'poison' ? 'poison' : p.type === 'magic' ? 'fire' : 'magic' });
    } else if (target) {
      this.onHit(p.src, target, p.dmg, p.crit, true, p.type);
    }
    if (p.src && p.src.def.ab.cone) {
      // dragon breath: everything on the line between shooter and target
      const sx = p.src.x; const sy = p.src.y;
      for (const e of this.enemies) {
        if (e.dead || e === target) continue;
        if (segDist(e.x, e.y, sx, sy, p.x, p.y) < 26) this.damageEnemy(e, p.dmg * 0.6, 'magic', p.src, false);
      }
    }
    if (p.bounce > 0) {
      p.hit.push(p.targetEid);
      let next: Enemy | null = null; let best = 160 * 160;
      for (const e of this.enemies) {
        if (e.dead || p.hit.includes(e.eid)) continue;
        const q = d2(e.x, e.y, p.x, p.y);
        if (q < best) { best = q; next = e; }
      }
      if (next) {
        const np = this.makeProj(p.x, p.y, p.kind, false);
        Object.assign(np, { targetEid: next.eid, tx: next.x, ty: next.y, dmg: p.dmg * 0.85, type: p.type, crit: p.crit, splash: p.splash, bounce: p.bounce - 1, hit: p.hit.slice(), src: p.src });
        this.projs.push(np);
      }
    }
  }

  nearestEnemy(x: number, y: number, r: number, includeFlying: boolean): Enemy | null {
    let best: Enemy | null = null; let bd = r * r;
    for (const e of this.enemies) {
      if (e.dead || (!includeFlying && e.def.flying)) continue;
      const q = d2(e.x, e.y, x, y);
      if (q < bd) { bd = q; best = e; }
    }
    return best;
  }
}

function segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const vx = bx - ax; const vy = by - ay;
  const wx = px - ax; const wy = py - ay;
  const c1 = vx * wx + vy * wy;
  const c2 = vx * vx + vy * vy;
  const t = c2 > 0 ? Math.max(0, Math.min(1, c1 / c2)) : 0;
  return Math.hypot(px - (ax + t * vx), py - (ay + t * vy));
}

