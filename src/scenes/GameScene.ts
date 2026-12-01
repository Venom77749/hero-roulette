import Phaser from 'phaser';
import { Run, CAMP_R, DUSK_LEN } from '../core/run';
import type { Unit } from '../core/types';
import { computeLayout, inRect, type Layout } from '../ui/layout';
import { WorldView } from '../view/WorldView';
import { Audio } from '../view/Audio';
import { Hud } from '../ui/Hud';
import { BenchView, unitCard } from '../ui/Bench';
import { RouletteView } from '../ui/Roulette';
import { Modals } from '../ui/Modals';
import { Tutorial } from '../ui/Tutorial';
import { txt } from '../ui/widgets';
import { metaBonuses } from '../data/meta';
import { UNITS } from '../data/units';
import { RARITY_COLORS, RARITY_CSS } from '../data/rarity';
import { save, persist } from '../save';
import { platform } from '../platform/yandex';
import { t, L } from '../i18n';

const STEP = 1 / 60;

interface DragState {
  unit: Unit; from: 'bench' | 'field'; slot: number; downX: number; downY: number; started: boolean; touch: boolean;
  ghost: Phaser.GameObjects.Container | null; label: Phaser.GameObjects.Text | null;
}

export class GameScene extends Phaser.Scene {
  L!: Layout;
  uiCam!: Phaser.Cameras.Scene2D.Camera;
  audio!: Audio;
  run: Run | null = null;
  world!: WorldView;
  hud!: Hud;
  bench!: BenchView;
  roulette!: RouletteView;
  modals!: Modals;
  tut!: Tutorial;
  state: 'menu' | 'run' | 'over' = 'menu';
  speed = 1;
  private acc = 0;
  private hitStopT = 0;
  private sysPaused = false;
  private drag: DragState | null = null;
  dragUid = -1;
  private confettiEm!: Phaser.GameObjects.Particles.ParticleEmitter;
  private toastTxt: Phaser.GameObjects.Text | null = null;
  private modalRebuild: (() => void) | null = null;
  private platinoNight = -1;
  private secretFoundThisRun = false;
  private audioStarted = false;

  constructor() { super('game'); }

  W<T extends Phaser.GameObjects.GameObject>(o: T): T { this.uiCam?.ignore(o); return o; }
  U<T extends Phaser.GameObjects.GameObject>(o: T): T { this.cameras.main.ignore(o); return o; }

  create(): void {
    this.L = computeLayout(this.scale.width, this.scale.height);
    this.uiCam = this.cameras.add(0, 0, this.L.W, this.L.H, false, 'ui');
    this.audio = new Audio(this);
    this.world = new WorldView(this);
    this.world.setupLighting();
    this.hud = new Hud(this);
    this.bench = new BenchView(this);
    this.roulette = new RouletteView(this);
    this.modals = new Modals(this);
    this.tut = new Tutorial(this);
    this.confettiEm = this.U(this.add.particles(0, 0, 'px', {
      speed: { min: 150, max: 520 }, angle: { min: 200, max: 340 }, lifespan: { min: 700, max: 1400 }, gravityY: 900,
      scale: { min: 1.5, max: 3 }, rotate: { min: 0, max: 360 }, emitting: false,
    }).setDepth(900000));
    this.applyLayout();
    this.applyAudioSettings();

    this.input.on('pointerdown', this.onDown, this);
    this.input.on('pointermove', this.onMove, this);
    this.input.on('pointerup', this.onUp, this);
    this.input.on('pointerupoutside', this.onUp, this);
    this.hud.pauseBtn.onClick = () => this.openPause();
    this.hud.speedBtn.onClick = () => { this.speed = this.speed === 1 ? 2 : 1; this.hud.speedBtn.setText(`x${this.speed}`); this.audio.click(); };
    this.game.events.on('relayout', () => this.applyLayout());
    this.game.events.on('appHidden', () => this.sysPause(true));
    this.game.events.on('appVisible', () => this.sysPause(false));
    platform.onPause(() => this.sysPause(true));
    platform.onResume(() => this.sysPause(false));
    this.input.keyboard?.on('keydown-SPACE', () => this.onSpinPressed(false));
    this.input.keyboard?.on('keydown-ESC', () => { if (this.state === 'run' && !this.modals.open) this.openPause(); });

    this.showMenu();
    platform.ready();
  }

