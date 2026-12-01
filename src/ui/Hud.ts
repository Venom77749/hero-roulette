import Phaser from 'phaser';
import type { GameScene } from '../scenes/GameScene';
import type { Enemy, ClassId } from '../core/types';
import { DAY_LEN } from '../core/run';
import { Button, roundRect, txt } from './widgets';
import { t, L } from '../i18n';
import { CLASS_COLOR, CLASS_ICON, CLASS_NAMES } from '../data/units';
import { SYNERGY } from '../data/meta';

export class Hud {
  root: Phaser.GameObjects.Container;
  private g: Phaser.GameObjects.Graphics;
  private phaseTxt: Phaser.GameObjects.Text;
  private phaseIcon: Phaser.GameObjects.Graphics;
  private fireTxt: Phaser.GameObjects.Text;
  private fireIcon: Phaser.GameObjects.Image;
  private goldTxt: Phaser.GameObjects.Text;
  private goldIcon: Phaser.GameObjects.Image;
  private squadTxt: Phaser.GameObjects.Text;
  pauseBtn: Button;
  speedBtn: Button;
  private shownGold = 0;
  private fireFlash = 0;
  private bossName: Phaser.GameObjects.Text;
  private bossE: Enemy | null = null;
  private synRoot: Phaser.GameObjects.Container;
  private synKey = '';
  private comboTxt: Phaser.GameObjects.Text;
  private comboT = 0;
  private coinChain = 0;
  private coinChainT = 0;
  private warnings: Phaser.GameObjects.Container[] = [];
  private fb = { x: 0, y: 0, w: 0 };
  private drawKey = '';

  constructor(private sc: GameScene) {
    const S = sc.L.S;
    this.root = sc.U(sc.add.container(0, 0).setDepth(600000));
    this.g = sc.add.graphics();
    this.phaseIcon = sc.add.graphics();
    this.phaseTxt = txt(sc, 0, 0, '', 20 * S, '#ffffff').setOrigin(0, 0.5);
    this.fireIcon = sc.add.image(0, 0, 'atlas', 'fire_0');
    this.fireTxt = txt(sc, 0, 0, '', 15 * S, '#ffffff');
    this.goldIcon = sc.add.image(0, 0, 'coinp');
    this.goldTxt = txt(sc, 0, 0, '0', 22 * S, '#ffe14a').setOrigin(0, 0.5);
    this.squadTxt = txt(sc, 0, 0, '', 14 * S, '#bfe6ff');
    this.pauseBtn = new Button(sc, 0, 0, 44 * S, 42 * S, 'II', 0x5a4a8a, S, 20 * S);
    this.speedBtn = new Button(sc, 0, 0, 52 * S, 42 * S, 'x1', 0x3f7fbf, S, 18 * S);
    this.bossName = txt(sc, 0, 0, '', 15 * S, '#ffb0b0');
    this.synRoot = sc.add.container(0, 0);
    this.comboTxt = txt(sc, 0, 0, '', 30 * S, '#ffe14a').setAlpha(0);
    this.root.add([this.g, this.phaseIcon, this.phaseTxt, this.fireIcon, this.fireTxt, this.goldIcon, this.goldTxt, this.squadTxt, this.pauseBtn, this.speedBtn, this.bossName, this.synRoot, this.comboTxt]);
    this.layout();
  }

  layout(): void {
    const { S, top, W, field, side } = this.sc.L;
    const cy = top.h / 2 + 2 * S;
    const portrait = this.sc.L.portrait;
    this.phaseTxt.setFontSize(19 * S).setPosition(46 * S, cy - 6 * S);
    // fire bar: own row under the top bar on phones, centred in the bar on wide screens
    const fw = portrait ? Math.min(W - 150 * S, 230 * S) : 190 * S;
    this.fb = { x: W / 2 - fw / 2 + 10 * S, y: portrait ? top.h + 15 * S : cy, w: fw };
    this.fireIcon.setScale(2.2 * S).setPosition(this.fb.x - 14 * S, this.fb.y - 2 * S);
    this.fireTxt.setFontSize(14 * S).setPosition(this.fb.x + fw / 2, this.fb.y);
    this.speedBtn.setPosition(W - 30 * S, cy);
    this.pauseBtn.setPosition(W - 84 * S, cy);
    this.goldIcon.setScale(0.85 * S).setPosition(portrait ? W - 196 * S : W / 2 + fw / 2 + 60 * S, cy);
    this.goldTxt.setFontSize(22 * S).setPosition(this.goldIcon.x + 16 * S, cy);
    this.squadTxt.setFontSize(13 * S).setPosition(portrait ? W - 50 * S : W / 2, portrait ? top.h + 15 * S : top.h + 14 * S);
    this.bossName.setPosition(W / 2, top.h + 32 * S).setFontSize(15 * S);
    this.comboTxt.setPosition(field.x + field.w - 90 * S, field.y + 70 * S).setFontSize(30 * S);
    this.synRoot.setPosition(side.x, side.y + 24 * S);
    this.synKey = ''; this.drawKey = '';
    for (const b of [this.pauseBtn, this.speedBtn]) { b.S = S; }
  }

