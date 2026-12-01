import Phaser from 'phaser';
import type { GameScene } from '../scenes/GameScene';
import type { SpinOutcome } from '../core/run';
import { RARITY_COLORS, PITY_SPINS } from '../data/rarity';
import { unitSprite } from '../data/units';
import { Button, roundRect, darken, txt } from './widgets';
import { t } from '../i18n';
import type { Rect } from './layout';

interface CardSpec { defId: string; rarity: number; golden?: boolean }

export class RouletteView {
  root: Phaser.GameObjects.Container;
  private bg: Phaser.GameObjects.Graphics;
  private strip: Phaser.GameObjects.Container;
  private maskG: Phaser.GameObjects.Graphics;
  private marker: Phaser.GameObjects.Graphics;
  private flash: Phaser.GameObjects.Graphics;
  private rays: Phaser.GameObjects.Image;
  spinBtn: Button;
  adBtn: Button;
  private pityTxt: Phaser.GameObjects.Text;
  private pityG: Phaser.GameObjects.Graphics;
  private sellTxt: Phaser.GameObjects.Text;
  stripRect: Rect = { x: 0, y: 0, w: 0, h: 0 };
  private cw = 60; private gap = 6;
  private anim: { t: number; dur: number; from: number; to: number; lastIdx: number; done: () => void; result: CardSpec; resultIdx: number } | null = null;
  private offset = 0;
  private cards: Phaser.GameObjects.Container[] = [];
  sellMode = false;
  sellValue = 0;
  private bgKey = '';
  private btnCol = -1;

  constructor(private sc: GameScene) {
    const S = sc.L.S;
    this.root = sc.U(sc.add.container(0, 0).setDepth(620000));
    this.bg = sc.add.graphics();
    this.strip = sc.add.container(0, 0);
    this.maskG = sc.make.graphics({}, false);
    this.strip.setMask(this.maskG.createGeometryMask());
    this.marker = sc.add.graphics();
    this.flash = sc.add.graphics().setAlpha(0);
    this.rays = sc.add.image(0, 0, 'rays').setAlpha(0).setBlendMode(Phaser.BlendModes.ADD);
    this.spinBtn = new Button(sc, 0, 0, 200 * S, 54 * S, t('spin'), 0xff8a1a, S, 24 * S);
    this.adBtn = new Button(sc, 0, 0, 70 * S, 46 * S, '▶ +1', 0x8a4ad8, S, 17 * S);
    this.pityTxt = txt(sc, 0, 0, '', 11 * S, '#d8c8ff', false);
    this.pityG = sc.add.graphics();
    this.sellTxt = txt(sc, 0, 0, '', 26 * S, '#ffffff').setVisible(false);
    this.root.add([this.bg, this.rays, this.strip, this.flash, this.marker, this.pityG, this.pityTxt, this.spinBtn, this.adBtn, this.sellTxt]);
    this.spinBtn.onClick = () => sc.onSpinPressed(false);
    this.adBtn.onClick = () => sc.onSpinPressed(true);
  }

  layout(): void {
    const { roulette: R, S, portrait } = this.sc.L;
    const pad = 10 * S;
    let stripH: number;
    if (portrait) {
      stripH = 76 * S;
      this.stripRect = { x: R.x + pad, y: R.y + pad, w: R.w - pad * 2, h: stripH };
      const by = R.y + pad + stripH + 23 * S + 27 * S;
      this.spinBtn.setPosition(R.x + R.w / 2 + 34 * S, by);
      this.adBtn.setPosition(R.x + pad + 38 * S, by);
    } else {
      stripH = R.h - pad * 2 - 20 * S;
      const bw = 200 * S;
      this.stripRect = { x: R.x + pad, y: R.y + pad, w: R.w - pad * 3 - bw, h: stripH };
      this.spinBtn.setPosition(R.x + R.w - pad - bw / 2 + 20 * S, R.y + R.h * 0.42);
      this.adBtn.setPosition(R.x + R.w - pad - bw + 26 * S, R.y + R.h * 0.42);
      this.spinBtn.bw = 150 * S; this.spinBtn.draw(); this.spinBtn.setSize(150 * S, 54 * S);
    }
    this.pityTxt.setPosition(R.x + pad + (R.w - pad * 2) / 2, 0);
    this.cw = stripH - 10 * S; this.gap = 6 * S;
    const sr = this.stripRect;
    this.maskG.clear().fillStyle(0xffffff).fillRect(sr.x, sr.y, sr.w, sr.h);
    this.sellTxt.setPosition(R.x + R.w / 2, R.y + R.h / 2);
    this.rays.setPosition(sr.x + sr.w / 2, sr.y + sr.h / 2).setScale((sr.h * 2.2) / 512);
    this.buildIdle();
    this.bgKey = ''; this.btnCol = -1;
  }

