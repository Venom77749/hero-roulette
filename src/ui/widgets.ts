import Phaser from 'phaser';

export const FONT = '"Tiny5", "Trebuchet MS", sans-serif';

export function txt(scene: Phaser.Scene, x: number, y: number, s: string, size: number, color = '#ffffff', bold = true, stroke = '#1b0f2e'): Phaser.GameObjects.Text {
  const t = scene.add.text(x, y, s, {
    fontFamily: FONT, fontSize: `${Math.max(8, Math.round(size))}px`, color, fontStyle: '400',
    stroke, strokeThickness: Math.max(2, Math.round(size * 0.2)), align: 'center',
  });
  t.setOrigin(0.5);
  t.setShadow(0, Math.max(1, Math.round(size * 0.08)), 'rgba(0,0,0,0.45)', 0, true, true);
  return t;
}

export function roundRect(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, r: number, fill: number, alpha = 1, border?: number, bw = 2, borderAlpha = 1): void {
  r = Math.min(r, w / 2, h / 2);
  g.fillStyle(fill, alpha);
  g.fillRoundedRect(x, y, w, h, r);
  if (border !== undefined) { g.lineStyle(bw, border, borderAlpha); g.strokeRoundedRect(x, y, w, h, r); }
}

/** chunky "3D" panel: dark edge below, body, top highlight */
export function bevel(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, r: number, body: number, edge: number, S: number, hi = 0xffffff): void {
  const d = Math.max(2, 4 * S);
  roundRect(g, x, y + d, w, h - d, r, edge, 1);
  roundRect(g, x, y, w, h - d, r, body, 1);
  g.fillStyle(hi, 0.18);
  g.fillRoundedRect(x + 3 * S, y + 3 * S, w - 6 * S, Math.max(2, (h - d) * 0.38), Math.max(1, r - 3 * S));
  g.lineStyle(Math.max(1.5, 2 * S), 0x140b24, 0.9);
  g.strokeRoundedRect(x, y, w, h, r);
}

export function darken(c: number, f: number): number {
  const r = (c >> 16) & 255; const g = (c >> 8) & 255; const b = c & 255;
  return (Math.round(r * f) << 16) | (Math.round(g * f) << 8) | Math.round(b * f);
}

export class Button extends Phaser.GameObjects.Container {
  bg: Phaser.GameObjects.Graphics;
  label: Phaser.GameObjects.Text;
  sub: Phaser.GameObjects.Text | null = null;
  icon: Phaser.GameObjects.Image | null = null;
  enabled = true;
  private color: number;
  private pressed = false;
  onClick: () => void = () => {};

  constructor(scene: Phaser.Scene, x: number, y: number, public bw: number, public bh: number, text: string, color: number, public S: number, fontSize?: number) {
    super(scene, x, y);
    this.color = color;
    this.bg = scene.add.graphics();
    this.label = txt(scene, 0, -2 * S, text, fontSize ?? Math.min(bh * 0.42, 26 * S));
    this.add([this.bg, this.label]);
    this.setSize(bw, bh);
    this.setInteractive({ useHandCursor: true });
    this.draw();
    this.on('pointerdown', () => { if (!this.enabled) return; this.pressed = true; this.setScale(0.94); });
    this.on('pointerout', () => { if (this.pressed) { this.pressed = false; this.setScale(1); } });
    this.on('pointerup', (p: Phaser.Input.Pointer) => {
      if (!this.pressed) return;
      if (p.getDistance() > 16 * this.S) { this.pressed = false; this.setScale(1); return; }
      this.pressed = false;
      this.setScale(1);
      if (this.enabled) this.onClick();
    });
    scene.add.existing(this);
  }

  setColor(c: number): this { this.color = c; this.draw(); return this; }
  setEnabled(on: boolean): this { this.enabled = on; this.setAlpha(on ? 1 : 0.55); return this; }
  setText(s: string): this { this.label.setText(s); return this; }
  setSub(s: string, size?: number): this {
    if (!this.sub) { this.sub = txt(this.scene, 0, this.bh * 0.22, s, size ?? this.bh * 0.26, '#fff6c8'); this.add(this.sub); this.label.y = -this.bh * 0.14; }
    this.sub.setText(s);
    return this;
  }
  setIcon(frame: string, texture = 'atlas', scale = 1): this {
    if (!this.icon) { this.icon = this.scene.add.image(0, 0, texture, frame); this.add(this.icon); }
    this.icon.setTexture(texture, frame).setScale(scale);
    return this;
  }
  draw(): void {
    const g = this.bg; const S = this.S;
    g.clear();
    bevel(g, -this.bw / 2, -this.bh / 2, this.bw, this.bh, Math.min(14 * S, this.bh / 2.4), this.color, darken(this.color, 0.55), S);
  }
}