  private drawBar(x: number, y: number, w: number, h: number, k: number, col: number, back = 0x2a1530): void {
    roundRect(this.g, x - 2, y - 2, w + 4, h + 4, (h + 4) / 2, 0x120a1e, 0.95);
    roundRect(this.g, x, y, w, h, h / 2, back, 1);
    if (k > 0.001) roundRect(this.g, x, y, Math.max(h, w * Math.min(1, k)), h, h / 2, col, 1);
    this.g.fillStyle(0xffffff, 0.25).fillRoundedRect(x + 2, y + 1, Math.max(0, w * Math.min(1, k) - 4), h * 0.35, h * 0.2);
  }

  update(dt: number): void {
    const sc = this.sc; const run = sc.run; const { S, top, W } = sc.L;
    const g = this.g;
    const vis = !!run;
    for (const o of [this.phaseTxt, this.fireIcon, this.fireTxt, this.goldIcon, this.goldTxt, this.pauseBtn, this.speedBtn, this.squadTxt, this.phaseIcon]) o.setVisible(vis);
    if (!run) { this.synRoot.setVisible(false); this.bossName.setVisible(false); if (this.drawKey !== 'none') { g.clear(); this.drawKey = 'none'; } return; }
    this.synRoot.setVisible(true);
    const cy = top.h / 2 + 2 * S;
    // phase
    const night = run.phase === 'night' || run.phase === 'dusk';
    const pi = this.phaseIcon; pi.clear();
    if (night) { pi.fillStyle(0xdfe6ff, 1).fillCircle(24 * S, cy, 12 * S); pi.fillStyle(0x0d0820, 1).fillCircle(29 * S, cy - 4 * S, 10 * S); }
    else { pi.fillStyle(0xffd23a, 0.35).fillCircle(24 * S, cy, 16 * S); pi.fillStyle(0xffd23a, 1).fillCircle(24 * S, cy, 11 * S); }
    const label = run.phase === 'day' ? `${t('day')} ${run.night}` : `${t('night')} ${run.night}`;
    void top;
    this.phaseTxt.setText(label).setColor(night ? (run.isBossNight() ? '#ff6b6b' : '#b8c8ff') : '#ffe27a');
    let k = 0;
    const f = run.world.fire;
    if (this.fireFlash > 0) this.fireFlash -= dt;
    if (run.phase === 'day') k = 1 - run.phaseT / DAY_LEN;
    else if (run.phase === 'night') {
      const w = (run as unknown as { wave: { budget: number; total: number } }).wave;
      const remaining = w.budget + run.world.enemies.length;
      k = Math.min(1, remaining / Math.max(1, w.total));
    }
    if (this.bossE && (this.bossE.dead || !run.world.enemies.includes(this.bossE))) this.bossE = null;
    if (!this.bossE) this.bossE = run.world.enemies.find((e) => e.def.boss) || null;
    const key = `${W}|${night}|${Math.round(k * 200)}|${Math.round((f.hp / f.maxHp) * 400)}|${Math.round(f.shield)}|${this.fireFlash > 0}|${this.bossE ? Math.round((this.bossE.hp / this.bossE.maxHp) * 300) : -1}`;
    const redraw = key !== this.drawKey;
    this.drawKey = key;
    if (redraw) {
    g.clear();
    g.fillStyle(0x0d0820, 0.55).fillRect(0, 0, W, top.h);
    g.fillStyle(0x000000, 0.25).fillRect(0, top.h, W, 3 * S);
    this.drawBar(46 * S, cy + 9 * S, 100 * S, 7 * S, k, night ? 0x7a8cff : 0xffd23a);
    const fx = this.fb.x; const fw = this.fb.w; const fy = this.fb.y - 9 * S;
    this.drawBar(fx, fy, fw, 18 * S, f.hp / f.maxHp, this.fireFlash > 0 ? 0xffffff : f.hp / f.maxHp < 0.3 ? 0xff3d3d : 0xff8a1a);
    if (f.shield > 0) roundRect(g, fx, fy, fw * Math.min(1, f.shield / f.maxHp), 6 * S, 3 * S, 0xbfe6ff, 0.9);
    if (this.bossE) {
      const bw = Math.min(W - 40 * S, 300 * S);
      this.drawBar(W / 2 - bw / 2, sc.L.field.y + 26 * S, bw, 10 * S, this.bossE.hp / this.bossE.maxHp, 0xff2a4a, 0x300810);
    }
    }
    this.fireTxt.setText(`${Math.ceil(f.hp)}`);
    this.fireIcon.setScale((2.2 + (this.fireFlash > 0 ? 0.4 : 0)) * S);
    // gold
    const diff = run.gold - this.shownGold;
    this.shownGold += Math.abs(diff) < 1 ? diff : diff * Math.min(1, dt * 10);
    this.goldTxt.setText(`${Math.round(this.shownGold)}`);
    if (sc.L.portrait) { this.goldIcon.setX(W - 196 * S - Math.max(0, (String(Math.round(this.shownGold)).length - 3)) * 12 * S); this.goldTxt.setX(this.goldIcon.x + 16 * S); }
    // squad
    this.squadTxt.setText(sc.L.portrait ? `⚔ ${run.fieldCount}/${run.fieldCap}` : `${t('squad')} ${run.fieldCount}/${run.fieldCap}`).setColor(run.fieldCount >= run.fieldCap ? '#ffb070' : '#bfe6ff');
    // boss
    if (this.bossE) this.bossName.setVisible(true).setText(L(this.bossE.def.name)).setY(sc.L.field.y + 14 * S);
    else this.bossName.setVisible(false);
    // synergies
    this.updateSynergy();
    // combo
    if (this.comboT > 0) { this.comboT -= dt; this.comboTxt.setAlpha(Math.min(1, this.comboT * 2)); }
    if (this.coinChainT > 0) { this.coinChainT -= dt; if (this.coinChainT <= 0) this.coinChain = 0; }
    if (run.combo >= 5) {
      this.comboTxt.setText(`x${run.combo} ${t('combo')}`).setAlpha(1).setScale(1 + Math.min(0.6, run.combo / 80));
      this.comboT = 0.8;
    }
  }

