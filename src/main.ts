import Phaser from 'phaser';
import '@fontsource/tiny5/400.css';
import { BootScene } from './scenes/BootScene';
import { GameScene } from './scenes/GameScene';
import { platform } from './platform/yandex';

export const DPR = Math.min(2, window.devicePixelRatio || 1);

function cssSize(): { w: number; h: number } {
  const vv = window.visualViewport;
  return { w: Math.max(320, Math.round(vv?.width || window.innerWidth)), h: Math.max(320, Math.round(vv?.height || window.innerHeight)) };
}

async function start(): Promise<void> {
  const sdk = platform.init();
  const fonts = Promise.race([
    document.fonts.load('400 20px "Tiny5"', 'Абв abc'),
    new Promise((r) => setTimeout(r, 2500)),
  ]);
  const { w, h } = cssSize();
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    backgroundColor: '#0d0b1a',
    scale: { mode: Phaser.Scale.NONE, width: Math.round(w * DPR), height: Math.round(h * DPR), zoom: 1 / DPR },
    render: { pixelArt: true, antialias: false, roundPixels: false, powerPreference: 'high-performance' },
    input: { activePointers: 2 },
    disableContextMenu: true,
    banner: false,
    fps: { target: 60 },
    scene: [BootScene, GameScene],
  });
  (window as unknown as { __game: Phaser.Game }).__game = game;
  game.registry.set('ready', Promise.all([sdk, fonts]));

  let t: number | null = null;
  const onResize = () => {
    if (t) clearTimeout(t);
    t = window.setTimeout(() => {
      const s = cssSize();
      game.scale.resize(Math.round(s.w * DPR), Math.round(s.h * DPR));
      game.scale.setZoom(1 / DPR);
      game.events.emit('relayout');
    }, 120);
  };
  window.addEventListener('resize', onResize);
  window.visualViewport?.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', onResize);
  document.addEventListener('visibilitychange', () => game.events.emit(document.hidden ? 'appHidden' : 'appVisible'));
  // block page gestures
  document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  window.addEventListener('wheel', (e) => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });
}

void start();
