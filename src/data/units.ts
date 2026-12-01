import type { ClassId, UnitDef } from '../core/types';
import type { LStr } from '../i18n';

const M = 36; // melee range

type Partial2 = Omit<UnitDef, 'crit' | 'splash' | 'ab' | 'move' | 'leash'> & Partial<Pick<UnitDef, 'crit' | 'splash' | 'ab' | 'move' | 'leash'>>;
function def(d: Partial2): UnitDef {
  return { crit: 0.05, splash: 0, ab: {}, move: 90, leash: 0, ...d };
}

export const CLASS_NAMES: Record<ClassId, LStr> = {
  warrior: { ru: 'Воин', en: 'Warrior', tr: 'Savaşçı' },
  archer: { ru: 'Лучник', en: 'Archer', tr: 'Okçu' },
  mage: { ru: 'Маг', en: 'Mage', tr: 'Büyücü' },
  priest: { ru: 'Жрец', en: 'Priest', tr: 'Rahip' },
  rogue: { ru: 'Разбойник', en: 'Rogue', tr: 'Haydut' },
  shield: { ru: 'Щитоносец', en: 'Shieldbearer', tr: 'Kalkancı' },
};
export const CLASS_ICON: Record<ClassId, string> = {
  warrior: 'sword_icon', archer: 'bow_icon', mage: 'wand_icon', priest: 'ankh_icon', rogue: 'dagger_icon', shield: 'shield_icon',
};
export const CLASS_COLOR: Record<ClassId, number> = {
  warrior: 0xff7043, archer: 0x8bc34a, mage: 0xb388ff, priest: 0xfff176, rogue: 0x90a4ae, shield: 0x4fc3f7,
};
export const ALL_CLASSES: ClassId[] = ['warrior', 'archer', 'mage', 'priest', 'rogue', 'shield'];
export const START_CLASSES: ClassId[] = ['warrior', 'archer', 'mage', 'priest'];

export const UNITS: Record<string, UnitDef> = {};
function add(d: UnitDef) { UNITS[d.id] = d; }

// ---------------- base classes ----------------
add(def({ id: 'warrior', kind: 'base', classes: ['warrior'], name: CLASS_NAMES.warrior,
  desc: { ru: 'Рубит врагов вблизи, задевая соседних.', en: 'Melee fighter, cleaves nearby foes.' },
  hp: 175, atk: 19, aspd: 1.0, range: M, move: 95, leash: 130, dmg: 'phys', proj: 'none', ab: { cleave: 0.5 } }));
add(def({ id: 'archer', kind: 'base', classes: ['archer'], name: CLASS_NAMES.archer,
  desc: { ru: 'Стреляет издалека, бьёт летающих.', en: 'Shoots from afar, hits flyers.' },
  hp: 70, atk: 12, aspd: 1.15, range: 235, dmg: 'phys', proj: 'arrow' }));
add(def({ id: 'mage', kind: 'base', classes: ['mage'], name: CLASS_NAMES.mage,
  desc: { ru: 'Огненные шары взрываются по площади.', en: 'Fireballs explode in an area.' },
  hp: 65, atk: 14, aspd: 0.7, range: 195, dmg: 'magic', proj: 'fire', splash: 50 }));
add(def({ id: 'priest', kind: 'base', classes: ['priest'], name: CLASS_NAMES.priest,
  desc: { ru: 'Лечит раненых союзников и костёр.', en: 'Heals injured allies and the fire.' },
  hp: 75, atk: 7, aspd: 0.8, range: 175, dmg: 'magic', proj: 'holy', ab: { heal: 2.4 } }));
add(def({ id: 'rogue', kind: 'base', classes: ['rogue'], name: CLASS_NAMES.rogue,
  desc: { ru: 'Быстрые удары и частые криты.', en: 'Fast strikes and frequent crits.' },
  hp: 125, atk: 16, aspd: 1.8, range: M - 4, move: 135, leash: 175, dmg: 'phys', proj: 'none', crit: 0.3, ab: { lifesteal: 0.12 } }));
add(def({ id: 'shield', kind: 'base', classes: ['shield'], name: CLASS_NAMES.shield,
  desc: { ru: 'Танк: притягивает врагов и отбрасывает.', en: 'Tank: taunts enemies and knocks back.' },
  hp: 340, atk: 17, aspd: 0.9, range: M, move: 80, leash: 110, dmg: 'phys', proj: 'none', ab: { taunt: 120, knockback: 20, cleave: 0.4 } }));