  // ===================================================================== layout & camera
  applyLayout(): void {
    this.L = computeLayout(this.scale.width, this.scale.height);
    const { W, H, field } = this.L;
    this.cameras.main.setSize(W, H);
    this.uiCam.setSize(W, H);
    const z = Math.min(field.w / (2 * CAMP_R + 70), field.h / (2 * CAMP_R + (this.L.portrait ? 120 : 70)));
    this.cameras.main.setZoom(z);
    const fcy = field.y + field.h / 2 + 8 * this.L.S;
    this.cameras.main.centerOn(0, (H / 2 - fcy) / z);
    this.hud.layout();
    this.bench.layout();
    this.roulette.layout();
    this.world.setupLighting();
    // spawn radius: farthest visible corner + margin
    const corners = [[0, 0], [W, 0], [0, H], [W, H]].map(([x, y]) => this.cameras.main.getWorldPoint(x, y));
    const far = Math.max(...corners.map((p) => Math.hypot(p.x, p.y)));
    if (this.run) this.attachSpawn(this.run, far);
    if (this.modals.open && this.modalRebuild) this.modalRebuild();
  }

  /** enemies appear just outside the visible area in every direction */
  private attachSpawn(run: Run, far: number): void {
    run.spawnRadius = Math.max(420, far + 30);
    const cam = this.cameras.main;
    run.spawnDist = (a: number) => {
      const v = cam.worldView;
      const dx = Math.cos(a); const dy = Math.sin(a);
      let tt = Infinity;
      if (dx > 1e-6) tt = Math.min(tt, (v.right) / dx); else if (dx < -1e-6) tt = Math.min(tt, (v.x) / dx);
      if (dy > 1e-6) tt = Math.min(tt, (v.bottom) / dy); else if (dy < -1e-6) tt = Math.min(tt, (v.y) / dy);
      if (!isFinite(tt) || tt <= 0) return run.spawnRadius;
      return Math.max(300, Math.min(run.spawnRadius, tt + 20));
    };
  }

  worldToScreen(x: number, y: number): { x: number; y: number } {
    const cam = this.cameras.main;
    return { x: (x - cam.worldView.x) * cam.zoom, y: (y - cam.worldView.y) * cam.zoom };
  }

  // ===================================================================== audio / pause
  applyAudioSettings(): void { this.audio.setSfx(save.sound); this.audio.setMusic(save.music); }

  private ensureAudio(): void {
    if (this.audioStarted) return;
    this.audioStarted = true;
    void this.audio.ctx?.resume();
    this.audio.startMusic();
    this.audio.startCrackle();
  }

  private sysPause(p: boolean): void {
    this.sysPaused = p;
    if (p) { this.audio.suspend(); platform.gameplayStop(); }
    else { this.audio.resume(); if (this.state === 'run' && !this.modals.open && !this.run?.paused) platform.gameplayStart(); }
  }

  openPause(): void {
    if (!this.run || this.state !== 'run') return;
    this.audio.click();
    this.run.paused = true;
    platform.gameplayStop();
    const open = () => this.modals.pause({
      resume: () => { this.modalRebuild = null; if (this.run) this.run.paused = false; platform.gameplayStart(); },
      giveUp: () => { this.modalRebuild = null; if (this.run) { this.run.paused = false; this.run.world.fire.hp = 0; this.run.revived = true; } },
    });
    this.modalRebuild = open; open();
  }

  // ===================================================================== menu / run lifecycle
  showMenu(): void {
    this.state = 'menu';
    this.audio.mood = 'menu';
    const open = () => this.modals.startMenu(() => { this.modalRebuild = null; this.ensureAudio(); this.startRun(); }, () => { this.ensureAudio(); this.openCamp(() => this.showMenu()); });
    this.modalRebuild = open; open();
  }