  private updateSynergy(): void {
    const sc = this.sc; const run = sc.run!; const S = sc.L.S;
    const counts = run.classCounts();
    const key = run.classes.map((c) => counts[c as ClassId]).join(',') + sc.L.W;
    if (key === this.synKey) return;
    this.synKey = key;
    this.synRoot.removeAll(true);
    let y = 0;
    for (const c of run.classes as ClassId[]) {
      const n = counts[c];
      const tier = run.synergyTier(c, counts);
      const box = sc.add.graphics();
      const col = CLASS_COLOR[c];
      roundRect(box, 0, y, 46 * S, 40 * S, 10 * S, tier ? col : 0x1b1230, tier ? 0.85 : 0.7, tier === 2 ? 0xffffff : 0x000000, 2 * S, tier ? 1 : 0.5);
      const ic = sc.add.image(15 * S, y + 20 * S, 'atlas', CLASS_ICON[c]).setScale(1.5 * S);
      const tx = txt(sc, 34 * S, y + 20 * S, `${n}`, 17 * S, tier ? '#ffffff' : '#9a90b8');
      // pips
      const pips = sc.add.graphics();
      for (let i = 0; i < 2; i++) { pips.fillStyle(i < tier ? 0xffffff : 0x000000, i < tier ? 1 : 0.4).fillCircle((10 + i * 26) * S, y + 37 * S, 2.5 * S); }
      this.synRoot.add([box, ic, tx, pips]);
      const zone = sc.add.zone(23 * S, y + 20 * S, 46 * S, 40 * S).setInteractive();
      const desc = SYNERGY[c].map((s) => `${s.n}: ${L(s.desc)}`).join('\n');
      zone.on('pointerup', () => sc.toast(`${L(CLASS_NAMES[c])}\n${desc}`, '#ffffff', 3));
      this.synRoot.add(zone);
      y += 46 * S;
    }
  }