  private makeCard(spec: CardSpec, i: number): Phaser.GameObjects.Container {
    const sc = this.sc; const S = sc.L.S; const cw = this.cw;
    const c = sc.add.container(i * (cw + this.gap), 0);
    const g = sc.add.graphics();
    const col = spec.golden ? 0xffd700 : RARITY_COLORS[spec.rarity];
    roundRect(g, -cw / 2, -cw / 2, cw, cw, 9 * S, darken(col, 0.4), 1, col, 3 * S);
    g.fillStyle(col, 0.3).fillRoundedRect(-cw / 2 + 4 * S, -cw / 2 + 4 * S, cw - 8 * S, cw * 0.42, 7 * S);
    c.add(g);
    if (spec.golden) c.add(txt(sc, 0, 0, '?', cw * 0.6, '#fff4a0'));
    else c.add(sc.add.image(0, 2 * S, 'atlas', `${unitSprite(spec.defId, spec.rarity)}_0`).setScale((cw / 16) * 0.66));
    return c;
  }

  private randomSpec(): CardSpec {
    const run = this.sc.run;
    const classes = run ? run.classes : ['warrior', 'archer', 'mage', 'priest'];
    const r = Phaser.Math.RND.weightedPick([0, 0, 0, 0, 0, 1, 1, 1, 2, 2, 3, 4]);
    return { defId: classes[Math.floor(Math.random() * classes.length)], rarity: r };
  }

  private buildIdle(): void {
    for (const c of this.cards) c.destroy();
    this.cards = [];
    const n = Math.ceil(this.stripRect.w / (this.cw + this.gap)) + 4;
    for (let i = 0; i < n; i++) { const c = this.makeCard(this.randomSpec(), i); this.cards.push(c); this.strip.add(c); }
    this.offset = Math.floor(n / 2) * (this.cw + this.gap);
    this.placeStrip();
  }

  private placeStrip(): void {
    const sr = this.stripRect;
    this.strip.setPosition(sr.x + sr.w / 2 - this.offset, sr.y + sr.h / 2);
  }

  get spinning(): boolean { return !!this.anim; }

  /** animate a CS-style reel to the result */
  spin(res: SpinOutcome, done: () => void): void {
    for (const c of this.cards) c.destroy();
    this.cards = [];
    const step0 = this.cw + this.gap;
    const startIdx = Math.ceil(this.stripRect.w / 2 / step0) + 1;
    const R = startIdx + 40;
    const specs: CardSpec[] = [];
    const total = R + 6;
    const tease = Math.random() < 0.45;
    for (let i = 0; i < total; i++) {
      let s = this.randomSpec();
      if (tease && (i === R + 1 || i === R - 1) && Math.random() < 0.6) s = { ...s, rarity: Math.min(5, Math.max(3, res.rarity + 1)) };
      specs.push(s);
    }
    const result: CardSpec = res.golden ? { defId: res.defId, rarity: res.rarity, golden: true } : { defId: res.defId, rarity: res.rarity };
    specs[R] = result;
    specs.forEach((s, i) => { const c = this.makeCard(s, i); this.cards.push(c); this.strip.add(c); });
    const step = this.cw + this.gap;
    const jitter = (Math.random() - 0.5) * this.cw * 0.7;
    this.offset = step * startIdx;
    const dur = 2.2 + Math.min(0.8, res.rarity * 0.18);
    this.anim = { t: 0, dur, from: this.offset, to: R * step + jitter, lastIdx: -1, done, result, resultIdx: R };
    this.flash.setAlpha(0); this.rays.setAlpha(0);
    this.sc.audio.play('draw', 0.4);
  }

  skip(): void { if (this.anim && this.anim.t < this.anim.dur * 0.9) this.anim.t = this.anim.dur * 0.9; }

