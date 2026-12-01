import Phaser from 'phaser';
import type { GameScene } from '../scenes/GameScene';
import { txt } from './widgets';
import { t } from '../i18n';
import { save, persist } from '../save';

export class Tutorial {
  active = false;
  step = 0;
  private hand: Phaser.GameObjects.Text;
  private caption: Phaser.GameObjects.Text;
  private tt = 0;
  private doneT = 0;

  constructor(private sc: GameScene) {
    const S = sc.L.S;
    this.hand = sc.U(txt(sc, 0, 0, '👆', 44 * S, '#ffffff', false, '#000000').setDepth(750000).setVisible(false));
    this.caption = sc.U(txt(sc, 0, 0, '', 20 * S, '#ffffff').setDepth(750000).setVisible(false));
  }

  start(): void { this.active = true; this.step = 1; this.tt = 0; }

  onSpinResolved(): void { if (!this.active) return; if (this.step === 1) this.step = 2; else if (this.step === 3) this.step = 4; this.tt = 0; }
  onPlaced(): void { if (this.active && this.step === 2) { this.step = 3; this.tt = 0; } }
  onMerged(): void { if (this.active && this.step >= 1) { this.step = 5; this.doneT = 4; this.tt = 0; } }

  update(dt: number): void {
    const sc = this.sc; const S = sc.L.S;
    if (!this.active || !sc.run || sc.modals.open) { this.hand.setVisible(false); this.caption.setVisible(false); return; }
    this.tt += dt;
    const run = sc.run;
    const capY = sc.L.bench.y - 30 * S;
    this.caption.setPosition(sc.L.W / 2, capY).setFontSize(19 * S).setWordWrapWidth(sc.L.W - 30 * S).setVisible(true);
    this.hand.setFontSize(44 * S);
    const spinPos = () => { const b = sc.roulette.spinBtn; const m = b.parentContainer; return { x: (m?.x || 0) + b.x, y: (m?.y || 0) + b.y }; };
    if (this.step === 1 || this.step === 3) {
      if (sc.roulette.spinning) { this.hand.setVisible(false); return; }
      const p = spinPos();
      this.hand.setVisible(true).setPosition(p.x + 10 * S, p.y + 30 * S + Math.sin(this.tt * 6) * 8 * S);
      this.caption.setText(t('tut1'));
    } else if (this.step === 2 || this.step === 4) {
      const bi = run.bench.findIndex((u) => u && !sc.bench.hidden.has(u.uid));
      if (bi < 0) { this.hand.setVisible(false); return; }
      const from = sc.bench.center(bi);
      let to = sc.worldToScreen(0, 85);
      if (this.step === 4) {
        const fu = run.fieldUnits[0];
        if (fu) to = sc.worldToScreen(fu.x, fu.y - 20);
        this.caption.setText(t('tut3'));
      } else this.caption.setText(t('tut2'));
      const k = (this.tt % 1.8) / 1.4;
      const e = Phaser.Math.Easing.Cubic.InOut(Math.min(1, k));
      this.hand.setVisible(true).setPosition(from.x + (to.x - from.x) * e, from.y + (to.y - from.y) * e + 20 * S).setAlpha(k > 1 ? 0.3 : 1);
    } else if (this.step === 5) {
      this.hand.setVisible(false);
      this.caption.setText(t('tut4')).setColor('#ffe27a');
      this.doneT -= dt;
      if (this.doneT <= 0) this.finish();
    }
  }

  finish(): void {
    this.active = false;
    this.hand.setVisible(false); this.caption.setVisible(false);
    save.tutorial = true; persist();
  }

  relayout(): void { /* positions are computed every frame */ }
}
