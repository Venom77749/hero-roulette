import Phaser from 'phaser';
import type { GameScene } from '../scenes/GameScene';
import type { Enemy, GameEvent, Proj, Unit } from '../core/types';
import { CAMP_R, type Run } from '../core/run';
import { unitSprite } from '../data/units';
import { RARITY_COLORS } from '../data/rarity';
import { RNG } from '../core/rng';
import { FONT } from '../ui/widgets';

const SPR = 3.4; // pixel art scale in world units

interface UnitView { u: Unit; shadow: Phaser.GameObjects.Image; ring: Phaser.GameObjects.Image; body: Phaser.GameObjects.Sprite; stars: Phaser.GameObjects.Text; frame: string; glowFx: Phaser.FX.Glow | null; seen: boolean }
interface EnemyView { e: Enemy; shadow: Phaser.GameObjects.Image; body: Phaser.GameObjects.Sprite; aura: Phaser.GameObjects.Image | null; seen: boolean; lastX: number; phase: number }
interface ProjView { p: Proj; img: Phaser.GameObjects.Image; glow: Phaser.GameObjects.Image | null; seen: boolean }
interface FloatText { t: Phaser.GameObjects.Text; vy: number; life: number; max: number; active: boolean }
interface Light { x: number; y: number; r: number; a: number }

const PROJ_FRAME: Record<string, string> = { arrow: 'proj_arrow', fire: 'proj_fire', ice: 'proj_ice', bolt: 'proj_bolt', orb: 'proj_orb', poison: 'proj_poison', holy: 'proj_holy' };
const PROJ_GLOW: Record<string, number> = { fire: 0xff8a1a, ice: 0x7fe7ff, bolt: 0xb57bff, orb: 0xff4fb0, poison: 0x7dff6a, holy: 0xfff07a };

export class WorldView {
  units = new Map<number, UnitView>();
  enemies = new Map<number, EnemyView>();
  projs = new Map<number, ProjView>();
  private floats: FloatText[] = [];
  private fxPool: Phaser.GameObjects.Sprite[] = [];
  private hpG: Phaser.GameObjects.Graphics;
  private overlayG: Phaser.GameObjects.Graphics; // drag helpers
  fire!: Phaser.GameObjects.Sprite;
  private fireGlow!: Phaser.GameObjects.Image;
  private fireGlow2!: Phaser.GameObjects.Image;
  private embers!: Phaser.GameObjects.Particles.ParticleEmitter;
  private bits!: Phaser.GameObjects.Particles.ParticleEmitter;
  private grass!: Phaser.GameObjects.TileSprite;
  private decor: Phaser.GameObjects.Image[] = [];
  private tempLights: (Light & { life: number; max: number })[] = [];
  hiddenUid = -1;
  nightness = 0;
  private time = 0;
  private fireHurtT = 0;
  // lighting
  private rt: Phaser.GameObjects.RenderTexture | null = null;
  private brushes: Phaser.GameObjects.Image[] = [];
  private rtScale = 2;
  platinoSpr: Phaser.GameObjects.Sprite | null = null;

  constructor(private sc: GameScene) {
    this.buildBackground();
    this.hpG = sc.W(sc.add.graphics().setDepth(30000));
    this.overlayG = sc.W(sc.add.graphics().setDepth(9000));
  }

