import Phaser from 'phaser';

/** Sound effects (Kenney samples + procedural WebAudio synth) and a tiny procedural music sequencer. */
export class Audio {
  ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private last: Record<string, number> = {};
  sfxOn = true;
  musicOn = true;
  private musicTimer: number | null = null;
  private nextNoteT = 0;
  private step = 0;
  mood: 'day' | 'night' | 'boss' | 'menu' = 'menu';
  private crackle: AudioBufferSourceNode | null = null;
  private crackleGain: GainNode | null = null;

  constructor(private scene: Phaser.Scene) {
    const sm = scene.sound as Phaser.Sound.WebAudioSoundManager;
    if (sm && (sm as unknown as { context?: AudioContext }).context) {
      this.ctx = sm.context;
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.9;
      this.master.connect(this.ctx.destination);
      this.sfxBus = this.ctx.createGain(); this.sfxBus.gain.value = 0.55; this.sfxBus.connect(this.master);
      this.musicBus = this.ctx.createGain(); this.musicBus.gain.value = 0.16; this.musicBus.connect(this.master);
      const len = this.ctx.sampleRate;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
  }

  setSfx(on: boolean): void { this.sfxOn = on; this.scene.sound.mute = !on && !this.musicOn; if (this.sfxBus) this.sfxBus.gain.value = on ? 0.55 : 0; if (this.crackleGain) this.crackleGain.gain.value = on ? 0.05 : 0; }
  setMusic(on: boolean): void { this.musicOn = on; if (this.musicBus) this.musicBus.gain.value = on ? 0.16 : 0; }

  suspend(): void { void this.ctx?.suspend(); this.scene.sound.pauseAll(); }
  resume(): void { void this.ctx?.resume(); this.scene.sound.resumeAll(); }

  private throttle(key: string, ms: number): boolean {
    const now = performance.now();
    if ((this.last[key] || 0) + ms > now) return false;
    this.last[key] = now;
    return true;
  }

  /** sample playback */
  play(key: string, vol = 0.5, rate = 1, throttleMs = 40): void {
    if (!this.sfxOn || !this.throttle(key, throttleMs)) return;
    if (!this.scene.cache.audio.exists(key)) return;
    this.scene.sound.play(key, { volume: vol, rate: rate * (0.94 + Math.random() * 0.12) });
  }

  // ------------------------------------------------------------- synth primitives
  private tone(freq: number, dur: number, type: OscillatorType, vol: number, when = 0, slideTo?: number, bus?: GainNode | null): void {
    if (!this.ctx || !this.sfxBus) return;
    const t = this.ctx.currentTime + when;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(bus || this.sfxBus);
    o.start(t); o.stop(t + dur + 0.02);
  }

  private noise(dur: number, vol: number, filterFreq: number, when = 0, type: BiquadFilterType = 'lowpass', bus?: GainNode | null): void {
    if (!this.ctx || !this.sfxBus || !this.noiseBuf) return;
    const t = this.ctx.currentTime + when;
    const s = this.ctx.createBufferSource();
    s.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter(); f.type = type; f.frequency.value = filterFreq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(bus || this.sfxBus);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
  }

  // ------------------------------------------------------------- game sounds
  tick(pitch = 1): void { if (this.sfxOn && this.throttle('tick', 25)) this.tone(900 * pitch, 0.04, 'square', 0.12); }
  coin(n = 0): void { if (this.sfxOn && this.throttle('coinS', 45)) { const f = 1046 * Math.pow(2, Math.min(n, 14) / 24); this.tone(f, 0.08, 'square', 0.07); this.tone(f * 1.5, 0.12, 'square', 0.06, 0.05); } }
  hit(): void { if (this.sfxOn && this.throttle('hit', 50)) { this.noise(0.07, 0.25, 1400); this.tone(160, 0.08, 'triangle', 0.18, 0, 60); } }
  shoot(kind: string): void {
    if (!this.sfxOn || !this.throttle('shoot' + kind, 70)) return;
    if (kind === 'arrow') { this.noise(0.06, 0.12, 3000, 0, 'highpass'); this.tone(700, 0.06, 'triangle', 0.06, 0, 300); }
    else if (kind === 'fire') { this.noise(0.18, 0.16, 700); this.tone(220, 0.15, 'sawtooth', 0.04, 0, 90); }
    else if (kind === 'holy') this.tone(1320, 0.18, 'sine', 0.05, 0, 1760);
    else if (kind === 'ice') { this.tone(1600, 0.12, 'sine', 0.05, 0, 900); this.noise(0.08, 0.06, 5000, 0, 'highpass'); }
    else this.tone(500, 0.12, 'triangle', 0.06, 0, 1000);
  }
  boom(big = false): void { if (this.sfxOn && this.throttle('boom', 70)) { this.noise(big ? 0.6 : 0.3, big ? 0.5 : 0.3, big ? 500 : 900); this.tone(big ? 90 : 140, big ? 0.5 : 0.25, 'sine', 0.35, 0, 35); } }
  kill(): void { if (this.sfxOn && this.throttle('kill', 40)) { this.tone(330, 0.1, 'square', 0.05, 0, 110); this.noise(0.1, 0.12, 2000); } }
  heal(): void { if (this.sfxOn && this.throttle('heal', 120)) { this.tone(880, 0.15, 'sine', 0.05); this.tone(1320, 0.2, 'sine', 0.04, 0.06); } }
  fireHurt(): void { if (this.sfxOn && this.throttle('fireHurt', 220)) { this.noise(0.2, 0.2, 400); this.tone(110, 0.2, 'sawtooth', 0.08, 0, 60); } }
  whoosh(): void { if (this.sfxOn && this.throttle('whoosh', 60)) this.noise(0.25, 0.18, 1200, 0, 'bandpass'); }
  click(): void { this.play('click', 0.45, 1.2, 30); }
  error(): void { if (this.sfxOn && this.throttle('err', 150)) { this.tone(200, 0.12, 'square', 0.08); this.tone(150, 0.16, 'square', 0.08, 0.1); } }
  reveal(rarity: number): void {
    if (!this.sfxOn) return;
    const base = 523.25;
    const notes = [0, 4, 7, 12, 16, 19, 24].slice(0, 2 + rarity);
    notes.forEach((n, i) => this.tone(base * Math.pow(2, n / 12), 0.25 + rarity * 0.05, rarity >= 3 ? 'square' : 'triangle', 0.08, i * 0.06));
    if (rarity >= 3) { this.noise(0.8, 0.15, 6000, 0.1, 'highpass'); this.tone(base * 4, 0.9, 'sine', 0.06, notes.length * 0.06); }
    if (rarity >= 4) { [0, 4, 7, 12].forEach((n, i) => this.tone(base * 2 * Math.pow(2, n / 12), 0.6, 'sawtooth', 0.04, 0.45 + i * 0.08)); }
  }
  merge(kind: string): void {
    if (!this.sfxOn) return;
    this.whoosh();
    const seq = kind === 'legend' ? [0, 3, 7, 10, 12, 15, 19, 24] : kind === 'hybrid' ? [0, 4, 7, 11, 14] : [0, 7, 12];
    seq.forEach((n, i) => this.tone(392 * Math.pow(2, n / 12), 0.22, 'square', 0.07, 0.12 + i * 0.07));
    this.boom(kind === 'legend');
  }
  fanfare(): void { if (!this.sfxOn) return; [0, 4, 7, 12].forEach((n, i) => this.tone(523 * Math.pow(2, n / 12), 0.3, 'square', 0.07, i * 0.1)); }
  gong(): void { if (!this.sfxOn) return; this.tone(110, 1.6, 'sine', 0.3, 0, 100); this.tone(165, 1.4, 'triangle', 0.1); this.noise(1.2, 0.1, 300); }
  bossRoar(): void { if (!this.sfxOn) return; this.tone(80, 1.2, 'sawtooth', 0.15, 0, 40); this.noise(1.0, 0.3, 300); }
  gameOver(): void { if (!this.sfxOn) return; [12, 7, 3, 0].forEach((n, i) => this.tone(262 * Math.pow(2, n / 12), 0.5, 'triangle', 0.1, i * 0.22)); }

  // ------------------------------------------------------------- campfire crackle
  startCrackle(): void {
    if (!this.ctx || !this.noiseBuf || this.crackle) return;
    const len = this.ctx.sampleRate * 2;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() < 0.0015 ? (Math.random() * 2 - 1) : 0) + (Math.random() * 2 - 1) * 0.04;
    const s = this.ctx.createBufferSource(); s.buffer = buf; s.loop = true;
    const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2500;
    const g = this.ctx.createGain(); g.gain.value = this.sfxOn ? 0.05 : 0;
    s.connect(f); f.connect(g); g.connect(this.master!);
    s.start();
    this.crackle = s; this.crackleGain = g;
  }