// ---------------- hybrids ----------------
add(def({ id: 'h_lancer', kind: 'hybrid', classes: ['warrior', 'archer'], name: { ru: 'Копейщик', en: 'Lancer', tr: 'Mızrakçı' },
  desc: { ru: 'Длинное копьё пронзает двоих и сбивает летунов.', en: 'Long spear pierces two and hits flyers.' },
  hp: 170, atk: 22, aspd: 1.0, range: 72, move: 95, leash: 140, dmg: 'phys', proj: 'none', ab: { cleave: 0.6, reach: true } }));
add(def({ id: 'h_runeblade', kind: 'hybrid', classes: ['warrior', 'mage'], name: { ru: 'Рунный клинок', en: 'Runeblade', tr: 'Rün Kılıcı' },
  desc: { ru: 'Каждый удар взрывается рунным огнём.', en: 'Every strike bursts with rune fire.' },
  hp: 170, atk: 24, aspd: 0.95, range: M, move: 100, leash: 135, dmg: 'magic', proj: 'none', splash: 65 }));
add(def({ id: 'h_paladin', kind: 'hybrid', classes: ['warrior', 'priest'], name: { ru: 'Паладин', en: 'Paladin', tr: 'Paladin' },
  desc: { ru: 'Удары лечат союзников вокруг.', en: 'Strikes heal nearby allies.' },
  hp: 230, atk: 18, aspd: 1.0, range: M, move: 90, leash: 125, dmg: 'phys', proj: 'none', ab: { healOnHit: 0.6, cleave: 0.3 } }));
add(def({ id: 'h_berserker', kind: 'hybrid', classes: ['warrior', 'rogue'], name: { ru: 'Берсерк', en: 'Berserker', tr: 'Berserker' },
  desc: { ru: 'Вампиризм и ярость: бьёт всё быстрее.', en: 'Lifesteal and rage: attacks faster and faster.' },
  hp: 190, atk: 17, aspd: 1.3, range: M, move: 125, leash: 165, dmg: 'phys', proj: 'none', crit: 0.15, ab: { lifesteal: 0.25, frenzy: 0.08 } }));
add(def({ id: 'h_guardian', kind: 'hybrid', classes: ['warrior', 'shield'], name: { ru: 'Страж', en: 'Guardian', tr: 'Muhafız' },
  desc: { ru: 'Каждый 4-й удар оглушает всех вокруг.', en: 'Every 4th hit stuns everything around.' },
  hp: 380, atk: 14, aspd: 0.9, range: M, move: 80, leash: 100, dmg: 'phys', proj: 'none', ab: { taunt: 110, stunEvery: 4, cleave: 0.3 } }));
add(def({ id: 'h_arcanearcher', kind: 'hybrid', classes: ['archer', 'mage'], name: { ru: 'Арканный лучник', en: 'Arcane Archer', tr: 'Arkan Okçu' },
  desc: { ru: 'Магические стрелы прыгают между врагами.', en: 'Magic arrows bounce between enemies.' },
  hp: 95, atk: 17, aspd: 1.1, range: 245, dmg: 'magic', proj: 'bolt', ab: { bounce: 3 } }));
add(def({ id: 'h_stararcher', kind: 'hybrid', classes: ['archer', 'priest'], name: { ru: 'Звёздный лучник', en: 'Star Archer', tr: 'Yıldız Okçu' },
  desc: { ru: 'Залп из трёх стрел, каждое попадание греет костёр.', en: 'Triple volley; every hit restores the fire.' },
  hp: 100, atk: 12, aspd: 1.2, range: 240, dmg: 'magic', proj: 'holy', ab: { multishot: 2, fireHeal: 0.3 } }));
add(def({ id: 'h_sniper', kind: 'hybrid', classes: ['archer', 'rogue'], name: { ru: 'Снайпер', en: 'Sniper', tr: 'Keskin Nişancı' },
  desc: { ru: 'Огромная дальность, криты x3, добивает раненых.', en: 'Huge range, x3 crits, executes the wounded.' },
  hp: 85, atk: 34, aspd: 0.55, range: 340, dmg: 'phys', proj: 'arrow', crit: 0.4, ab: { execute: 0.18 } }));
