import Phaser from 'phaser';
import type { GameScene } from '../scenes/GameScene';
import type { Unit } from '../core/types';
import { unitSprite, CLASS_ICON } from '../data/units';
import { RARITY_COLORS } from '../data/rarity';
import { roundRect, darken, txt } from './widgets';
import type { Rect } from './layout';

export function unitCard(sc: Phaser.Scene, u: { def: { id: string; classes: string[]; kind: string }; rarity: number; stars: number }, size: number, S: number): Phaser.GameObjects.Container {
  const c = sc.add.container(0, 0);
  const g = sc.add.graphics();
  const col = RARITY_COLORS[u.rarity];
  const r = 10 * S;
  roundRect(g, -size / 2, -size / 2 + 3 * S, size, size, r, darken(col, 0.35), 1);
  roundRect(g, -size / 2, -size / 2, size, size, r, darken(col, 0.55), 1, col, 3 * S);
  g.fillStyle(col, 0.25).fillRoundedRect(-size / 2 + 4 * S, -size / 2 + 4 * S, size - 8 * S, size * 0.4, r * 0.7);
  if (u.def.kind !== 'base') { g.lineStyle(2 * S, 0xffffff, 0.7).strokeRoundedRect(-size / 2 + 4 * S, -size / 2 + 4 * S, size - 8 * S, size - 8 * S, r * 0.6); }
  const spr = sc.add.image(0, 2 * S, 'atlas', `${unitSprite(u.def.id, u.rarity)}_0`).setScale((size / 16) * 0.62);
  c.add([g, spr]);
  if (u.stars > 1) c.add(txt(sc, 0, -size / 2 + 8 * S, '★'.repeat(u.stars), 13 * S, '#ffd21f'));
  const icons = u.def.classes.slice(0, 3);
  icons.forEach((cl, i) => {
    const ic = sc.add.image(size / 2 - 9 * S - i * 13 * S, size / 2 - 9 * S, 'atlas', CLASS_ICON[cl as keyof typeof CLASS_ICON]).setScale(0.85 * S);
    c.add(ic);
  });
  return c;
}

export class BenchView {
  root: Phaser.GameObjects.Container;
  private bg: Phaser.GameObjects.Graphics;
  private cards: (Phaser.GameObjects.Container | null)[] = [];
  private sig = '';
  hidden = new Set<number>();
  slots: Rect[] = [];
  size = 60;
  highlight = -1;

  constructor(private sc: GameScene) {
    this.root = sc.U(sc.add.container(0, 0).setDepth(610000));
    this.bg = sc.add.graphics();
    this.root.add(this.bg);
  }

  layout(): void {
    const { bench, S } = this.sc.L;
    const n = this.sc.run ? this.sc.run.bench.length : 6;
    const gap = 6 * S;
    const size = Math.min(66 * S, (bench.w - 16 * S - gap * (n - 1)) / n, bench.h - 12 * S);
    const total = n * size + (n - 1) * gap;
    const x0 = bench.x + (bench.w - total) / 2;
    const y0 = bench.y + (bench.h - size) / 2;
    this.size = size;
    this.slots = Array.from({ length: n }, (_, i) => ({ x: x0 + i * (size + gap), y: y0, w: size, h: size }));
    this.sig = '';
  }

  slotAt(x: number, y: number): number {
    const pad = 4 * this.sc.L.S;
    return this.slots.findIndex((r) => x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad);
  }

  center(i: number): { x: number; y: number } { const r = this.slots[i]; return { x: r.x + r.w / 2, y: r.y + r.h / 2 }; }

  update(): void {
    const sc = this.sc; const run = sc.run; const S = sc.L.S;
    this.root.setVisible(!!run);
    if (!run) return;
    if (this.slots.length !== run.bench.length) this.layout();
    const sig = run.bench.map((u) => (u ? `${u.uid}:${u.def.id}:${u.rarity}:${u.stars}:${this.hidden.has(u.uid) ? 'h' : ''}` : '-')).join('|') + `#${this.highlight}#${sc.dragUid}`;
    if (sig === this.sig) return;
    this.sig = sig;
    const g = this.bg; g.clear();
    const { bench } = sc.L;
    roundRect(g, bench.x + 4 * S, bench.y + 2 * S, bench.w - 8 * S, bench.h - 4 * S, 14 * S, 0x1a1030, 0.72, 0x000000, 2 * S, 0.5);
    this.slots.forEach((r, i) => {
      const hl = i === this.highlight;
      roundRect(g, r.x, r.y, r.w, r.h, 10 * S, hl ? 0x3d6a3d : 0x2a1f45, hl ? 0.95 : 0.85, hl ? 0x8dff8d : 0x4a3a70, 2 * S);
    });
    for (const c of this.cards) c?.destroy();
    this.cards = run.bench.map((u, i) => {
      if (!u || this.hidden.has(u.uid)) return null;
      const c = unitCard(sc, u, this.size, S);
      const p = this.center(i);
      c.setPosition(p.x, p.y);
      if (u.uid === sc.dragUid) c.setAlpha(0.3);
      this.root.add(c);
      return c;
    });
  }

  popSlot(i: number): void {
    const c = this.cards[i];
    if (!c) return;
    c.setScale(1.35);
    this.sc.tweens.add({ targets: c, scale: 1, duration: 260, ease: 'Back.easeOut' });
  }

  reveal(u: Unit): void {
    this.hidden.delete(u.uid);
    this.sig = '';
    this.update();
    const i = this.sc.run?.bench.indexOf(u) ?? -1;
    if (i >= 0) this.popSlot(i);
  }
}