  // ------------------------------------------------------------- music
  startMusic(): void {
    if (!this.ctx || this.musicTimer !== null) return;
    this.nextNoteT = this.ctx.currentTime + 0.1;
    this.musicTimer = window.setInterval(() => this.schedule(), 60);
  }

  private schedule(): void {
    if (!this.ctx || !this.musicBus) return;
    if (this.ctx.state !== 'running') return;
    const night = this.mood === 'night' || this.mood === 'boss';
    const bpm = this.mood === 'boss' ? 138 : night ? 112 : this.mood === 'menu' ? 92 : 118;
    const stepDur = 60 / bpm / 2; // eighth notes
    while (this.nextNoteT < this.ctx.currentTime + 0.15) {
      this.playStep(this.step, this.nextNoteT - this.ctx.currentTime, stepDur, night);
      this.nextNoteT += stepDur;
      this.step = (this.step + 1) % 64;
    }
  }

  private playStep(s: number, when: number, dur: number, night: boolean): void {
    const bus = this.musicBus;
    // chord progressions (semitones from root)
    const day = [[0, 4, 7], [5, 9, 12], [7, 11, 14], [9, 12, 16]];
    const nightP = [[0, 3, 7], [8, 12, 15], [5, 8, 12], [7, 11, 14]];
    const prog = night ? nightP : day;
    const root = night ? 110 : 130.81;
    const chord = prog[Math.floor(s / 16) % 4];
    const f = (semi: number, oct = 0) => root * Math.pow(2, (semi + oct * 12) / 12);
    // bass on quarter notes
    if (s % 4 === 0) this.tone(f(chord[0], -1), dur * 3.2, 'triangle', 0.5, when, undefined, bus);
    // arpeggio
    const arp = [0, 1, 2, 1, 2, 0, 1, 2];
    const melodyOn = this.mood !== 'menu' || s % 2 === 0;
    if (melodyOn) this.tone(f(chord[arp[s % 8]], 1), dur * 0.9, night ? 'sawtooth' : 'square', night ? 0.09 : 0.11, when, undefined, bus);
    // lead every bar
    if (s % 16 === 6 || s % 16 === 10) this.tone(f(chord[(s >> 2) % 3], 2), dur * 2.5, 'sine', 0.12, when, undefined, bus);
    // drums
    if (this.mood !== 'menu') {
      if (s % 8 === 0 || (night && s % 8 === 5)) { this.tone(120, 0.18, 'sine', 0.7, when, 40, bus); }
      if (s % 8 === 4) this.noise(0.12, 0.35, 2500, when, 'highpass', bus);
      if (s % 2 === 1) this.noise(0.03, 0.12, 8000, when, 'highpass', bus);
    }
  }
}