  openCamp(after: () => void): void {
    platform.gameplayStop();
    const open = () => this.modals.camp(() => { this.modalRebuild = null; after(); });
    this.modalRebuild = open; open();
  }

  startRun(): void {
    this.world.resetRun();
    this.bench.hidden.clear();
    const meta = metaBonuses(save.upgrades);
    this.run = new Run(meta, new Set(save.codex));
    this.secretFoundThisRun = false;
    this.platinoNight = -1;
    if (!save.tutorial) {
      this.run.forced = [{ defId: 'warrior', rarity: 2 }, { defId: 'mage', rarity: 0 }];
      this.run.holdSpawns = true;
      this.tut.start();
    }
    this.state = 'run';
    this.speed = 1; this.hud.speedBtn.setText('x1');
    this.applyLayout();
    this.modals.close();
    platform.gameplayStart();
    this.audio.mood = 'day';
    this.banner(`${t('day')} 1`, t('subtitle'), '#ffe27a');
  }

  private gameOver(): void {
    const run = this.run!;
    this.state = 'over';
    platform.gameplayStop();
    this.audio.gameOver();
    this.audio.mood = 'menu';
    const embers = run.embersEarned();
    const nights = run.nightsSurvived;
    const newBest = nights > save.best;
    const show = () => {
      this.modals.results({ nights, kills: run.kills, embers, best: Math.max(save.best, nights), newBest, canRevive: !run.revived, discoveries: run.newDiscoveries }, {
        revive: () => {
          void platform.showRewarded().then((ok) => {
            if (ok && this.run) { this.run.revive(); this.state = 'run'; platform.gameplayStart(); this.banner(t('revive'), '', '#7dff7a'); this.modalRebuild = null; }
            else show();
          });
        },
        double: () => { void platform.showRewarded().then((ok) => { if (ok) { save.embers += embers; persist(true); this.toast(`+${embers} 🔥`, '#ff9a3a'); } }); },
        camp: () => { this.finalizeRun(); this.modalRebuild = null; this.openCamp(() => this.showMenu()); },
        again: () => { this.finalizeRun(); this.modalRebuild = null; void platform.showFullscreen().then(() => this.startRun()); },
      });
    };
    this.modalRebuild = show;
    this.time.delayedCall(1100, show);
  }

  private finalized = new WeakSet<Run>();
  /** grants embers / records once per run */
  private finalizeRun(): void {
    const run = this.run;
    if (!run || this.finalized.has(run)) return;
    this.finalized.add(run);
    save.embers += run.embersEarned();
    save.runs++;
    save.totalKills += run.kills;
    if (run.nightsSurvived > save.best) { save.best = run.nightsSurvived; platform.setLeaderboard('nights', save.best); }
    save.codex = [...run.discovered];
    persist(true);
    this.world.resetRun();
    this.run = null;
    this.tut.active && this.tut.finish();
  }

  // ===================================================================== spin
  onSpinPressed(ad: boolean): void {
    const run = this.run;
    if (!run || this.state !== 'run' || this.modals.open) return;
    this.ensureAudio();
    if (this.roulette.spinning) { this.roulette.skip(); return; }
    if (run.benchFree() < 0) { this.toast(t('benchFull'), '#ffb070'); this.audio.error(); return; }
    if (ad) {
      run.paused = true;
      void platform.showRewarded().then((ok) => { run.paused = false; if (ok) this.doSpin(true); });
      return;
    }
    const can = run.canSpin();
    if (can === 'gold') {
      this.toast(t('noGold'), '#ffb070'); this.audio.error();
      this.tweens.add({ targets: this.roulette.spinBtn, x: this.roulette.spinBtn.x + 6 * this.L.S, yoyo: true, repeat: 3, duration: 40 });
      return;
    }
    this.doSpin(false);
  }