  update(dt: number): void {
    const sc = this.sc; const run = sc.run; const S = sc.L.S;
    this.root.setVisible(!!run);
    if (!run) return;
    // background (static, redrawn on layout/sell-mode change only)
    const R = sc.L.roulette;
    const sr = this.stripRect;
    const pk = run.pity / (PITY_SPINS - 1);
    const key = `${R.x},${R.y},${R.w},${R.h},${this.sellMode},${run.pity}`;
    const redraw = key !== this.bgKey;
    this.bgKey = key;
    const g = this.bg;
    const m = this.marker;
    if (redraw) {
    g.clear();
    roundRect(g, R.x + 2 * S, R.y + 2 * S, R.w - 4 * S, R.h - 2 * S, 16 * S, 0x24143c, 0.96, 0x000000, 3 * S);
    g.fillStyle(0xffffff, 0.06).fillRoundedRect(R.x + 6 * S, R.y + 6 * S, R.w - 12 * S, 10 * S, 6 * S);
    roundRect(g, sr.x - 3 * S, sr.y - 3 * S, sr.w + 6 * S, sr.h + 6 * S, 10 * S, 0x0c0618, 1, 0xffc84a, 2 * S);
    // marker
    m.clear();
    const cx = sr.x + sr.w / 2;
    m.fillStyle(0xffe14a, 1).fillTriangle(cx - 10 * S, sr.y - 4 * S, cx + 10 * S, sr.y - 4 * S, cx, sr.y + 10 * S);
    m.fillTriangle(cx - 10 * S, sr.y + sr.h + 4 * S, cx + 10 * S, sr.y + sr.h + 4 * S, cx, sr.y + sr.h - 10 * S);
    m.lineStyle(2 * S, 0xffe14a, 0.55).lineBetween(cx, sr.y + 8 * S, cx, sr.y + sr.h - 8 * S);
    // edge fades
    m.fillStyle(0x0c0618, 0.75).fillRect(sr.x, sr.y, 18 * S, sr.h).fillRect(sr.x + sr.w - 18 * S, sr.y, 18 * S, sr.h);
    m.fillStyle(0x0c0618, 0.4).fillRect(sr.x + 18 * S, sr.y, 14 * S, sr.h).fillRect(sr.x + sr.w - 32 * S, sr.y, 14 * S, sr.h);
    if (this.sellMode) {
      m.fillStyle(0xb02a2a, 0.88).fillRoundedRect(R.x + 2 * S, R.y + 2 * S, R.w - 4 * S, R.h - 2 * S, 16 * S);
      m.lineStyle(3 * S, 0xffffff, 0.8).strokeRoundedRect(R.x + 6 * S, R.y + 6 * S, R.w - 12 * S, R.h - 10 * S, 14 * S);
    }
    const pg = this.pityG; pg.clear();
    const px = sr.x; const py = sr.y + sr.h + 7 * S; const pw = sr.w;
    roundRect(pg, px, py, pw, 11 * S, 5.5 * S, 0x120a1e, 1);
    roundRect(pg, px, py, Math.max(11 * S, pw * Math.min(1, pk)), 11 * S, 5.5 * S, RARITY_COLORS[3], 0.9);
    this.pityTxt.setText(`${t('pity')} ${run.pity}/${PITY_SPINS}`).setFontSize(10 * S).setPosition(px + pw / 2, py + 5.5 * S);
    }

    // reel animation
    if (this.anim) {
      const a = this.anim;
      a.t += dt;
      const k = Math.min(1, a.t / a.dur);
      const e = 1 - Math.pow(1 - k, 4.2);
      this.offset = a.from + (a.to - a.from) * e;
      const step = this.cw + this.gap;
      const idx = Math.floor((this.offset + step / 2) / step);
      if (idx !== a.lastIdx) {
        a.lastIdx = idx;
        sc.audio.tick(1 + (1 - k) * 0.4);
        const c = this.cards[idx];
        if (c) { c.setScale(1.08); sc.tweens.add({ targets: c, scale: 1, duration: 90 }); }
      }
      if (k >= 1) {
        this.anim = null;
        const card = this.cards[a.resultIdx];
        const col = a.result.golden ? 0xffd700 : RARITY_COLORS[a.result.rarity];
        if (card) { card.setScale(1.25); sc.tweens.add({ targets: card, scale: 1.08, duration: 300, ease: 'Back.easeOut' }); }
        this.flash.clear().fillStyle(col, 1).fillRoundedRect(sr.x, sr.y, sr.w, sr.h, 8 * S).setAlpha(0.65);
        sc.tweens.add({ targets: this.flash, alpha: 0, duration: 450 });
        if (a.result.rarity >= 3 || a.result.golden) {
          this.rays.setTint(col).setAlpha(0.9).setScale((sr.h * 1.2) / 512);
          sc.tweens.add({ targets: this.rays, alpha: 0, scale: (sr.h * 3.4) / 512, angle: 60, duration: 1400, ease: 'Cubic.easeOut' });
          sc.confetti(sr.x + sr.w / 2, sr.y + sr.h / 2, col, a.result.rarity >= 4 ? 70 : 36);
          if (a.result.rarity >= 4) sc.shake(0.008, 300);
          try { navigator.vibrate?.(a.result.rarity >= 4 ? [40, 40, 80] : 40); } catch { /* not supported */ }
        }
        sc.audio.reveal(a.result.golden ? 4 : a.result.rarity);
        a.done();
      }
    }
    if (this.rays.alpha > 0) this.rays.angle += dt * 20;
    this.placeStrip();

    // buttons
    const can = run.canSpin();
    const free = run.freeSpins > 0;
    const sub = free ? `${t('free')} x${run.freeSpins}` : `💰 ${run.spinCost}`;
    const col = free ? 0x3fbf5f : can === 'gold' ? 0x7a6a8a : 0xff8a1a;
    if (this.spinBtn.sub?.text !== sub) this.spinBtn.setSub(sub);
    if (this.btnCol !== col) { this.btnCol = col; this.spinBtn.setColor(col); }
    this.spinBtn.setEnabled(can === 'ok' || this.spinning);
    const pulse = can === 'ok' && !this.spinning ? 1 + Math.sin(sc.time.now / 180) * 0.025 : 1;
    if (!this.spinning) this.spinBtn.setScale(pulse);
    // sell overlay
    this.sellTxt.setVisible(this.sellMode).setText(`${t('sell')} +${this.sellValue} 💰`);
  }

  resultScreenPos(): { x: number; y: number } { const sr = this.stripRect; return { x: sr.x + sr.w / 2, y: sr.y + sr.h / 2 }; }
}
