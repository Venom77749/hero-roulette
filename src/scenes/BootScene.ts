import Phaser from 'phaser';
import { loadSave } from '../save';
import { platform } from '../platform/yandex';
import { setLang } from '../i18n';

const SFX = ['coin', 'coin2', 'slash', 'slash2', 'chop', 'draw', 'draw2', 'block', 'block2', 'click', 'latch', 'page', 'open', 'cloth', 'creak', 'drop', 'step'];

export class BootScene extends Phaser.Scene {
  constructor() { super('boot'); }

  preload(): void {
    const bar = document.getElementById('bootbar');
    this.load.on('progress', (v: number) => { if (bar) bar.style.width = `${Math.round(v * 100)}%`; });
    this.load.atlas('atlas', 'assets/atlas.png', 'assets/atlas.json');
    this.load.image('grass', 'assets/grass.png');
    for (const k of SFX) this.load.audio(k, `assets/sfx/${k}.mp3`);
  }

  create(): void {
    this.makeTextures();
    this.makeAnims();
    const ready = this.registry.get('ready') as Promise<unknown>;
    void ready.then(async () => {
      setLang(platform.lang);
      await loadSave();
      document.getElementById('boot')?.remove();
      this.scene.start('game');
    });
  }

  private makeTextures(): void {
    const g = this.make.graphics({ x: 0, y: 0 }, false);
    g.fillStyle(0xffffff, 1).fillRect(0, 0, 4, 4);
    g.generateTexture('px', 4, 4); g.clear();
    // soft shadow ellipse
    for (let i = 8; i > 0; i--) { g.fillStyle(0x000000, 0.06 * (9 - i) / 8 + 0.02); g.fillEllipse(32, 12, 64 * i / 8, 24 * i / 8); }
    g.generateTexture('shadow', 64, 24); g.clear();
    // ring (rarity base)
    g.lineStyle(5, 0xffffff, 1).strokeEllipse(40, 16, 72, 26);
    g.generateTexture('ring', 80, 32); g.clear();
    g.fillStyle(0xffffff, 0.35).fillEllipse(40, 16, 72, 26);
    g.generateTexture('disc', 80, 32); g.clear();
    // coin
    g.fillStyle(0x8a4b00, 1).fillCircle(16, 16, 15);
    g.fillStyle(0xffc21a, 1).fillCircle(16, 15, 13);
    g.fillStyle(0xffe680, 1).fillCircle(13, 12, 6);
    g.fillStyle(0xd88c00, 1).fillRect(14, 9, 4, 13);
    g.generateTexture('coinp', 32, 32); g.clear();
    // ember (meta currency)
    g.fillStyle(0xff3d00, 1).fillTriangle(16, 2, 28, 26, 4, 26);
    g.fillStyle(0xffa000, 1).fillTriangle(16, 9, 24, 26, 8, 26);
    g.fillStyle(0xfff176, 1).fillTriangle(16, 16, 20, 26, 12, 26);
    g.generateTexture('ember', 32, 28); g.clear();
    // star
    const star = (cx: number, cy: number, r1: number, r2: number) => {
      const pts: Phaser.Types.Math.Vector2Like[] = [];
      for (let i = 0; i < 10; i++) { const r = i % 2 ? r2 : r1; const a = -Math.PI / 2 + (i * Math.PI) / 5; pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r }); }
      return pts;
    };
    g.fillStyle(0x6b3a00, 1).fillPoints(star(16, 17, 15, 7), true);
    g.fillStyle(0xffd21f, 1).fillPoints(star(16, 16, 13, 6), true);
    g.fillStyle(0xfff3a0, 1).fillPoints(star(14, 14, 5, 2.5), true);
    g.generateTexture('star', 32, 32); g.clear();
    // light ray wedge
    g.fillStyle(0xffffff, 1).fillTriangle(0, 0, 256, -24, 256, 24);
    g.generateTexture('ray', 256, 1); g.clear();
    g.destroy();

    // radial gradients via canvas
    const radial = (key: string, size: number, stops: [number, string][]) => {
      const tex = this.textures.createCanvas(key, size, size)!;
      const ctx = tex.getContext();
      const gr = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
      for (const [o, c] of stops) gr.addColorStop(o, c);
      ctx.fillStyle = gr; ctx.fillRect(0, 0, size, size);
      tex.refresh();
      tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
    };
    radial('light', 256, [[0, 'rgba(255,255,255,1)'], [0.45, 'rgba(255,255,255,0.75)'], [1, 'rgba(255,255,255,0)']]);
    radial('soft', 64, [[0, 'rgba(255,255,255,1)'], [0.35, 'rgba(255,255,255,0.6)'], [1, 'rgba(255,255,255,0)']]);
    radial('vignette', 256, [[0, 'rgba(0,0,0,0)'], [0.6, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.55)']]);
    // rays texture
    const rt = this.textures.createCanvas('rays', 512, 512)!;
    const c = rt.getContext();
    c.translate(256, 256);
    for (let i = 0; i < 16; i++) {
      const gr = c.createLinearGradient(0, 0, 256, 0);
      gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = gr;
      c.beginPath(); c.moveTo(0, 0); c.lineTo(256, -26); c.lineTo(256, 26); c.closePath(); c.fill();
      c.rotate((Math.PI * 2) / 16);
    }
    rt.refresh(); rt.setFilter(Phaser.Textures.FilterMode.LINEAR);
    this.textures.get('ray').setFilter(Phaser.Textures.FilterMode.LINEAR);
  }

  private makeAnims(): void {
    const seq = (key: string, n: number, fps: number, repeat = 0) => {
      this.anims.create({ key, frames: Array.from({ length: n }, (_, i) => ({ key: 'atlas', frame: `${key}_${i}` })), frameRate: fps, repeat });
    };
    seq('burst', 11, 26); seq('blast', 18, 30); seq('magic', 10, 24); seq('magic2', 10, 24);
    seq('green', 10, 24); seq('sparks', 12, 28); seq('glow', 10, 22); seq('campfire', 17, 20);
    this.anims.create({ key: 'fire_loop', frames: [{ key: 'atlas', frame: 'fire_0' }, { key: 'atlas', frame: 'fire_1' }], frameRate: 6, repeat: -1 });
  }
}