  // ===================================================================== background
  private buildBackground(): void {
    const sc = this.sc;
    this.grass = sc.W(sc.add.tileSprite(0, 0, 4200, 4200, 'grass').setTileScale(3).setDepth(-100).setTint(0xb7ff8a));
    const rng = new RNG(12345);
    // camp dirt (soft edged) baked into one texture
    const R0 = CAMP_R + 28 + 12 * 5 + 4;
    if (!sc.textures.exists('campfloor')) {
      const g = sc.make.graphics({}, false);
      for (let i = 12; i >= 0; i--) {
        const r = CAMP_R + 28 + i * 5;
        g.fillStyle(0x6b4a2a, 0.06 + (12 - i) * 0.006);
        g.fillCircle(R0, R0, r);
      }
      g.fillStyle(0xa8794a, 0.55).fillCircle(R0, R0, CAMP_R + 12);
      g.fillStyle(0xc39058, 0.35).fillCircle(R0, R0, CAMP_R - 30);
      for (let i = 0; i < 90; i++) {
        const a = rng.range(0, Math.PI * 2); const r = rng.range(60, CAMP_R + 5);
        g.fillStyle(rng.chance(0.5) ? 0x8c6239 : 0xd9b07a, 0.7).fillRect(R0 + Math.cos(a) * r, R0 + Math.sin(a) * r, rng.int(3, 6), rng.int(2, 4));
      }
      g.generateTexture('campfloor', R0 * 2, R0 * 2);
      g.destroy();
    }
    sc.W(sc.add.image(0, 0, 'campfloor').setDepth(-90));
    // flowers & tufts outside camp
    const deco = ['flower_0', 'flower_2', 'flower_3', 'flower_4', 'flower_5', 'flower_6', 'flower_7', 'tuft_0', 'tuft_2', 'tuft_3', 'flower_1'];
    for (let i = 0; i < 180; i++) {
      const a = rng.range(0, Math.PI * 2); const r = rng.range(CAMP_R + 40, 950);
      const img = sc.W(sc.add.image(Math.cos(a) * r, Math.sin(a) * r, 'atlas', rng.pick(deco)).setScale(SPR).setDepth(-80));
      this.decor.push(img);
    }
    // stones ring around fire
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      sc.W(sc.add.image(Math.cos(a) * 30, Math.sin(a) * 22 + 6, 'atlas', `rock_${i % 4}`).setScale(1.6).setDepth(10000 + Math.sin(a) * 22));
    }
    // logs
    if (!sc.textures.exists('logs')) {
      const lg = sc.make.graphics({}, false);
      lg.fillStyle(0x4a2a12, 1).fillRoundedRect(0, 6, 48, 10, 4);
      lg.fillStyle(0x6d3f1c, 1).fillRoundedRect(2, 4, 44, 9, 4);
      lg.fillStyle(0x3d2210, 1).fillRoundedRect(16, 0, 16, 18, 4);
      lg.generateTexture('logs', 48, 18); lg.destroy();
    }
    sc.W(sc.add.image(0, 5, 'logs').setDepth(10003));
    // trees: forest ring
    const trees = ['tree_round', 'tree_round', 'tree_round', 'tree_pine', 'tree_pine', 'tree_autumn'];
    for (let i = 0; i < 300; i++) {
      const a = rng.range(0, Math.PI * 2);
      const r = CAMP_R + 150 + Math.pow(rng.next(), 0.8) * 850;
      const x = Math.cos(a) * r; const y = Math.sin(a) * r;
      const s = rng.range(3.2, 4.6);
      sc.W(sc.add.image(x, y, 'atlas', rng.pick(trees)).setScale(s).setOrigin(0.5, 0.9).setDepth(10000 + y).setTint(rng.chance(0.3) ? 0xd8ffc0 : 0xffffff));
    }
    // fire
    this.fireGlow2 = sc.W(sc.add.image(0, -8, 'light').setScale(3.2).setTint(0xff7a1a).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.25).setDepth(-50));
    this.fire = sc.W(sc.add.sprite(0, -4, 'atlas', 'fire_0').setScale(5).setOrigin(0.5, 0.8).setDepth(10006));
    this.fire.play('fire_loop');
    this.fireGlow = sc.W(sc.add.image(0, -16, 'soft').setScale(4).setTint(0xffb040).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.6).setDepth(10007));
    this.embers = sc.W(sc.add.particles(0, -20, 'soft', {
      x: { min: -10, max: 10 }, speedY: { min: -90, max: -40 }, speedX: { min: -18, max: 18 }, lifespan: { min: 700, max: 1500 },
      scale: { start: 0.22, end: 0 }, alpha: { start: 1, end: 0 }, tint: [0xffd04a, 0xff8a1a, 0xff5a1a], blendMode: 'ADD', frequency: 70,
    }).setDepth(10008));
    this.bits = sc.W(sc.add.particles(0, 0, 'px', {
      speed: { min: 60, max: 220 }, angle: { min: 0, max: 360 }, lifespan: { min: 300, max: 650 }, scale: { start: 1.4, end: 0 },
      gravityY: 380, emitting: false,
    }).setDepth(20000));
  }

  // ===================================================================== lighting (screen space, UI camera)
  setupLighting(): void {
    const sc = this.sc;
    const { W, H } = sc.L;
    if (this.rt) { this.rt.destroy(); this.rt = null; }
    const rw = Math.ceil(W / this.rtScale); const rh = Math.ceil(H / this.rtScale);
    this.rt = sc.U(sc.add.renderTexture(0, 0, rw, rh).setOrigin(0).setScale(this.rtScale).setDepth(500000));
    if (!this.brushes.length) for (let i = 0; i < 110; i++) this.brushes.push(sc.make.image({ key: 'light', add: false }));
  }

  private updateLighting(run: Run | null): void {
    if (!this.rt) return;
    const n = this.nightness;
    if (n < 0.02) { this.rt.setVisible(false); return; }
    this.rt.setVisible(true);
    const cam = this.sc.cameras.main;
    const z = cam.zoom / this.rtScale;
    const toS = (x: number, y: number) => ({ x: (x - cam.worldView.x) * z, y: (y - cam.worldView.y) * z });
    // colour: dusk purple-orange -> deep night blue
    const dusk = Phaser.Display.Color.ValueToColor(0x3a1238);
    const night = Phaser.Display.Color.ValueToColor(0x05081f);
    const k = Phaser.Math.Clamp((n - 0.3) / 0.7, 0, 1);
    const c = Phaser.Display.Color.Interpolate.ColorWithColor(dusk, night, 100, k * 100);
    const color = Phaser.Display.Color.GetColor(c.r, c.g, c.b);
    this.rt.clear();
    this.rt.fill(color, Math.min(0.86, n * 0.9));
    const lights: Light[] = [];
    const flick = 1 + Math.sin(this.time * 9) * 0.04 + Math.sin(this.time * 23) * 0.03;
    const fr = run ? 0.65 + 0.35 * (run.world.fire.hp / run.world.fire.maxHp) : 1;
    lights.push({ x: 0, y: -10, r: 330 * flick * fr, a: 1 });
    lights.push({ x: 0, y: -10, r: 150 * flick, a: 1 });
    if (run) {
      for (const u of run.world.units) if (u.onField && !u.ko) lights.push({ x: u.x, y: u.y - 10, r: 70, a: 0.6 });
      for (const p of run.world.projs) if (p.kind !== 'arrow') lights.push({ x: p.x, y: p.y, r: 60, a: 0.8 });
      for (const e of run.world.enemies) lights.push(e.def.boss ? { x: e.x, y: e.y, r: 110, a: 0.6 } : { x: e.x, y: e.y - 8, r: 42, a: 0.4 });
    }
    for (const t of this.tempLights) lights.push({ x: t.x, y: t.y, r: t.r * (0.5 + 0.5 * t.life / t.max), a: t.life / t.max });
    const n2 = Math.min(lights.length, this.brushes.length);
    const list: Phaser.GameObjects.Image[] = [];
    for (let i = 0; i < n2; i++) {
      const L = lights[i]; const b = this.brushes[i];
      const p = toS(L.x, L.y);
      b.setPosition(p.x, p.y).setScale((L.r * 2 * z) / 256).setAlpha(L.a);
      list.push(b);
    }
    this.rt.erase(list);
  }

  addLight(x: number, y: number, r: number, life = 0.35): void { if (this.tempLights.length < 30) this.tempLights.push({ x, y, r, a: 1, life, max: life }); }

  // ===================================================================== per-frame sync
  update(run: Run | null, dt: number, phaseTarget: number): void {
    this.time += dt;
    this.nightness += (phaseTarget - this.nightness) * Math.min(1, dt * 1.2);
    // grass tint day->night
    const day = Phaser.Display.Color.ValueToColor(0xc8ff8c);
    const nightC = Phaser.Display.Color.ValueToColor(0x7fa0c8);
    const c = Phaser.Display.Color.Interpolate.ColorWithColor(day, nightC, 100, this.nightness * 100);
    this.grass.setTint(Phaser.Display.Color.GetColor(c.r, c.g, c.b));
    // fire
    const fr = run ? Math.max(0, run.world.fire.hp / run.world.fire.maxHp) : 1;
    const flick = 1 + Math.sin(this.time * 11) * 0.05;
    const hurt = this.fireHurtT > 0 ? 1 : 0;
    if (this.fireHurtT > 0) this.fireHurtT -= dt;
    this.fire.setScale((3.6 + 1.8 * fr) * flick, (3.6 + 2.2 * fr) * flick);
    this.fire.setTint(hurt ? 0xff6060 : 0xffffff);
    this.fireGlow.setScale((2.4 + 1.6 * fr) * flick).setAlpha(0.18 + 0.5 * this.nightness);
    this.fireGlow2.setScale((2.6 + 1.2 * fr) * flick).setAlpha(0.12 + 0.4 * this.nightness);
    this.embers.frequency = fr > 0.05 ? 90 - 50 * fr : -1;

    this.hpG.clear();
    this.overlayG.clear();
    if (run) {
      this.syncUnits(run);
      this.syncEnemies(run, dt);
      this.syncProjs(run);
      this.handleEvents(run.world.events, run);
      run.world.events.length = 0;
    }
    // floats
    for (const f of this.floats) {
      if (!f.active) continue;
      f.life -= dt;
      f.t.y += f.vy * dt; f.vy *= Math.pow(0.05, dt);
      const k = f.life / f.max;
      f.t.setAlpha(k < 0.35 ? k / 0.35 : 1);
      if (f.life <= 0) { f.active = false; f.t.setVisible(false); }
    }
    for (let i = this.tempLights.length - 1; i >= 0; i--) { this.tempLights[i].life -= dt; if (this.tempLights[i].life <= 0) this.tempLights.splice(i, 1); }
    if (this.platinoSpr) this.platinoSpr.y += Math.sin(this.time * 3) * 0.2;
    this.updateLighting(run);
  }

  private unitScale(u: Unit): number { return SPR * (u.def.kind === 'legend' ? 1.3 : u.def.kind === 'hybrid' ? 1.1 : 1) * (1 + (u.stars - 1) * 0.08); }

  private syncUnits(run: Run): void {
    for (const v of this.units.values()) v.seen = false;
    for (const u of run.world.units) {
      if (!u.onField) continue;
      let v = this.units.get(u.uid);
      if (!v || v.u !== u) { if (v) this.destroyUnit(v); v = this.createUnit(u); this.units.set(u.uid, v); }
      v.seen = true;
      const frameBase = unitSprite(u.def.id, u.rarity);
      const fi = Math.floor(this.time * 2.6 + u.uid * 0.37) % 2;
      const frame = `${frameBase}_${fi}`;
      if (v.frame !== frame) { v.body.setFrame(frame); v.frame = frame; }
      let ox = 0; let oy = 0;
      if (u.attackAnim > 0) {
        const t = u.attackAnim / 0.22;
        const target = u.target >= 0 ? run.world.enemies.find((e) => e.eid === u.target) : undefined;
        if (target && u.def.proj === 'none') {
          const a = Math.atan2(target.y - u.y, target.x - u.x);
          const k = Math.sin(t * Math.PI) * 9;
          ox = Math.cos(a) * k; oy = Math.sin(a) * k;
        } else oy = -Math.sin(t * Math.PI) * 4;
      }
      const moving = Math.hypot(u.x - u.postX, u.y - u.postY) > 6 && u.target >= 0;
      if (moving) oy -= Math.abs(Math.sin(this.time * 14 + u.uid)) * 3;
      const s = this.unitScale(u);
      v.body.setPosition(u.x + ox, u.y + oy).setScale(s).setFlipX(u.facing < 0);
      v.body.setDepth(10000 + u.y);
      v.shadow.setPosition(u.x, u.y + 2).setDepth(10000 + u.y - 2);
      v.ring.setPosition(u.x, u.y + 2).setDepth(10000 + u.y - 1);
      v.stars.setPosition(u.x, u.y - 8 * s - 8).setDepth(10000 + u.y + 1);
      const hidden = u.uid === this.hiddenUid;
      if (u.ko) {
        v.body.setAngle(90).setTint(0x777788).setAlpha(hidden ? 0.25 : 0.7);
        v.ring.setAlpha(0.2);
      } else {
        v.body.setAngle(0).clearTint().setAlpha(hidden ? 0.25 : 1);
        if (u.stun > 0) v.body.setTint(0xaaaaff);
        v.ring.setAlpha(hidden ? 0.2 : 0.5 + 0.3 * Math.sin(this.time * 4 + u.uid));
        if (u.lifeT > 0) v.body.setAlpha(Math.min(1, u.lifeT)).setTint(0x9fe8ff);
      }
      if (u.ko || u.hp < u.maxHp - 0.5 || u.shield > 0) this.bar(u.x, u.y - 8 * s - (u.stars > 1 ? 16 : 6), 34, 5, u.hp / u.maxHp, 0x5cff5c, u.shield / u.maxHp);
    }
    for (const [k, v] of this.units) if (!v.seen) { this.destroyUnit(v); this.units.delete(k); }
  }

  private createUnit(u: Unit): UnitView {
    const sc = this.sc;
    const shadow = sc.W(sc.add.image(u.x, u.y, 'shadow').setScale(0.75));
    const ring = sc.W(sc.add.image(u.x, u.y, 'ring').setScale(0.55).setTint(RARITY_COLORS[u.rarity]).setBlendMode(Phaser.BlendModes.ADD));
    const frame = `${unitSprite(u.def.id, u.rarity)}_0`;
    const body = sc.W(sc.add.sprite(u.x, u.y, 'atlas', frame).setOrigin(0.5, 0.92));
    const stars = sc.W(sc.add.text(u.x, u.y, u.stars > 1 ? '★'.repeat(u.stars) : '', { fontFamily: FONT, fontSize: '14px', color: '#ffd21f', stroke: '#3a1d00', strokeThickness: 3 }).setOrigin(0.5).setResolution(2));
    let glowFx: Phaser.FX.Glow | null = null;
    if (u.rarity >= 3 && body.preFX && sc.renderer.type === Phaser.WEBGL) {
      body.preFX.setPadding(4);
      glowFx = body.preFX.addGlow(RARITY_COLORS[u.rarity], 2, 0, false, 0.1, 10);
    }
    return { u, shadow, ring, body, stars, frame, glowFx, seen: true };
  }

  private destroyUnit(v: UnitView): void { v.shadow.destroy(); v.ring.destroy(); v.body.destroy(); v.stars.destroy(); }

  private syncEnemies(run: Run, dt: number): void {
    for (const v of this.enemies.values()) v.seen = false;
    for (const e of run.world.enemies) {
      let v = this.enemies.get(e.eid);
      if (!v) { v = this.createEnemy(e); this.enemies.set(e.eid, v); }
      v.seen = true;
      const fi = Math.floor(this.time * 3 + v.phase) % 2;
      v.body.setFrame(`${e.def.sprite}_${fi}`);
      const dx = e.x - v.lastX;
      if (Math.abs(dx) > 0.05) v.body.setFlipX(dx < 0);
      v.lastX = e.x;
      const s = SPR * e.scale;
      let oy = 0;
      if (e.def.flying) oy = -14 - Math.sin(this.time * 6 + v.phase) * 4;
      else oy = -Math.abs(Math.sin(this.time * 10 + v.phase)) * 2;
      let ox = 0;
      if (e.attackAnim > 0) { const t = e.attackAnim / 0.25; ox = Math.sin(t * Math.PI) * 6 * (v.body.flipX ? -1 : 1); }
      v.body.setPosition(e.x + ox, e.y + oy).setScale(s).setDepth(10000 + e.y);
      v.shadow.setPosition(e.x, e.y + 2).setScale(0.5 * e.scale * (e.def.flying ? 0.7 : 1)).setDepth(10000 + e.y - 2);
      if (e.flash > 0) v.body.setTintFill(0xffffff);
      else if (e.stunT > 0) v.body.setTint(0x9999ff);
      else if (e.slowT > 0) v.body.setTint(0x9fe8ff);
      else if (e.poisonT > 0) v.body.setTint(0x9dff7a);
      else v.body.clearTint();
      if (v.aura) v.aura.setPosition(e.x, e.y + oy - 6 * e.scale).setDepth(10000 + e.y - 1).setAlpha(0.5 + 0.25 * Math.sin(this.time * 6));
      if (e.hp < e.maxHp) this.bar(e.x, e.y + oy - 9 * s - 4, e.def.boss ? 80 : 22 * Math.max(1, e.scale), e.def.boss ? 7 : 4, e.hp / e.maxHp, e.elite ? 0xffb020 : 0xff4545, 0);
    }
    for (const [k, v] of this.enemies) if (!v.seen) { v.body.destroy(); v.shadow.destroy(); v.aura?.destroy(); this.enemies.delete(k); }
    void dt;
  }

  private createEnemy(e: Enemy): EnemyView {
    const sc = this.sc;
    const shadow = sc.W(sc.add.image(e.x, e.y, 'shadow'));
    const body = sc.W(sc.add.sprite(e.x, e.y, 'atlas', `${e.def.sprite}_0`).setOrigin(0.5, 0.92));
    let aura: Phaser.GameObjects.Image | null = null;
    if (e.elite || e.def.boss) {
      const col = e.def.boss ? 0xff2a2a : e.elite === 'fast' ? 0x4fd8ff : e.elite === 'armored' ? 0xc0c0c0 : e.elite === 'vampire' ? 0xff3060 : 0xffa020;
      aura = sc.W(sc.add.image(e.x, e.y, 'soft').setTint(col).setBlendMode(Phaser.BlendModes.ADD).setScale(1.2 * e.scale));
      if (body.preFX && sc.renderer.type === Phaser.WEBGL) { body.preFX.setPadding(4); body.preFX.addGlow(col, 3, 0, false, 0.1, 10); }
    }
    body.setAlpha(0);
    sc.tweens.add({ targets: body, alpha: e.def.ghost ? 0.75 : 1, duration: 300 });
    return { e, shadow, body, aura, seen: true, lastX: e.x, phase: Math.random() * 10 };
  }

  private syncProjs(run: Run): void {
    for (const v of this.projs.values()) v.seen = false;
    for (const p of run.world.projs) {
      let v = this.projs.get(p.id);
      if (!v) {
        const img = this.sc.W(this.sc.add.image(p.x, p.y, 'atlas', PROJ_FRAME[p.kind] || 'proj_orb').setScale(p.kind === 'holy' ? 1.2 : 2.2));
        const gc = PROJ_GLOW[p.kind];
        const glow = gc ? this.sc.W(this.sc.add.image(p.x, p.y, 'soft').setTint(gc).setBlendMode(Phaser.BlendModes.ADD).setScale(1.1)) : null;
        if (p.enemy) img.setTint(0xff9090);
        v = { p, img, glow, seen: true };
        this.projs.set(p.id, v);
      }
      v.seen = true;
      v.img.setPosition(p.x, p.y).setRotation(p.angle).setDepth(19000);
      v.glow?.setPosition(p.x, p.y).setDepth(18999);
    }
    for (const [k, v] of this.projs) if (!v.seen) { v.img.destroy(); v.glow?.destroy(); this.projs.delete(k); }
  }

  private bar(x: number, y: number, w: number, h: number, k: number, color: number, shield: number): void {
    const g = this.hpG;
    g.fillStyle(0x140a20, 0.85).fillRect(x - w / 2 - 1, y - 1, w + 2, h + 2);
    g.fillStyle(0x4a1020, 1).fillRect(x - w / 2, y, w, h);
    g.fillStyle(color, 1).fillRect(x - w / 2, y, w * Phaser.Math.Clamp(k, 0, 1), h);
    if (shield > 0) g.fillStyle(0xffffff, 0.8).fillRect(x - w / 2, y, w * Math.min(1, shield), Math.max(1, h / 2));
  }

  // ===================================================================== events -> FX
  private handleEvents(evs: GameEvent[], run: Run): void {
    const A = this.sc.audio;
    let dmgCount = 0;
    for (const ev of evs) {
      switch (ev.t) {
        case 'dmg':
          if (dmgCount++ < 24) this.floatNum(ev.x, ev.y, ev.v, ev.crit, ev.magic, !!ev.toUnit);
          if (ev.crit && ev.v > 40) this.sc.hitStop(0.035);
          break;
        case 'heal':
          this.floatText(ev.x, ev.y - 20, `+${Math.round(ev.v)}`, '#7dff7a', 16);
          this.fx('glow', ev.x, ev.y - 10, 0.5, 0x9dff7a);
          A.heal();
          break;
        case 'kill': {
          const e = ev.e;
          this.fx('burst', ev.x, ev.y - 8, 1.6 * e.scale, 0xdddddd);
          this.bits.setParticleTint(e.def.ghost ? 0xccddff : e.def.id.includes('slime') ? 0x7dff6a : 0xff5050);
          this.bits.explode(e.def.boss ? 40 : 8, ev.x, ev.y - 10);
          this.sc.hud?.flyCoins(ev.x, ev.y, ev.gold, e.def.boss || !!e.elite);
          A.kill();
          if (e.def.boss) { this.sc.shake(0.02, 500); A.boom(true); this.sc.hitStop(0.25); this.fx('blast', ev.x, ev.y, 6, 0xffffff); this.addLight(ev.x, ev.y, 300, 1); }
          break;
        }
        case 'ko':
          this.floatText(ev.u.x, ev.u.y - 30, 'KO', '#ff6b6b', 20);
          A.play('drop', 0.5);
          break;
        case 'hit':
          if (ev.kind === 'melee') { this.fx('sparks', ev.x, ev.y - 8, 0.7, 0xffffff); A.play(Math.random() < 0.5 ? 'slash' : 'chop', 0.32, 1.1, 60); }
          else if (ev.kind === 'fire') { this.fx('burst', ev.x, ev.y, 1.0, 0xffffff); this.addLight(ev.x, ev.y, 70, 0.25); }
          else if (ev.kind === 'ice') this.fx('glow', ev.x, ev.y, 0.5, 0x9fefff);
          else if (ev.kind === 'holy') this.fx('magic2', ev.x, ev.y, 0.9, 0xfff07a);
          else if (ev.kind === 'poison') this.fx('green', ev.x, ev.y, 0.9, 0xffffff);
          else if (ev.kind === 'bolt') this.fx('magic', ev.x, ev.y, 0.9, 0xc69bff);
          else this.fx('sparks', ev.x, ev.y, 0.45, 0xffffff);
          if (ev.kind !== 'melee') A.hit();
          break;
        case 'explode': {
          const s = ev.r / 32;
          if (ev.kind === 'fire') { this.fx('blast', ev.x, ev.y, s * 1.4, 0xffffff); A.boom(ev.r > 80); this.addLight(ev.x, ev.y, ev.r * 2.2, 0.4); }
          else if (ev.kind === 'magic') { this.fx('magic', ev.x, ev.y, s * 2.2, 0xd6a8ff); this.addLight(ev.x, ev.y, ev.r * 2, 0.3); }
          else if (ev.kind === 'holy') { this.fx('glow', ev.x, ev.y, s * 1.2, 0xfff07a); this.addLight(ev.x, ev.y, ev.r * 2, 0.4); }
          else if (ev.kind === 'poison') this.fx('green', ev.x, ev.y, s * 2.2, 0xffffff);
          else if (ev.kind === 'ice') this.fx('glow', ev.x, ev.y, s * 1.2, 0x9fefff);
          else this.shockwave(ev.x, ev.y, ev.r);
          break;
        }
        case 'fireHit':
          this.fireHurtT = 0.12;
          A.fireHurt();
          if (ev.v > 15) this.sc.shake(0.004, 120);
          this.sc.hud?.flashFire();
          break;
        case 'boss':
          this.sc.hud?.bossIncoming(ev.e);
          A.bossRoar();
          break;
        case 'summon': this.fx('magic', ev.u.x, ev.u.y - 10, 1.4, 0x9fe8ff); break;
        case 'shield': this.fx('glow', ev.x, ev.y - 12, 0.6, 0x9fd8ff); break;
        case 'blink': this.fx('magic2', ev.x, ev.y - 10, 1.2, 0xc080ff); A.whoosh(); break;
        case 'execute': this.floatText(ev.x, ev.y - 30, '☠', '#ffffff', 26); break;
        case 'shoot': A.shoot(ev.kind); break;
        case 'spawnPack': this.sc.hud?.packWarning(ev.angle); break;
        case 'phase': break;
      }
    }
    void run;
  }

  fx(anim: string, x: number, y: number, scale: number, tint: number): void {
    let s = this.fxPool.pop();
    if (!s) {
      s = this.sc.W(this.sc.add.sprite(0, 0, 'atlas', `${anim}_0`));
      s.on('animationcomplete', () => { s!.setVisible(false); this.fxPool.push(s!); });
    }
    s.setVisible(true).setPosition(x, y).setScale(scale).setTint(tint).setDepth(19500).setAngle(Math.random() * 360 * (anim === 'blast' ? 0 : 1));
    s.setBlendMode(anim === 'burst' ? Phaser.BlendModes.NORMAL : Phaser.BlendModes.ADD);
    s.play(anim);
  }

  shockwave(x: number, y: number, r: number): void {
    const c = this.sc.W(this.sc.add.circle(x, y, r * 0.3, 0xffffff, 0).setStrokeStyle(4, 0xfff2b0, 1).setDepth(19400));
    this.sc.tweens.add({ targets: c, radius: r, alpha: 0, duration: 380, ease: 'Cubic.easeOut', onComplete: () => c.destroy() });
    this.bits.setParticleTint(0xc8a070);
    this.bits.explode(10, x, y);
  }

  private getFloat(): FloatText {
    let f = this.floats.find((x) => !x.active);
    if (!f) {
      if (this.floats.length >= 60) { f = this.floats[0]; this.floats.push(this.floats.shift()!); }
      else {
        const t = this.sc.W(this.sc.add.text(0, 0, '', { fontFamily: FONT, fontSize: '18px', color: '#fff', stroke: '#1b0f2e', strokeThickness: 4 }).setOrigin(0.5).setResolution(2));
        f = { t, vy: 0, life: 0, max: 1, active: false };
        this.floats.push(f);
      }
    }
    return f;
  }

  floatNum(x: number, y: number, v: number, crit: boolean, magic: boolean, toUnit: boolean): void {
    const f = this.getFloat();
    const n = Math.round(v);
    const size = toUnit ? 13 : crit ? 24 + Math.min(14, Math.log10(Math.max(1, n)) * 4) : 15 + Math.min(8, Math.log10(Math.max(1, n)) * 2);
    const color = toUnit ? '#ff7070' : crit ? '#ffe14a' : magic ? '#d9a8ff' : '#ffffff';
    f.t.setText(crit ? `${n}!` : `${n}`).setFontSize(size).setColor(color).setPosition(x + (Math.random() - 0.5) * 14, y).setVisible(true).setAlpha(1).setDepth(25000);
    f.vy = crit ? -120 : -80; f.life = f.max = crit ? 0.9 : 0.65; f.active = true;
    if (crit) { f.t.setScale(1.6); this.sc.tweens.add({ targets: f.t, scale: 1, duration: 180, ease: 'Back.easeOut' }); } else f.t.setScale(1);
  }

  floatText(x: number, y: number, s: string, color: string, size: number): void {
    const f = this.getFloat();
    f.t.setText(s).setFontSize(size).setColor(color).setPosition(x, y).setVisible(true).setAlpha(1).setScale(1).setDepth(25001);
    f.vy = -60; f.life = f.max = 1.0; f.active = true;
  }

  // ===================================================================== drag helpers
  drawPlacement(x: number, y: number, radius: number, ok: boolean, showCamp: boolean): void {
    const g = this.overlayG;
    if (showCamp) {
      g.lineStyle(3, 0xffffff, 0.25);
      const n = 48;
      for (let i = 0; i < n; i += 2) {
        const a0 = (i / n) * Math.PI * 2; const a1 = ((i + 1) / n) * Math.PI * 2;
        g.beginPath(); g.arc(0, 0, CAMP_R, a0, a1); g.strokePath();
      }
    }
    if (radius > 0) {
      g.fillStyle(ok ? 0x6dff8a : 0xff6060, 0.08).fillCircle(x, y, radius);
      g.lineStyle(2, ok ? 0x6dff8a : 0xff6060, 0.6).strokeCircle(x, y, radius);
    }
    g.fillStyle(ok ? 0x6dff8a : 0xff6060, 0.5).fillEllipse(x, y + 2, 36, 14);
  }

  clearOverlay(): void { this.overlayG.clear(); }

  unitAt(run: Run, wx: number, wy: number): Unit | null {
    let best: Unit | null = null; let bd = 34 * 34;
    for (const u of run.world.units) {
      if (!u.onField || u.lifeT !== 0) continue;
      const dx = u.x - wx; const dy = (u.y - 18) - wy;
      const q = dx * dx + dy * dy;
      if (q < bd) { bd = q; best = u; }
    }
    return best;
  }

  spawnPlatino(x: number, y: number): Phaser.GameObjects.Sprite {
    this.platinoSpr?.destroy();
    const s = this.sc.W(this.sc.add.sprite(x, y, 'atlas', 'platino_0').setScale(SPR).setDepth(10000 + y));
    this.platinoSpr = s;
    return s;
  }

  resetRun(): void {
    for (const v of this.units.values()) this.destroyUnit(v);
    this.units.clear();
    for (const v of this.enemies.values()) { v.body.destroy(); v.shadow.destroy(); v.aura?.destroy(); }
    this.enemies.clear();
    for (const v of this.projs.values()) { v.img.destroy(); v.glow?.destroy(); }
    this.projs.clear();
    this.hpG.clear();
  }
}
