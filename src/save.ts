import { platform } from './platform/yandex';

export interface SaveData {
  v: 1; stamp: number; embers: number; upgrades: Record<string, number>; codex: string[];
  best: number; runs: number; tutorial: boolean; daily: string; sound: boolean; music: boolean; secret: boolean; totalKills: number;
}

export const save: SaveData = {
  v: 1, stamp: 0, embers: 0, upgrades: {}, codex: [], best: 0, runs: 0, tutorial: false, daily: '', sound: true, music: true, secret: false, totalKills: 0,
};

export async function loadSave(): Promise<void> {
  const d = await platform.loadData();
  if (d && typeof d === 'object') Object.assign(save, d);
  if (!Array.isArray(save.codex)) save.codex = [];
  if (typeof save.upgrades !== 'object' || !save.upgrades) save.upgrades = {};
}

let pending: ReturnType<typeof setTimeout> | null = null;
export function persist(immediate = false): void {
  save.stamp = Date.now();
  const write = () => { pending = null; void platform.saveData(save as unknown as Record<string, unknown>); };
  if (pending) clearTimeout(pending);
  if (immediate) write(); else pending = setTimeout(write, 800);
}

export function today(): string { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; }
export function dailyAvailable(): boolean { return save.daily !== today(); }