  private doSpin(adFree: boolean): void {
    const run = this.run!;
    const res = run.spin(adFree);
    if (!res) return;
    this.audio.click();
    if (res.unit) this.bench.hidden.add(res.unit.uid);
    this.roulette.spin(res, () => {
      if (res.golden && res.options) {
        this.banner(t('goldenSpin'), '', '#ffd700', true);
        const open = () => this.modals.goldenPick(res.options!, (o) => {
          this.modalRebuild = null;
          const u = this.run?.pickGolden(o);
          if (u) this.flyToBench(u);
          this.tut.onSpinResolved();
        });
        this.modalRebuild = open; open();
      } else if (res.unit) {
        this.flyToBench(res.unit);
        this.tut.onSpinResolved();
      }
    });
  }

  private flyToBench(u: Unit): void {
    const run = this.run; if (!run) return;
    const i = run.bench.indexOf(u);
    if (i < 0) { this.bench.reveal(u); return; }
    this.bench.hidden.add(u.uid);
    const from = this.roulette.resultScreenPos();
    const to = this.bench.center(i);
    const card = this.U(unitCard(this, u, this.bench.size, this.L.S).setPosition(from.x, from.y).setDepth(700000).setScale(1.3));
    this.tweens.add({
      targets: card, x: to.x, y: to.y, scale: 1, duration: 380, ease: 'Cubic.easeIn',
      onComplete: () => { card.destroy(); this.bench.reveal(u); this.audio.play('drop', 0.4, 1.3); },
    });
    if (u.rarity >= 2) {
      this.floatUi(from.x, from.y - 50 * this.L.S, `${L(UNITS[u.def.id].name)}`, RARITY_CSS[u.rarity], 20);
    }
  }

