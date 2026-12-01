import Phaser from 'phaser';
import type { GameScene } from '../scenes/GameScene';
import type { Unit } from '../core/types';
import { Button, roundRect, txt, darken, FONT } from './widgets';
import { t, L } from '../i18n';
import { BOON_BY_ID } from '../data/boons';
import { UPGRADES } from '../data/meta';
import { UNITS, CLASS_NAMES, HYBRID_IDS, LEGEND_IDS, LEGEND_RECIPES, unitSprite } from '../data/units';
import { RARITY_COLORS, RARITY_CSS, RARITY_NAMES } from '../data/rarity';
import { save, persist, dailyAvailable, today } from '../save';
import { unitCard } from './Bench';

export class Modals {
  root: Phaser.GameObjects.Container | null = null;
  kind = '';
  private scrollers: { content: Phaser.GameObjects.Container; top: number; h: number; min: number; y: number; buttons: Button[] }[] = [];
  private dragY: number | null = null;

  constructor(private sc: GameScene) {
    sc.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!p.isDown || this.dragY === null || !this.scrollers.length) return;
      const dy = p.y - this.dragY; this.dragY = p.y;
      for (const s of this.scrollers) this.scrollTo(s, s.y + dy);
    });
    sc.input.on('pointerdown', (p: Phaser.Input.Pointer) => { this.dragY = p.y; });
    sc.input.on('pointerup', () => { this.dragY = null; });
    sc.input.on('wheel', (_p: unknown, _o: unknown, _dx: number, dy: number) => { for (const s of this.scrollers) this.scrollTo(s, s.y - dy); });
  }

  get open(): boolean { return !!this.root; }

  close(): void {
    this.root?.destroy();
    this.root = null; this.kind = ''; this.scrollers = [];
  }

  private frame(kind: string, w: number, h: number, title: string, dim = 0.7): { c: Phaser.GameObjects.Container; x: number; y: number; w: number; h: number } {
    this.close();
    const sc = this.sc; const { W, H, S } = sc.L;
    this.kind = kind;
    const c = sc.U(sc.add.container(0, 0).setDepth(800000));
    const shade = sc.add.rectangle(0, 0, W, H, 0x07040f, dim).setOrigin(0).setInteractive();
    c.add(shade);
    w = Math.min(w, W - 16 * S); h = Math.min(h, H - 16 * S);
    const x = (W - w) / 2; const y = (H - h) / 2;
    const g = sc.add.graphics();
    roundRect(g, x, y + 6 * S, w, h, 20 * S, 0x0b0616, 1);
    roundRect(g, x, y, w, h, 20 * S, 0x2a1748, 1, 0xffc84a, 3 * S);
    g.fillStyle(0xffffff, 0.05).fillRoundedRect(x + 8 * S, y + 8 * S, w - 16 * S, 46 * S, 14 * S);
    c.add(g);
    if (title) c.add(txt(sc, W / 2, y + 32 * S, title, 26 * S, '#ffe27a'));
    this.root = c;
    c.setAlpha(0);
    sc.tweens.add({ targets: c, alpha: 1, duration: 160 });
    return { c, x, y, w, h };
  }

  private scrollTo(s: { content: Phaser.GameObjects.Container; top: number; h: number; min: number; y: number; buttons: Button[] }, y: number): void {
    s.y = Phaser.Math.Clamp(y, s.min, 0);
    s.content.y = s.top + s.y;
    for (const b of s.buttons) {
      const by = s.content.y + b.y;
      const vis = by > s.top - 4 && by < s.top + s.h + 4;
      if (b.input) b.input.enabled = vis;
    }
  }

  private makeScroller(parent: Phaser.GameObjects.Container, x: number, top: number, w: number, h: number, contentH: number) {
    const sc = this.sc;
    const content = sc.add.container(0, top);
    const mg = sc.make.graphics({}, false);
    mg.fillStyle(0xffffff).fillRect(x, top, w, h);
    content.setMask(mg.createGeometryMask());
    parent.add(content);
    const s = { content, top, h, min: Math.min(0, h - contentH), y: 0, buttons: [] as Button[] };
    this.scrollers.push(s);
    return s;
  }

  // ================================================================ start menu
  startMenu(onPlay: () => void, onCamp: () => void): void {
    const sc = this.sc; const { W, H, S } = sc.L;
    this.close();
    this.kind = 'start';
    const c = sc.U(sc.add.container(0, 0).setDepth(800000));
    this.root = c;
    const shade = sc.add.graphics();
    shade.fillStyle(0x07040f, 0.35).fillRect(0, 0, W, H);
    c.add(shade);
    const ty = H * 0.2;
    const title = txt(sc, W / 2, ty, t('title'), Math.min(58 * S, W / 9), '#ffd23a', true, '#5a1a00');
    title.setStroke('#5a1a00', 12 * S);
    const sub = txt(sc, W / 2, ty + 48 * S, t('subtitle'), 22 * S, '#ffffff');
    c.add([title, sub]);
    sc.tweens.add({ targets: title, scale: { from: 1, to: 1.05 }, yoyo: true, repeat: -1, duration: 900, ease: 'Sine.easeInOut' });
    const play = new Button(sc, W / 2, H * 0.62, 260 * S, 74 * S, t('play'), 0xff8a1a, S, 34 * S);
    play.onClick = () => { sc.audio.click(); onPlay(); };
    sc.tweens.add({ targets: play, scale: { from: 1, to: 1.06 }, yoyo: true, repeat: -1, duration: 600, ease: 'Sine.easeInOut' });
    const camp = new Button(sc, W / 2, H * 0.62 + 90 * S, 220 * S, 56 * S, t('camp'), 0x5a4ad8, S, 24 * S);
    camp.onClick = () => { sc.audio.click(); onCamp(); };
    c.add([play, camp]);
    if (dailyAvailable()) {
      const dot = sc.add.circle(W / 2 + 100 * S, H * 0.62 + 70 * S, 9 * S, 0xff3d3d).setStrokeStyle(2 * S, 0xffffff);
      c.add(dot);
      sc.tweens.add({ targets: dot, scale: 1.3, yoyo: true, repeat: -1, duration: 400 });
    }
    const info = txt(sc, W / 2, H * 0.62 + 150 * S, `${t('best')}: ${save.best}   🔥 ${t('embers')}: ${save.embers}`, 17 * S, '#ffe9b0', false);
    c.add(info);
    const snd = new Button(sc, W - 40 * S, 40 * S, 52 * S, 48 * S, save.sound ? '🔊' : '🔇', 0x3a2a5a, S, 22 * S);
    snd.onClick = () => { save.sound = !save.sound; save.music = save.sound; sc.applyAudioSettings(); persist(); snd.setText(save.sound ? '🔊' : '🔇'); };
    c.add(snd);
  }

  // ================================================================ boons
  boonChoice(options: string[], onPick: (id: string) => void): void {
    const sc = this.sc; const { S, portrait } = sc.L;
    const n = options.length;
    const cols = portrait ? 1 : Math.min(n, 4);
    const cardW = portrait ? 330 * S : 200 * S; const cardH = portrait ? 92 * S : 230 * S;
    const rows = Math.ceil(n / cols);
    const w = cols * cardW + (cols + 1) * 14 * S;
    const h = 120 * S + rows * cardH + (rows - 1) * 12 * S + 20 * S;
    const f = this.frame('boon', w, h, t('chooseBoon'), 0.55);
    f.c.add(txt(sc, f.x + f.w / 2, f.y + 62 * S, t('chooseOne'), 15 * S, '#d8c8ff', false));
    options.forEach((id, i) => {
      const b = BOON_BY_ID[id];
      const col = i % cols; const row = Math.floor(i / cols);
      const cx = f.x + 14 * S + col * (cardW + 14 * S) + cardW / 2;
      const cy = f.y + 90 * S + row * (cardH + 12 * S) + cardH / 2;
      const card = sc.add.container(cx, cy);
      const g = sc.add.graphics();
      roundRect(g, -cardW / 2, -cardH / 2 + 4 * S, cardW, cardH, 14 * S, darken(b.color, 0.25), 1);
      roundRect(g, -cardW / 2, -cardH / 2, cardW, cardH, 14 * S, darken(b.color, 0.45), 1, b.color, 3 * S);
      card.add(g);
      const lvl = sc.run?.boons[id] || 0;
      if (portrait) {
        card.add(sc.add.image(-cardW / 2 + 40 * S, 0, 'atlas', b.icon).setScale(3.2 * S));
        card.add(txt(sc, 22 * S, -20 * S, L(b.name), 19 * S, '#ffffff'));
        card.add(txt(sc, 22 * S, 10 * S, L(b.desc), 13 * S, '#ffeec0', false).setWordWrapWidth(cardW - 100 * S));
        if (lvl) card.add(txt(sc, cardW / 2 - 24 * S, -cardH / 2 + 14 * S, `${t('level')}${lvl + 1}`, 12 * S, '#ffe27a'));
      } else {
        card.add(sc.add.image(0, -cardH / 2 + 56 * S, 'atlas', b.icon).setScale(4 * S));
        card.add(txt(sc, 0, 10 * S, L(b.name), 19 * S, '#ffffff').setWordWrapWidth(cardW - 16 * S));
        card.add(txt(sc, 0, 56 * S, L(b.desc), 14 * S, '#ffeec0', false).setWordWrapWidth(cardW - 20 * S));
        if (lvl) card.add(txt(sc, 0, cardH / 2 - 18 * S, `${t('level')}${lvl + 1}`, 13 * S, '#ffe27a'));
      }
      card.setSize(cardW, cardH).setInteractive({ useHandCursor: true });
      card.on('pointerover', () => card.setScale(1.04));
      card.on('pointerout', () => card.setScale(1));
      card.on('pointerup', () => {
        sc.audio.fanfare();
        sc.confetti(cx, cy, b.color, 40);
        this.close();
        onPick(id);
      });
      card.setScale(0.6).setAlpha(0);
      sc.tweens.add({ targets: card, scale: 1, alpha: 1, delay: 120 + i * 110, duration: 260, ease: 'Back.easeOut' });
      f.c.add(card);
    });
  }

  // ================================================================ golden spin
  goldenPick(options: { defId: string; rarity: number }[], onPick: (o: { defId: string; rarity: number }) => void): void {
    const sc = this.sc; const { S } = sc.L;
    const size = 96 * S;
    const w = options.length * (size + 24 * S) + 40 * S; const h = size + 190 * S;
    const f = this.frame('golden', w, h, t('goldenSpin'), 0.6);
    f.c.add(txt(sc, f.x + f.w / 2, f.y + 62 * S, t('pickHero'), 15 * S, '#ffe9b0', false));
    options.forEach((o, i) => {
      const cx = f.x + 20 * S + (size + 24 * S) * i + size / 2 + 12 * S;
      const cy = f.y + 80 * S + size / 2 + 10 * S;
      const u = { def: UNITS[o.defId], rarity: o.rarity, stars: 1 };
      const card = unitCard(sc, u, size, S);
      card.setPosition(cx, cy);
      card.add(txt(sc, 0, size / 2 + 16 * S, L(RARITY_NAMES[o.rarity]), 13 * S, RARITY_CSS[o.rarity]));
      card.add(txt(sc, 0, size / 2 + 34 * S, L(CLASS_NAMES[o.defId as keyof typeof CLASS_NAMES]), 14 * S, '#ffffff'));
      card.setSize(size, size).setInteractive({ useHandCursor: true });
      card.on('pointerup', () => { this.close(); onPick(o); });
      card.setScale(0.5); sc.tweens.add({ targets: card, scale: 1, duration: 300, delay: i * 120, ease: 'Back.easeOut' });
      f.c.add(card);
    });
  }

  // ================================================================ results
  results(data: { nights: number; kills: number; embers: number; best: number; newBest: boolean; canRevive: boolean; discoveries: string[] },
    cb: { revive: () => void; double: () => void; camp: () => void; again: () => void }): void {
    const sc = this.sc; const { S } = sc.L;
    const f = this.frame('results', 380 * S, 470 * S, t('campFell'), 0.75);
    const cx = f.x + f.w / 2;
    let y = f.y + 80 * S;
    const line = (label: string, val: string, color = '#ffffff') => {
      f.c.add(txt(sc, f.x + 30 * S, y, label, 17 * S, '#d8c8ff', false).setOrigin(0, 0.5));
      f.c.add(txt(sc, f.x + f.w - 30 * S, y, val, 20 * S, color).setOrigin(1, 0.5));
      y += 34 * S;
    };
    line(t('nightsSurvived'), `${data.nights}`, '#ffe27a');
    line(t('kills'), `${data.kills}`);
    line(t('best'), `${data.best}${data.newBest ? ' ★' : ''}`, data.newBest ? '#7dff7a' : '#ffffff');
    if (data.discoveries.length) line(t('hybrids'), `+${data.discoveries.length}`, '#c69bff');
    const emb = txt(sc, cx, y + 16 * S, `+0 🔥`, 34 * S, '#ff9a3a');
    f.c.add(emb);
    const counter = { v: 0 };
    sc.tweens.add({ targets: counter, v: data.embers, duration: 1200, ease: 'Cubic.easeOut', onUpdate: (tw) => { if (!emb.active) { tw.stop(); return; } emb.setText(`+${Math.round(counter.v)} 🔥`); sc.audio.tick(1.5); } });
    y += 70 * S;
    const bw = f.w - 60 * S;
    if (data.canRevive) {
      const rv = new Button(sc, cx, y, bw, 52 * S, `▶ ${t('revive')}`, 0x3fbf5f, S, 22 * S);
      rv.onClick = () => { this.close(); cb.revive(); };
      f.c.add(rv); y += 60 * S;
    }
    const dbl = new Button(sc, cx, y, bw, 48 * S, `▶ ${t('double')}`, 0x8a4ad8, S, 20 * S);
    dbl.onClick = () => { dbl.setEnabled(false); dbl.onClick = () => {}; cb.double(); emb.setText(`+${data.embers * 2} 🔥`); };
    f.c.add(dbl); y += 58 * S;
    const half = (bw - 12 * S) / 2;
    const camp = new Button(sc, cx - half / 2 - 6 * S, y, half, 50 * S, t('camp'), 0x5a4ad8, S, 19 * S);
    camp.onClick = () => { this.close(); cb.camp(); };
    const again = new Button(sc, cx + half / 2 + 6 * S, y, half, 50 * S, t('again'), 0xff8a1a, S, 19 * S);
    again.onClick = () => { this.close(); cb.again(); };
    f.c.add([camp, again]);
  }

  // ================================================================ camp / meta
  camp(onClose: () => void, tab: 'up' | 'codex' | 'credits' = 'up'): void {
    const sc = this.sc; const { S, W, H } = sc.L;
    const f = this.frame('camp', 560 * S, H - 30 * S, '', 0.8);
    const cx = f.x + f.w / 2;
    // header: embers
    const emb = txt(sc, cx, f.y + 30 * S, `🔥 ${save.embers}`, 26 * S, '#ff9a3a');
    f.c.add(emb);
    const close = new Button(sc, f.x + f.w - 30 * S, f.y + 30 * S, 44 * S, 40 * S, '✕', 0x8a2a3a, S, 20 * S);
    close.onClick = () => { this.close(); onClose(); };
    f.c.add(close);
    // tabs
    const tabs: [typeof tab, string][] = [['up', t('upgrades').split(' ')[0]], ['codex', t('codex')], ['credits', t('credits')]];
    const tw = (f.w - 40 * S) / 3;
    tabs.forEach(([k, label], i) => {
      const b = new Button(sc, f.x + 20 * S + tw * i + tw / 2, f.y + 78 * S, tw - 8 * S, 40 * S, label, k === tab ? 0xff8a1a : 0x3a2a5a, S, 15 * S);
      b.onClick = () => { sc.audio.play('page', 0.5); this.camp(onClose, k); };
      f.c.add(b);
    });
    const top = f.y + 108 * S; const listH = f.y + f.h - 16 * S - top;
    if (tab === 'up') this.campUpgrades(f, top, listH, emb, onClose);
    else if (tab === 'codex') this.codex(f, top, listH);
    else {
      const ct = txt(sc, cx, top + 20 * S, t('creditsText'), 15 * S, '#ffffff', false).setOrigin(0.5, 0).setWordWrapWidth(f.w - 40 * S).setLineSpacing(6 * S);
      f.c.add(ct);
    }
    void W;
  }

  private campUpgrades(f: { c: Phaser.GameObjects.Container; x: number; y: number; w: number; h: number }, top: number, listH: number, emb: Phaser.GameObjects.Text, onClose: () => void): void {
    const sc = this.sc; const { S } = sc.L;
    const rowH = 64 * S; const gap = 8 * S;
    const items = UPGRADES.filter((u) => !(u.max === 1 && (save.upgrades[u.id] || 0) >= 1 && u.id.startsWith('unlock')) || true);
    const dailyH = 70 * S;
    const contentH = dailyH + items.length * (rowH + gap) + 10 * S;
    const s = this.makeScroller(f.c, f.x, top, f.w, listH, contentH);
    const x0 = f.x + 14 * S; const w = f.w - 28 * S;
    // daily chest
    {
      const g = sc.add.graphics();
      roundRect(g, x0, 0, w, dailyH - 8 * S, 12 * S, 0x4a2a10, 1, 0xffc84a, 2 * S);
      s.content.add(g);
      s.content.add(sc.add.image(x0 + 34 * S, (dailyH - 8 * S) / 2, 'atlas', 'chest').setScale(3 * S));
      s.content.add(txt(sc, x0 + 64 * S, (dailyH - 8 * S) / 2, t('dailyChest'), 15 * S, '#ffe27a').setOrigin(0, 0.5).setWordWrapWidth(w - 200 * S));
      const avail = dailyAvailable();
      const b = new Button(sc, x0 + w - 64 * S, (dailyH - 8 * S) / 2, 112 * S, 42 * S, avail ? t('open') : t('tomorrow'), avail ? 0x3fbf5f : 0x555566, S, 16 * S);
      b.setEnabled(avail);
      b.onClick = () => {
        if (!dailyAvailable()) return;
        const amount = 20 + Math.floor(Math.random() * 21) + save.best * 2;
        save.embers += amount; save.daily = today(); persist(true);
        sc.audio.reveal(4); sc.confetti(b.x + f.x, top + s.y + b.y, 0xffc84a, 60);
        sc.toast(`+${amount} 🔥`, '#ff9a3a');
        this.camp(onClose, 'up');
      };
      s.content.add(b); s.buttons.push(b);
    }
    items.forEach((u, i) => {
      const y = dailyH + i * (rowH + gap);
      const lvl = save.upgrades[u.id] || 0;
      const maxed = lvl >= u.max;
      const cost = u.cost(lvl);
      const g = sc.add.graphics();
      roundRect(g, x0, y, w, rowH, 12 * S, maxed ? 0x1f3a24 : 0x22163a, 1, maxed ? 0x5ee35e : 0x5a4a8a, 2 * S);
      s.content.add(g);
      s.content.add(sc.add.image(x0 + 30 * S, y + rowH / 2, 'atlas', u.icon).setScale(2.4 * S));
      s.content.add(txt(sc, x0 + 58 * S, y + 18 * S, L(u.name), 15 * S, '#ffffff').setOrigin(0, 0.5));
      s.content.add(txt(sc, x0 + 58 * S, y + 42 * S, L(u.desc), 11 * S, '#cfc0f0', false).setOrigin(0, 0.5).setAlign('left').setWordWrapWidth(w - 58 * S - 118 * S).setLineSpacing(-2 * S));
      // level pips
      const pips = sc.add.graphics();
      const pw = Math.min(10 * S, 90 * S / u.max);
      for (let k = 0; k < u.max; k++) pips.fillStyle(k < lvl ? 0xffc84a : 0x000000, k < lvl ? 1 : 0.45).fillRect(x0 + w - 130 * S - (u.max - k) * (pw + 2 * S) + 2 * S, y + 6 * S, pw, 5 * S);
      s.content.add(pips);
      const b = new Button(sc, x0 + w - 56 * S, y + rowH / 2 + 3 * S, 96 * S, 42 * S, maxed ? t('maxed') : `🔥${cost}`, maxed ? 0x3a5a3a : save.embers >= cost ? 0xff8a1a : 0x6a5a7a, S, 16 * S);
      b.setEnabled(!maxed && save.embers >= cost);
      b.onClick = () => {
        const l = save.upgrades[u.id] || 0;
        const c = u.cost(l);
        if (l >= u.max || save.embers < c) { sc.audio.error(); return; }
        save.embers -= c; save.upgrades[u.id] = l + 1; persist(true);
        sc.audio.reveal(3);
        if (u.id.startsWith('unlock')) sc.toast(t('unlockedClass'), '#7dff7a');
        emb.setText(`🔥 ${save.embers}`);
        const keep = s.y;
        this.camp(onClose, 'up');
        const ns = this.scrollers[0]; if (ns) this.scrollTo(ns, keep);
      };
      s.content.add(b); s.buttons.push(b);
    });
    this.scrollTo(s, 0);
  }

  private codex(f: { c: Phaser.GameObjects.Container; x: number; y: number; w: number; h: number }, top: number, listH: number): void {
    const sc = this.sc; const { S } = sc.L;
    const ids = [...HYBRID_IDS, ...LEGEND_IDS];
    const cols = Math.max(2, Math.floor((f.w - 20 * S) / (120 * S)));
    const cw = (f.w - 20 * S) / cols; const ch = 128 * S;
    const rows = Math.ceil(ids.length / cols);
    const s = this.makeScroller(f.c, f.x, top, f.w, listH, rows * ch + 40 * S);
    const found = new Set(save.codex);
    s.content.add(txt(sc, f.x + f.w / 2, 14 * S, `${t('hybrids')} / ${t('legends')}: ${ids.filter((i) => found.has(i)).length}/${ids.length}`, 15 * S, '#ffe27a'));
    ids.forEach((id, i) => {
      const d = UNITS[id];
      const cx = f.x + 10 * S + (i % cols) * cw + cw / 2; const y = 34 * S + Math.floor(i / cols) * ch;
      const known = found.has(id);
      const g = sc.add.graphics();
      const col = d.kind === 'legend' ? RARITY_COLORS[4] : RARITY_COLORS[2];
      roundRect(g, cx - cw / 2 + 4 * S, y, cw - 8 * S, ch - 8 * S, 12 * S, known ? darken(col, 0.4) : 0x1a1030, 1, known ? col : 0x3a2a5a, 2 * S);
      s.content.add(g);
      const img = sc.add.image(cx, y + 36 * S, 'atlas', `${unitSprite(id, 0)}_0`).setScale(3.4 * S);
      if (!known) img.setTintFill(0x07040f);
      s.content.add(img);
      s.content.add(txt(sc, cx, y + 76 * S, known ? L(d.name) : t('unknown'), 13 * S, known ? '#ffffff' : '#7a6a9a').setWordWrapWidth(cw - 12 * S));
      let recipe = '';
      if (d.kind === 'hybrid') recipe = `${L(CLASS_NAMES[d.classes[0]])} + ${L(CLASS_NAMES[d.classes[1]])}`;
      else if (known) { const k = Object.entries(LEGEND_RECIPES).find(([, v]) => v === id)?.[0] || ''; recipe = k.split('+').map((h) => L(UNITS[h].name)).join(' + '); }
      else recipe = '??? + ???';
      s.content.add(txt(sc, cx, y + 100 * S, recipe, 10 * S, '#bfa8e8', false).setWordWrapWidth(cw - 12 * S));
    });
    this.scrollTo(s, 0);
  }

  // ================================================================ pause
  pause(cb: { resume: () => void; giveUp: () => void }): void {
    const sc = this.sc; const { S } = sc.L;
    const f = this.frame('pause', 340 * S, 330 * S, t('pause'), 0.7);
    const cx = f.x + f.w / 2;
    let y = f.y + 92 * S;
    const r = new Button(sc, cx, y, 260 * S, 54 * S, t('continue'), 0xff8a1a, S, 22 * S);
    r.onClick = () => { this.close(); cb.resume(); };
    y += 66 * S;
    const snd = new Button(sc, cx, y, 260 * S, 46 * S, `${t('sound')}: ${save.sound ? t('on') : t('off')}`, 0x3a5a8a, S, 18 * S);
    snd.onClick = () => { save.sound = !save.sound; sc.applyAudioSettings(); persist(); snd.setText(`${t('sound')}: ${save.sound ? t('on') : t('off')}`); };
    y += 56 * S;
    const mus = new Button(sc, cx, y, 260 * S, 46 * S, `${t('music')}: ${save.music ? t('on') : t('off')}`, 0x3a5a8a, S, 18 * S);
    mus.onClick = () => { save.music = !save.music; sc.applyAudioSettings(); persist(); mus.setText(`${t('music')}: ${save.music ? t('on') : t('off')}`); };
    y += 62 * S;
    const gu = new Button(sc, cx, y, 200 * S, 42 * S, t('giveUp'), 0x8a2a3a, S, 16 * S);
    gu.onClick = () => { this.close(); cb.giveUp(); };
    f.c.add([r, snd, mus, gu]);
  }

  // ================================================================ unit info (non-blocking)
  info: Phaser.GameObjects.Container | null = null;
  unitInfo(u: Unit): void {
    this.closeInfo();
    const sc = this.sc; const { S, W, field } = sc.L;
    const w = Math.min(W - 20 * S, 330 * S); const h = 150 * S;
    const x = (W - w) / 2; const y = field.y + 50 * S;
    const c = sc.U(sc.add.container(0, 0).setDepth(700000));
    const g = sc.add.graphics();
    roundRect(g, x, y, w, h, 14 * S, 0x1a1030, 0.95, RARITY_COLORS[u.rarity], 3 * S);
    c.add(g);
    c.add(sc.add.image(x + 40 * S, y + 50 * S, 'atlas', `${unitSprite(u.def.id, u.rarity)}_0`).setScale(4 * S));
    c.add(txt(sc, x + 80 * S, y + 22 * S, `${L(u.def.name)} ${'★'.repeat(u.stars)}`, 18 * S, '#ffffff').setOrigin(0, 0.5));
    c.add(txt(sc, x + 80 * S, y + 44 * S, `${L(RARITY_NAMES[u.rarity])} · ${u.def.classes.map((k) => L(CLASS_NAMES[k])).join(' / ')}`, 12 * S, RARITY_CSS[u.rarity], false).setOrigin(0, 0.5));
    const stats = `❤ ${Math.round(u.maxHp)}   ⚔ ${Math.round(u.atk)}   ⚡ ${u.aspd.toFixed(2)}   ◎ ${Math.round(u.range)}`;
    c.add(txt(sc, x + 80 * S, y + 68 * S, stats, 13 * S, '#ffe9b0', false).setOrigin(0, 0.5));
    c.add(sc.add.text(x + 16 * S, y + 92 * S, L(u.def.desc), { fontFamily: FONT, fontSize: `${Math.round(13 * S)}px`, color: '#d8c8ff', wordWrap: { width: w - 32 * S } }));
    if (sc.run) c.add(txt(sc, x + w - 60 * S, y + h - 18 * S, `${t('sell')}: ${sc.run.sellValue(u)}💰`, 11 * S, '#ffb0b0', false));
    this.info = c;
    c.setAlpha(0); sc.tweens.add({ targets: c, alpha: 1, duration: 120 });
    sc.time.delayedCall(3500, () => { if (this.info === c) this.closeInfo(); });
  }
  closeInfo(): void { this.info?.destroy(); this.info = null; }
}
