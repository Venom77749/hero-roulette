import type { LStr } from '../i18n';

export const RARITY_NAMES: LStr[] = [
  { ru: 'Обычный', en: 'Common', tr: 'Sıradan' },
  { ru: 'Необычный', en: 'Uncommon', tr: 'Nadir olmayan' },
  { ru: 'Редкий', en: 'Rare', tr: 'Nadir' },
  { ru: 'Эпический', en: 'Epic', tr: 'Destansı' },
  { ru: 'Легендарный', en: 'Legendary', tr: 'Efsanevi' },
  { ru: 'Мифический', en: 'Mythic', tr: 'Mitik' },
];
export const RARITY_COLORS = [0xb8c0cc, 0x5ee35e, 0x3fa9ff, 0xc65bff, 0xffb320, 0xff3d6e];
export const RARITY_CSS = ['#b8c0cc', '#5ee35e', '#3fa9ff', '#c65bff', '#ffb320', '#ff3d6e'];
/** base weights for the roulette (sum 1000) */
export const RARITY_WEIGHTS = [600, 250, 100, 40, 9, 1];
export const RARITY_MULT = [1, 1.3, 1.7, 2.3, 3.1, 4.3];
export const STAR_MULT = [1, 1, 1.8, 3.2];
export const SELL_VALUE = [4, 7, 12, 22, 40, 70];
export const PITY_SPINS = 30;