  // ===================================================================== drag & drop
  private onDown(p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]): void {
    this.ensureAudio();
    if (over.length) return;
    // secret
    if (this.world.platinoSpr && this.run) {
      const wp = this.cameras.main.getWorldPoint(p.x, p.y);
      const s = this.world.platinoSpr;
      if (Math.hypot(wp.x - s.x, wp.y - s.y + 20) < 40) { this.foundSecret(); return; }
    }
    const run = this.run;
    if (!run || this.state !== 'run' || this.modals.open) return;
    this.modals.closeInfo();
    const slot = this.bench.slotAt(p.x, p.y);
    if (slot >= 0) {
      const u = run.bench[slot];
      if (u && !this.bench.hidden.has(u.uid)) this.drag = { unit: u, from: 'bench', slot, downX: p.x, downY: p.y, started: false, touch: p.wasTouch, ghost: null, label: null };
      return;
    }
    if (inRect(this.L.field, p.x, p.y)) {
      const wp = this.cameras.main.getWorldPoint(p.x, p.y);
      const u = this.world.unitAt(run, wp.x, wp.y);
      if (u) this.drag = { unit: u, from: 'field', slot: -1, downX: p.x, downY: p.y, started: false, touch: p.wasTouch, ghost: null, label: null };
    }
  }

  private dropPoint(p: Phaser.Input.Pointer, d: DragState): { x: number; y: number } {
    const lift = d.touch ? 46 * this.L.S : 0;
    return { x: p.x, y: p.y - lift };
  }

  private onMove(p: Phaser.Input.Pointer): void {
    const d = this.drag; const run = this.run;
    if (!d || !run) return;
    if (!d.started) {
      if (Math.hypot(p.x - d.downX, p.y - d.downY) < 8 * this.L.S) return;
      d.started = true;
      this.dragUid = d.unit.uid;
      this.world.hiddenUid = d.unit.uid;
      const g = unitCard(this, d.unit, this.bench.size * 1.05, this.L.S);
      d.ghost = this.U(g.setDepth(720000).setAlpha(0.92));
      d.label = this.U(txt(this, 0, 0, '', 16 * this.L.S, '#ffffff').setDepth(721000));
      this.audio.play('cloth', 0.35);
    }
    const dp = this.dropPoint(p, d);
    d.ghost!.setPosition(dp.x, dp.y);
    this.updateDropPreview(dp.x, dp.y);
  }

  private updateDropPreview(x: number, y: number): void {
    const d = this.drag!; const run = this.run!; const S = this.L.S;
    this.world.clearOverlay();
    this.roulette.sellMode = false;
    this.bench.highlight = -1;
    let label = ''; let color = '#ffffff';
    const tgt = this.dropTarget(x, y, d);
    if (tgt.kind === 'sell') { this.roulette.sellMode = true; this.roulette.sellValue = run.sellValue(d.unit); }
    else if (tgt.kind === 'unit') {
      const pv = run.mergePreview(d.unit, tgt.unit);
      if (pv.kind === 'none') { label = '✕'; color = '#ff7070'; }
      else if (pv.kind === 'star') { label = '★'.repeat(pv.stars); color = '#ffd21f'; }
      else { label = pv.known ? L(UNITS[pv.defId].name) : '???'; color = pv.kind === 'legend' ? RARITY_CSS[4] : '#c69bff'; }
      if (tgt.slot >= 0) this.bench.highlight = tgt.slot;
    } else if (tgt.kind === 'slot') this.bench.highlight = tgt.slot;
    else if (tgt.kind === 'field') {
      const pos = run.clampToCamp(tgt.wx, tgt.wy);
      const ok = d.from === 'field' || run.fieldCount < run.fieldCap;
      const r = d.unit.def.proj === 'none' ? d.unit.def.leash + d.unit.range : d.unit.range;
      this.world.drawPlacement(pos.x, pos.y, r, ok, true);
      if (!ok) { label = t('fieldFull'); color = '#ff9a7a'; }
    }
    d.label!.setText(label).setColor(color).setPosition(x, y - this.bench.size * 0.75).setFontSize((label.length > 3 ? 16 : 24) * S);
  }

  private dropTarget(x: number, y: number, d: DragState): { kind: 'sell' } | { kind: 'unit'; unit: Unit; slot: number } | { kind: 'slot'; slot: number } | { kind: 'field'; wx: number; wy: number } | { kind: 'none' } {
    const run = this.run!;
    if (inRect(this.L.roulette, x, y)) return { kind: 'sell' };
    const slot = this.bench.slotAt(x, y);
    if (slot >= 0) {
      const bu = run.bench[slot];
      if (bu && bu !== d.unit && !this.bench.hidden.has(bu.uid)) return { kind: 'unit', unit: bu, slot };
      return { kind: 'slot', slot };
    }
    if (inRect(this.L.field, x, y) || y < this.L.bench.y) {
      const wp = this.cameras.main.getWorldPoint(x, y);
      const u = this.world.unitAt(run, wp.x, wp.y);
      if (u && u !== d.unit) return { kind: 'unit', unit: u, slot: -1 };
      return { kind: 'field', wx: wp.x, wy: wp.y };
    }
    return { kind: 'none' };
  }

  private onUp(p: Phaser.Input.Pointer): void {
    const d = this.drag; const run = this.run;
    this.drag = null;
    if (!d || !run) return;
    const cleanup = () => {
      d.ghost?.destroy(); d.label?.destroy();
      this.dragUid = -1; this.world.hiddenUid = -1;
      this.world.clearOverlay(); this.roulette.sellMode = false; this.bench.highlight = -1;
    };
    if (!d.started) { cleanup(); this.modals.unitInfo(d.unit); this.audio.play('page', 0.3); return; }
    const dp = this.dropPoint(p, d);
    const tgt = this.dropTarget(dp.x, dp.y, d);
    cleanup();
    const S = this.L.S;
    switch (tgt.kind) {
      case 'sell': {
        const v = run.sell(d.unit);
        this.audio.play('coin', 0.6);
        this.floatUi(dp.x, dp.y, `+${v} 💰`, '#ffe14a', 24);
        break;
      }
      case 'unit': {
        const nu = run.merge(d.unit, tgt.unit);
        if (!nu) { this.toast(t('cantMerge'), '#ff9a7a'); this.audio.error(); }
        break;
      }
      case 'slot': {
        if (d.from === 'bench') { run.benchSwap(d.slot, tgt.slot); this.audio.play('drop', 0.3); }
        else if (run.fieldToBench(d.unit, tgt.slot)) this.audio.play('drop', 0.3);
        break;
      }
      case 'field': {
        if (d.from === 'bench') {
          const r = run.placeFromBench(d.slot, tgt.wx, tgt.wy);
          if (r === 'cap') { this.toast(t('fieldFull'), '#ffb070'); this.audio.error(); }
          else { this.placeFx(d.unit); this.tut.onPlaced(); }
        } else { run.moveOnField(d.unit, tgt.wx, tgt.wy); this.placeFx(d.unit); }
        break;
      }
    }
    void S;
  }

  private placeFx(u: Unit): void {
    this.world.fx('glow', u.x, u.y - 6, 0.6, RARITY_COLORS[u.rarity]);
    this.world.shockwave(u.x, u.y, 40);
    this.audio.play('step', 0.5, 0.9);
  }

  // ===================================================================== secret (DawnLike credit)
  private maybeSpawnPlatino(): void {
    const run = this.run; if (!run || this.secretFoundThisRun) return;
    if (run.night < 2 || this.platinoNight === run.night) return;
    this.platinoNight = run.night;
    if (Math.random() > 0.06) return;
    const a = Math.random() * Math.PI * 2;
    const r = CAMP_R + 120;
    const s = this.world.spawnPlatino(Math.cos(a) * r, Math.sin(a) * r);
    this.time.delayedCall(9000, () => { if (this.world.platinoSpr === s) { s.destroy(); this.world.platinoSpr = null; } });
  }

  private foundSecret(): void {
    const s = this.world.platinoSpr; if (!s) return;
    this.world.fx('sparks', s.x, s.y, 2, 0xffffff);
    s.destroy(); this.world.platinoSpr = null;
    this.secretFoundThisRun = true;
    save.embers += 50; save.secret = true; persist();
    this.banner(t('secret'), 'Platino! +50 🔥', '#7dff7a');
    this.audio.reveal(5);
  }

  // ===================================================================== FX helpers (UI)
  hitStop(s: number): void { this.hitStopT = Math.max(this.hitStopT, s); }
  shake(intensity: number, ms: number): void { this.cameras.main.shake(ms, intensity); }

  confetti(x: number, y: number, color: number, n: number): void {
    this.confettiEm.setParticleTint(color);
    this.confettiEm.explode(Math.ceil(n * 0.6), x, y);
    this.confettiEm.setParticleTint(0xffe14a);
    this.confettiEm.explode(Math.ceil(n * 0.4), x, y);
  }

  banner(title: string, sub: string, color: string, small = false): void {
    const { W, field, S } = this.L;
    const y = field.y + field.h * 0.32;
    const c = this.U(this.add.container(W / 2, y).setDepth(760000));
    const tt = txt(this, 0, 0, title, (small ? 34 : 48) * S, color, true, '#1b0f2e');
    tt.setStroke('#1b0f2e', (small ? 8 : 11) * S);
    c.add(tt);
    if (sub) c.add(txt(this, 0, 40 * S, sub, 20 * S, '#ffffff'));
    c.setScale(2.4).setAlpha(0);
    this.tweens.add({ targets: c, scale: 1, alpha: 1, duration: 260, ease: 'Back.easeOut' });
    this.tweens.add({ targets: c, alpha: 0, y: y - 30 * S, delay: small ? 900 : 1500, duration: 400, onComplete: () => c.destroy() });
  }

  toast(s: string, color = '#ffffff', dur = 1.6): void {
    const { W, bench, S } = this.L;
    this.toastTxt?.destroy();
    const tt = this.U(txt(this, W / 2, bench.y - 60 * S, s, 17 * S, color).setDepth(770000).setWordWrapWidth(W - 40 * S));
    this.toastTxt = tt;
    this.tweens.add({ targets: tt, alpha: 0, y: tt.y - 20 * S, delay: dur * 1000, duration: 300, onComplete: () => { tt.destroy(); if (this.toastTxt === tt) this.toastTxt = null; } });
  }

  floatUi(x: number, y: number, s: string, color: string, size: number): void {
    const S = this.L.S;
    const tt = this.U(txt(this, x, y, s, size * S, color).setDepth(765000));
    this.tweens.add({ targets: tt, y: y - 50 * S, alpha: 0, duration: 1100, ease: 'Cubic.easeOut', onComplete: () => tt.destroy() });
  }

  // ===================================================================== UI events from the run
  private processUi(): void {
    const run = this.run; if (!run) return;
    const evs = run.ui.splice(0);
    for (const ev of evs) {
      switch (ev.t) {
        case 'phase':
          if (ev.phase === 'day') { this.banner(`${t('day')} ${ev.night}`, '', '#ffe27a'); this.audio.mood = 'day'; this.audio.fanfare(); }
          else if (ev.phase === 'night') {
            this.banner(`${t('night')} ${ev.night}`, ev.boss ? t('bloodMoon') : '', ev.boss ? '#ff4a4a' : '#b8c8ff');
            this.audio.mood = ev.boss ? 'boss' : 'night'; this.audio.gong();
            this.maybeSpawnPlatino();
          }
          break;
        case 'dawn':
          this.banner(t('dawn'), '', '#ffb0d0');
          this.time.delayedCall(900, () => {
            if (!this.run || this.run.phase !== 'dawn') return;
            const open = () => this.modals.boonChoice(this.run!.boonOptions, (id) => { this.modalRebuild = null; this.run?.chooseBoon(id); });
            this.modalRebuild = open; open();
          });
          break;
        case 'gold': this.toast(`+${ev.amount} 💰`, '#ffe14a'); break;
        case 'merge': {
          const u = ev.unit;
          const pos = u.onField ? this.worldToScreen(u.x, u.y - 20) : this.bench.center(Math.max(0, run.bench.indexOf(u)));
          if (u.onField) { this.world.fx('magic', u.x, u.y - 10, 2.4, RARITY_COLORS[u.rarity]); this.world.shockwave(u.x, u.y, 90); this.world.addLight(u.x, u.y, 200, 0.6); }
          this.confetti(pos.x, pos.y, RARITY_COLORS[u.rarity], ev.kind === 'star' ? 20 : 50);
          this.audio.merge(ev.kind);
          if (ev.kind === 'star') this.floatUi(pos.x, pos.y - 20 * this.L.S, `${'★'.repeat(u.stars)} ${t('starUp')}`, '#ffd21f', 22);
          else {
            this.banner(ev.kind === 'legend' ? t('legend') : ev.isNew ? t('newHybrid') : L(u.def.name), ev.kind === 'legend' || ev.isNew ? L(u.def.name) : '', ev.kind === 'legend' ? RARITY_CSS[4] : '#c69bff');
            this.shake(ev.kind === 'legend' ? 0.012 : 0.006, 300);
            if (ev.isNew) { save.codex = [...run.discovered]; persist(); }
          }
          this.tut.onMerged();
          break;
        }
        case 'combo': this.hud.comboBurst(ev.n); break;
        case 'bossKill': this.banner('👑', L(ev.e.def.name), '#ffd700'); break;
        case 'over': this.gameOver(); break;
        case 'toast': this.toast(t(ev.key), ev.color); break;
      }
    }
  }

  // ===================================================================== main loop
  update(_time: number, delta: number): void {
    const dt = Math.min(0.05, delta / 1000);
    if (this.sysPaused) return;
    const run = this.run;
    let simDt = dt * this.speed;
    if (this.hitStopT > 0) { this.hitStopT -= dt; simDt *= 0.08; }
    if (run && this.state === 'run' && !run.paused) {
      this.acc += simDt;
      let n = 0;
      while (this.acc >= STEP && n < 6) { run.update(STEP); this.acc -= STEP; n++; }
      if (n >= 6) this.acc = 0;
    }
    this.processUi();
    let target = 0.75;
    if (run) {
      if (run.phase === 'day') target = 0;
      else if (run.phase === 'dusk') target = Math.min(1, run.phaseT / DUSK_LEN) * 0.8;
      else if (run.phase === 'night') target = 1;
      else target = 0.3;
    }
    this.world.update(this.state === 'run' || this.state === 'over' ? run : null, dt, target);
    this.hud.update(dt);
    this.bench.update();
    this.roulette.update(dt);
    this.tut.update(dt);
  }
}
