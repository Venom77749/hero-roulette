/* Yandex Games SDK v2 wrapper with a local mock (dev / outside Yandex). */
/* eslint-disable @typescript-eslint/no-explicit-any */

type Listener = () => void;

export interface Platform {
  readonly isYandex: boolean;
  readonly lang: string;
  readonly isMobile: boolean;
  ready(): void;
  gameplayStart(): void;
  gameplayStop(): void;
  showFullscreen(): Promise<void>;
  showRewarded(): Promise<boolean>;
  loadData(): Promise<Record<string, unknown> | null>;
  saveData(data: Record<string, unknown>): Promise<void>;
  setLeaderboard(name: string, score: number): void;
  onPause(cb: Listener): void;
  onResume(cb: Listener): void;
}

const LS_KEY = 'hero_roulette_save_v1';

function detectMobile(): boolean {
  return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && Math.min(screen.width, screen.height) < 820);
}

class YandexPlatform implements Platform {
  isYandex = false;
  lang = (navigator.language || 'ru').slice(0, 2);
  isMobile = detectMobile();
  private ysdk: any = null;
  private player: any = null;
  private pauseCbs: Listener[] = [];
  private resumeCbs: Listener[] = [];
  private gameplayOn = false;
  private adOpen = false;

  async init(): Promise<void> {
    const w = window as any;
    if (typeof w.YaGames === 'undefined') return;
    try {
      this.ysdk = await Promise.race([
        w.YaGames.init(),
        new Promise((_, rej) => setTimeout(() => rej(new Error('sdk timeout')), 6000)),
      ]);
      this.isYandex = true;
      const l = this.ysdk?.environment?.i18n?.lang;
      if (l) this.lang = String(l);
      try {
        if (this.ysdk.deviceInfo) this.isMobile = this.ysdk.deviceInfo.isMobile() || this.ysdk.deviceInfo.isTablet();
      } catch { /* keep UA detection */ }
      this.ysdk.on?.('game_api_pause', () => this.pauseCbs.forEach((f) => f()));
      this.ysdk.on?.('game_api_resume', () => this.resumeCbs.forEach((f) => f()));
      try {
        this.player = await this.ysdk.getPlayer({ scopes: false });
      } catch { this.player = null; }
    } catch (e) {
      console.warn('[yandex] init failed, running offline', e);
      this.ysdk = null;
    }
  }

  ready(): void { this.ysdk?.features?.LoadingAPI?.ready?.(); }

  gameplayStart(): void {
    if (this.gameplayOn || this.adOpen) return;
    this.gameplayOn = true;
    this.ysdk?.features?.GameplayAPI?.start?.();
  }

  gameplayStop(): void {
    if (!this.gameplayOn) return;
    this.gameplayOn = false;
    this.ysdk?.features?.GameplayAPI?.stop?.();
  }

  private adPause(): void { this.adOpen = true; this.pauseCbs.forEach((f) => f()); }
  private adResume(): void { this.adOpen = false; this.resumeCbs.forEach((f) => f()); }

  showFullscreen(): Promise<void> {
    if (!this.ysdk) return Promise.resolve();
    return new Promise((resolve) => {
      let done = false;
      const finish = () => { if (done) return; done = true; if (this.adOpen) this.adResume(); resolve(); };
      try {
        this.ysdk.adv.showFullscreenAdv({ callbacks: {
          onOpen: () => this.adPause(),
          onClose: () => finish(),
          onError: () => finish(),
          onOffline: () => finish(),
        } });
      } catch { finish(); }
      setTimeout(finish, 90000);
    });
  }

  showRewarded(): Promise<boolean> {
    if (!this.ysdk) {
      // dev mock: pretend an ad played
      return new Promise((r) => setTimeout(() => r(true), 400));
    }
    return new Promise((resolve) => {
      let rewarded = false; let done = false;
      const finish = () => { if (done) return; done = true; if (this.adOpen) this.adResume(); resolve(rewarded); };
      try {
        this.ysdk.adv.showRewardedVideo({ callbacks: {
          onOpen: () => this.adPause(),
          onRewarded: () => { rewarded = true; },
          onClose: () => finish(),
          onError: () => finish(),
        } });
      } catch { finish(); }
    });
  }

  async loadData(): Promise<Record<string, unknown> | null> {
    let local: Record<string, unknown> | null = null;
    try { const s = localStorage.getItem(LS_KEY); if (s) local = JSON.parse(s); } catch { /* blocked storage */ }
    if (this.player) {
      try {
        const cloud = await this.player.getData();
        if (cloud && typeof cloud.save === 'string') {
          const parsed = JSON.parse(cloud.save);
          // prefer the most progressed save
          if (!local || (Number(parsed.stamp) || 0) >= (Number(local.stamp) || 0)) return parsed;
        }
      } catch { /* fall back to local */ }
    }
    return local;
  }

  async saveData(data: Record<string, unknown>): Promise<void> {
    const s = JSON.stringify(data);
    try { localStorage.setItem(LS_KEY, s); } catch { /* ignore */ }
    if (this.player) {
      try { await this.player.setData({ save: s }, false); } catch { /* ignore */ }
    }
  }

  setLeaderboard(name: string, score: number): void {
    if (!this.ysdk) return;
    try {
      if (this.ysdk.leaderboards?.setScore) { this.ysdk.leaderboards.setScore(name, score).catch(() => {}); return; }
      this.ysdk.getLeaderboards?.().then((lb: any) => lb.setLeaderboardScore(name, score)).catch(() => {});
    } catch { /* not authorized etc. */ }
  }

  onPause(cb: Listener): void { this.pauseCbs.push(cb); }
  onResume(cb: Listener): void { this.resumeCbs.push(cb); }
}

export const platform = new YandexPlatform();