add(def({ id: 'h_bastion', kind: 'hybrid', classes: ['archer', 'shield'], name: { ru: 'Бастион', en: 'Bastion', tr: 'Burç' },
  desc: { ru: 'Крепкий арбалетчик: болты отбрасывают и замедляют.', en: 'Sturdy crossbow: bolts knock back and slow.' },
  hp: 260, atk: 16, aspd: 0.8, range: 220, dmg: 'phys', proj: 'arrow', ab: { knockback: 26, slow: 0.4, taunt: 70 } }));
add(def({ id: 'h_druid', kind: 'hybrid', classes: ['mage', 'priest'], name: { ru: 'Друид', en: 'Druid', tr: 'Druid' },
  desc: { ru: 'Призывает духов-волков и лечит.', en: 'Summons spirit wolves and heals.' },
  hp: 120, atk: 12, aspd: 0.8, range: 185, dmg: 'magic', proj: 'poison', ab: { heal: 2.0, summonEvery: 7 } }));
add(def({ id: 'h_shadow', kind: 'hybrid', classes: ['mage', 'rogue'], name: { ru: 'Тень', en: 'Shadow', tr: 'Gölge' },
  desc: { ru: 'Телепортируется к врагам, оставляя яд.', en: 'Blinks to enemies, leaving poison.' },
  hp: 120, atk: 16, aspd: 1.3, range: M, move: 150, leash: 220, dmg: 'magic', proj: 'none', crit: 0.25, ab: { blink: true, poison: 0.5 }, splash: 45 }));
add(def({ id: 'h_keeper', kind: 'hybrid', classes: ['mage', 'shield'], name: { ru: 'Хранитель', en: 'Keeper', tr: 'Bekçi' },
  desc: { ru: 'Даёт щиты союзникам и костру, морозит врагов.', en: 'Shields allies and the fire, freezes foes.' },
  hp: 220, atk: 12, aspd: 0.75, range: 190, dmg: 'magic', proj: 'ice', splash: 50, ab: { shieldEvery: 6, slow: 0.45 } }));
add(def({ id: 'h_plague', kind: 'hybrid', classes: ['priest', 'rogue'], name: { ru: 'Чумной лекарь', en: 'Plague Doctor', tr: 'Veba Doktoru' },
  desc: { ru: 'Ядовитые дротики и лечение.', en: 'Poison darts and healing.' },
  hp: 120, atk: 11, aspd: 1.2, range: 200, dmg: 'magic', proj: 'poison', ab: { poison: 0.9, heal: 1.6, multishot: 1 } }));
add(def({ id: 'h_templar', kind: 'hybrid', classes: ['priest', 'shield'], name: { ru: 'Храмовник', en: 'Templar', tr: 'Tapınakçı' },
  desc: { ru: 'Аура защиты и священные волны.', en: 'Protective aura and holy pulses.' },
  hp: 300, atk: 13, aspd: 0.8, range: M, move: 80, leash: 90, dmg: 'magic', proj: 'none', ab: { aura: 0.25, pulseEvery: 3, taunt: 90 } }));
add(def({ id: 'h_duelist', kind: 'hybrid', classes: ['rogue', 'shield'], name: { ru: 'Дуэлянт', en: 'Duelist', tr: 'Düellocu' },
  desc: { ru: 'Отражает удары и контратакует критом.', en: 'Reflects blows and counters with crits.' },
  hp: 240, atk: 16, aspd: 1.4, range: M, move: 115, leash: 140, dmg: 'phys', proj: 'none', crit: 0.35, ab: { thorns: 0.6, taunt: 80 } }));

// ---------------- legends (hybrid + hybrid) ----------------
add(def({ id: 'l_archangel', kind: 'legend', classes: ['priest', 'warrior', 'mage'], name: { ru: 'Архангел', en: 'Archangel', tr: 'Başmelek' },
  desc: { ru: 'Священный свет лечит всех и жжёт врагов.', en: 'Holy light heals all and burns foes.' },
  hp: 420, atk: 34, aspd: 1.0, range: 230, dmg: 'magic', proj: 'holy', splash: 70, ab: { heal: 2.6, pulseEvery: 2.5, healOnHit: 0.4 } }));
