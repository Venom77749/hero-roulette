import type { LStr } from '../i18n';

export interface UpgradeDef { id: string; name: LStr; desc: LStr; max: number; cost: (lvl: number) => number; icon: string }

export const UPGRADES: UpgradeDef[] = [
  { id: 'unlockRogue', name: { ru: 'Класс: Разбойник', en: 'Class: Rogue' }, desc: { ru: '+5 гибридов, классы в забеге случайны', en: '+5 hybrids, random run classes' }, max: 1, cost: () => 40, icon: 'dagger_icon' },
  { id: 'unlockShield', name: { ru: 'Класс: Щитоносец', en: 'Class: Shieldbearer' }, desc: { ru: '+5 гибридов, классы в забеге случайны', en: '+5 hybrids, random run classes' }, max: 1, cost: () => 70, icon: 'shield_icon' },
  { id: 'power', name: { ru: 'Закалка', en: 'Training' }, desc: { ru: '+6% здоровья и урона героям', en: '+6% hero health and damage' }, max: 10, cost: (l) => 20 + l * 18, icon: 'sword_icon' },
  { id: 'fireHp', name: { ru: 'Большой костёр', en: 'Bigger Fire' }, desc: { ru: '+20% HP костра', en: '+20% fire HP' }, max: 10, cost: (l) => 15 + l * 12, icon: 'fx_smallfire' },
  { id: 'startGold', name: { ru: 'Заначка', en: 'Stash' }, desc: { ru: '+10 стартового золота', en: '+10 starting gold' }, max: 5, cost: (l) => 20 + l * 15, icon: 'coin' },
  { id: 'luck', name: { ru: 'Удача', en: 'Luck' }, desc: { ru: '+1 к редкости в рулетке', en: '+1 roulette luck' }, max: 10, cost: (l) => 25 + l * 15, icon: 'proj_holy' },
  { id: 'discount', name: { ru: 'Торг', en: 'Haggle' }, desc: { ru: 'Прокрут дешевле на 6%', en: 'Spins 6% cheaper' }, max: 5, cost: (l) => 30 + l * 20, icon: 'coin' },
  { id: 'goldKill', name: { ru: 'Трофеи', en: 'Trophies' }, desc: { ru: '+10% золота с убийств', en: '+10% kill gold' }, max: 5, cost: (l) => 30 + l * 20, icon: 'skull' },
  { id: 'fireAura', name: { ru: 'Жар костра', en: 'Fire Heat' }, desc: { ru: 'Костёр обжигает врагов рядом', en: 'Fire burns nearby enemies' }, max: 5, cost: (l) => 35 + l * 25, icon: 'fx_smallfire' },
  { id: 'bench', name: { ru: 'Длинная скамья', en: 'Long Bench' }, desc: { ru: '+1 место на скамье', en: '+1 bench slot' }, max: 2, cost: (l) => 40 + l * 40, icon: 'book_icon' },
  { id: 'fieldCap', name: { ru: 'Знамя', en: 'Banner' }, desc: { ru: '+1 к лимиту отряда', en: '+1 squad limit' }, max: 3, cost: (l) => 60 + l * 60, icon: 'shield_icon' },
  { id: 'startUnit', name: { ru: 'Ветеран', en: 'Veteran' }, desc: { ru: 'Старт с редким (ур.2: эпическим) героем', en: 'Start with a rare (lv2: epic) hero' }, max: 2, cost: (l) => 50 + l * 70, icon: 'sword_icon' },
  { id: 'boonChoice', name: { ru: 'Мудрость', en: 'Wisdom' }, desc: { ru: '+1 вариант Дара рассвета', en: '+1 Gift of Dawn option' }, max: 1, cost: () => 120, icon: 'book_icon' },
];
export const UPGRADE_BY_ID: Record<string, UpgradeDef> = Object.fromEntries(UPGRADES.map((u) => [u.id, u]));

export interface MetaBonuses {
  fireHpMult: number; power: number; startGold: number; luck: number; discount: number; goldMult: number; fireAura: number;
  benchBonus: number; capBonus: number; startUnit: number; boonChoices: number; classes: string[];
}

export function metaBonuses(lv: Record<string, number>): MetaBonuses {
  const g = (k: string) => lv[k] || 0;
  const classes = ['warrior', 'archer', 'mage', 'priest'];
  if (g('unlockRogue')) classes.push('rogue');
  if (g('unlockShield')) classes.push('shield');
  return {
    fireHpMult: 1 + 0.2 * g('fireHp'), power: 1 + 0.06 * g('power'), startGold: 10 * g('startGold'), luck: g('luck'), discount: 0.06 * g('discount'),
    goldMult: 1 + 0.1 * g('goldKill'), fireAura: g('fireAura'), benchBonus: g('bench'), capBonus: g('fieldCap'),
    startUnit: g('startUnit'), boonChoices: 3 + g('boonChoice'), classes,
  };
}

export const SYNERGY: Record<string, { n: number; desc: LStr }[]> = {
  warrior: [{ n: 2, desc: { ru: 'Воины: HP +20%', en: 'Warriors: +20% HP' } }, { n: 4, desc: { ru: 'Воины: HP +40%, урон +20%', en: 'Warriors: +40% HP, +20% dmg' } }],
  archer: [{ n: 2, desc: { ru: 'Лучники: скорость +20%', en: 'Archers: +20% speed' } }, { n: 4, desc: { ru: 'Лучники: скорость +45%', en: 'Archers: +45% speed' } }],
  mage: [{ n: 2, desc: { ru: 'Маги: урон +20%', en: 'Mages: +20% dmg' } }, { n: 4, desc: { ru: 'Маги: урон +45%', en: 'Mages: +45% dmg' } }],
  priest: [{ n: 2, desc: { ru: 'Лечение +30%', en: 'Healing +30%' } }, { n: 4, desc: { ru: 'Лечение +60%, костёр регенерирует', en: 'Healing +60%, fire regenerates' } }],
  rogue: [{ n: 2, desc: { ru: 'Крит +12%', en: '+12% crit' } }, { n: 4, desc: { ru: 'Крит +28%', en: '+28% crit' } }],
  shield: [{ n: 2, desc: { ru: 'Весь отряд: -12% урона', en: 'Squad: -12% damage taken' } }, { n: 4, desc: { ru: 'Весь отряд: -25% урона', en: 'Squad: -25% damage taken' } }],
};