  flashFire(): void { this.fireFlash = 0.08; }

  bossIncoming(e: Enemy): void {
    this.bossE = e;
    this.sc.banner(t('bossComing'), L(e.def.name), '#ff4a4a');
    this.sc.shake(0.01, 600);
  }

  /** red arrow at the screen edge where a pack comes from */
  packWarning(angle: number): void {
    const sc = this.sc; const { S, field } = sc.L;
    const fire = sc.worldToScreen(0, 0);
    const dx = Math.cos(angle); const dy = Math.sin(angle);
    const inset = 30 * S;
    const minX = field.x + inset + 50 * S; const maxX = field.x + field.w - inset; const minY = field.y + inset + 20 * S; const maxY = field.y + field.h - inset;
    let tMax = Infinity;
    if (dx > 0) tMax = Math.min(tMax, (maxX - fire.x) / dx); if (dx < 0) tMax = Math.min(tMax, (minX - fire.x) / dx);
    if (dy > 0) tMax = Math.min(tMax, (maxY - fire.y) / dy); if (dy < 0) tMax = Math.min(tMax, (minY - fire.y) / dy);
    const x = fire.x + dx * tMax; const y = fire.y + dy * tMax;
    const c = sc.U(sc.add.container(x, y).setDepth(590000));
    const gr = sc.add.graphics();
    gr.fillStyle(0xff3030, 0.9).fillTriangle(18 * S, 0, -10 * S, -13 * S, -10 * S, 13 * S);
    gr.lineStyle(2 * S, 0xffffff, 0.9).strokeTriangle(18 * S, 0, -10 * S, -13 * S, -10 * S, 13 * S);
    c.add(gr); c.setRotation(angle);
    this.warnings.push(c);
    sc.tweens.add({ targets: c, alpha: { from: 1, to: 0.2 }, scale: { from: 1.3, to: 1 }, yoyo: true, repeat: 2, duration: 220, onComplete: () => { c.destroy(); this.warnings = this.warnings.filter((w) => w !== c); } });
  }

  /** coins fly from a world position into the gold counter */
  flyCoins(wx: number, wy: number, gold: number, big: boolean): void {
    const sc = this.sc; const S = sc.L.S;
    const p = sc.worldToScreen(wx, wy);
    const n = Math.min(big ? 10 : 3, Math.max(1, Math.ceil(gold / 2)));
    const tx = this.goldIcon.x; const ty = this.goldIcon.y;
    for (let i = 0; i < n; i++) {
      const c = sc.U(sc.add.image(p.x, p.y, 'coinp').setScale(0.6 * S).setDepth(650000));
      const mx = p.x + (Math.random() - 0.5) * 120 * S; const my = p.y - (40 + Math.random() * 80) * S;
      const dur = 420 + Math.random() * 260 + i * 40;
      const tw = { t: 0 };
      sc.tweens.add({
        targets: tw, t: 1, duration: dur, ease: 'Sine.easeIn',
        onUpdate: () => {
          const k = tw.t; const a = 1 - k;
          c.x = a * a * p.x + 2 * a * k * mx + k * k * tx;
          c.y = a * a * p.y + 2 * a * k * my + k * k * ty;
          c.setScale((0.6 + 0.3 * Math.sin(k * Math.PI)) * S);
        },
        onComplete: () => {
          c.destroy();
          this.coinChain++; this.coinChainT = 0.6;
          sc.audio.coin(this.coinChain);
          this.goldIcon.setScale(1.15 * S);
          sc.tweens.add({ targets: this.goldIcon, scale: 0.85 * S, duration: 120 });
        },
      });
    }
  }

  comboBurst(n: number): void {
    this.sc.banner(`x${n} ${t('combo')}!`, `+${n} 💰`, '#ffe14a', true);
    this.sc.audio.fanfare();
  }
}