add(def({ id: 'l_dragonmage', kind: 'legend', classes: ['mage', 'warrior', 'archer'], name: { ru: 'Драконий маг', en: 'Dragon Mage', tr: 'Ejder Büyücü' },
  desc: { ru: 'Драконье пламя выжигает линию врагов.', en: 'Dragon fire scorches a line of enemies.' },
  hp: 380, atk: 46, aspd: 0.9, range: 220, dmg: 'magic', proj: 'fire', splash: 85, ab: { cone: true, bounce: 2 } }));
add(def({ id: 'l_reaper', kind: 'legend', classes: ['rogue', 'archer', 'mage'], name: { ru: 'Жнец', en: 'Reaper', tr: 'Azrail' },
  desc: { ru: 'Пожинает души: казнь и телепорт.', en: 'Harvests souls: executes and blinks.' },
  hp: 360, atk: 52, aspd: 1.2, range: 60, move: 170, leash: 280, dmg: 'phys', proj: 'none', crit: 0.4, ab: { execute: 0.3, blink: true, whirl: true, reach: true } }));
add(def({ id: 'l_titan', kind: 'legend', classes: ['shield', 'warrior', 'priest'], name: { ru: 'Титан', en: 'Titan', tr: 'Titan' },
  desc: { ru: 'Гора мышц: землетрясения оглушают всех.', en: 'Mountain of muscle: quakes stun everyone.' },
  hp: 1100, atk: 30, aspd: 0.8, range: 44, move: 70, leash: 110, dmg: 'phys', proj: 'none', ab: { taunt: 150, stunEvery: 3, whirl: true, aura: 0.2, pulseEvery: 4 } }));
add(def({ id: 'l_bladeking', kind: 'legend', classes: ['warrior', 'rogue', 'shield'], name: { ru: 'Король клинков', en: 'Blade King', tr: 'Kılıç Kralı' },
  desc: { ru: 'Вихрь клинков рубит всех вокруг.', en: 'A whirlwind of blades cuts all around.' },
  hp: 650, atk: 30, aspd: 1.6, range: 48, move: 130, leash: 180, dmg: 'phys', proj: 'none', crit: 0.3, ab: { whirl: true, lifesteal: 0.2, thorns: 0.4, frenzy: 0.05 } }));

add(def({ id: 'summon_wolf', kind: 'summon', classes: [], name: { ru: 'Дух-волк', en: 'Spirit Wolf', tr: 'Ruh Kurt' },
  desc: { ru: 'Временный призыв.', en: 'Temporary summon.' },
  hp: 80, atk: 9, aspd: 1.4, range: M - 4, move: 150, leash: 260, dmg: 'magic', proj: 'none' }));

const pairKey = (a: ClassId, b: ClassId) => [a, b].sort().join('+');
export const HYBRID_BY_PAIR: Record<string, string> = {};
for (const d of Object.values(UNITS)) if (d.kind === 'hybrid') HYBRID_BY_PAIR[pairKey(d.classes[0], d.classes[1])] = d.id;
export function hybridFor(a: ClassId, b: ClassId): string | undefined { return HYBRID_BY_PAIR[pairKey(a, b)]; }

export const LEGEND_RECIPES: Record<string, string> = {
  [['h_paladin', 'h_druid'].sort().join('+')]: 'l_archangel',
  [['h_runeblade', 'h_arcanearcher'].sort().join('+')]: 'l_dragonmage',
  [['h_sniper', 'h_shadow'].sort().join('+')]: 'l_reaper',
  [['h_guardian', 'h_templar'].sort().join('+')]: 'l_titan',
  [['h_berserker', 'h_duelist'].sort().join('+')]: 'l_bladeking',
};
export function legendFor(a: string, b: string): string | undefined { return LEGEND_RECIPES[[a, b].sort().join('+')]; }

export const HYBRID_IDS = Object.values(UNITS).filter((d) => d.kind === 'hybrid').map((d) => d.id);
export const LEGEND_IDS = Object.values(UNITS).filter((d) => d.kind === 'legend').map((d) => d.id);

/** atlas frame base for a unit (without _0/_1 suffix) */
export function unitSprite(defId: string, rarity: number): string {
  const d = UNITS[defId];
  if (d && d.kind === 'base') return `${defId}_${rarity}`;
  return defId;
}
