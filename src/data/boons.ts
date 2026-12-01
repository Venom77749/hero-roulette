import type { LStr } from '../i18n';

export interface BoonDef { id: string; name: LStr; desc: LStr; icon: string; max: number; color: number }

export const BOONS: BoonDef[] = [
  { id: 'sharp', name: { ru: 'Острые стрелы', en: 'Sharp Arrows' }, desc: { ru: 'Лучники: урон +30%', en: 'Archers: +30% damage' }, icon: 'bow_icon', max: 5, color: 0x8bc34a },
  { id: 'fury', name: { ru: 'Ярость', en: 'Fury' }, desc: { ru: 'Воины: скорость атаки +25%', en: 'Warriors: +25% attack speed' }, icon: 'sword_icon', max: 5, color: 0xff7043 },
  { id: 'arcana', name: { ru: 'Чародейство', en: 'Arcana' }, desc: { ru: 'Маги: урон +25%, взрывы шире', en: 'Mages: +25% damage, bigger blasts' }, icon: 'wand_icon', max: 5, color: 0xb388ff },
  { id: 'grace', name: { ru: 'Благодать', en: 'Grace' }, desc: { ru: 'Лечение +50%', en: 'Healing +50%' }, icon: 'ankh_icon', max: 5, color: 0xfff176 },
  { id: 'shadowstep', name: { ru: 'Теневой шаг', en: 'Shadow Step' }, desc: { ru: 'Шанс крита +12% всем', en: '+12% crit chance for all' }, icon: 'dagger_icon', max: 4, color: 0x90a4ae },
  { id: 'steel', name: { ru: 'Стальная стена', en: 'Steel Wall' }, desc: { ru: 'Здоровье героев +30%', en: 'Heroes +30% health' }, icon: 'shield_icon', max: 5, color: 0x4fc3f7 },
  { id: 'goldrush', name: { ru: 'Золотая лихорадка', en: 'Gold Rush' }, desc: { ru: '+1 золото за каждое убийство', en: '+1 gold per kill' }, icon: 'coin', max: 5, color: 0xffd54f },
  { id: 'luckycoin', name: { ru: 'Счастливая монета', en: 'Lucky Coin' }, desc: { ru: 'Прокрут дешевле на 20%', en: 'Spins cost 20% less' }, icon: 'coin', max: 3, color: 0xffd54f },
  { id: 'star', name: { ru: 'Звезда удачи', en: 'Lucky Star' }, desc: { ru: 'Удача рулетки +4', en: 'Roulette luck +4' }, icon: 'proj_holy', max: 5, color: 0xff80ab },
  { id: 'firebolt', name: { ru: 'Пламя костра', en: 'Bonfire Wrath' }, desc: { ru: 'Костёр мечет огненные шары', en: 'The fire hurls fireballs' }, icon: 'fx_smallfire', max: 5, color: 0xff9800 },
  { id: 'hearth', name: { ru: 'Крепкий очаг', en: 'Sturdy Hearth' }, desc: { ru: 'Костёр: макс. HP +30% и полное лечение', en: 'Fire: +30% max HP and full heal' }, icon: 'fx_smallfire', max: 5, color: 0xff5722 },
  { id: 'vamp', name: { ru: 'Жажда крови', en: 'Bloodlust' }, desc: { ru: 'Все герои: вампиризм 10%', en: 'All heroes: 10% lifesteal' }, icon: 'potion', max: 3, color: 0xe53935 },
  { id: 'warcry', name: { ru: 'Боевой клич', en: 'War Cry' }, desc: { ru: 'Урон всех героев +15%', en: 'All heroes +15% damage' }, icon: 'sword_icon', max: 5, color: 0xff7043 },
  { id: 'reinforce', name: { ru: 'Подкрепление', en: 'Reinforcements' }, desc: { ru: 'Лимит отряда +1', en: 'Squad limit +1' }, icon: 'shield_icon', max: 3, color: 0x4fc3f7 },
  { id: 'freespins', name: { ru: 'Щедрый жребий', en: 'Generous Fate' }, desc: { ru: '3 бесплатных прокрута сейчас', en: '3 free spins now' }, icon: 'proj_holy', max: 99, color: 0xff80ab },
  { id: 'fusion', name: { ru: 'Мастер слияний', en: 'Fusion Master' }, desc: { ru: 'Слияния дают +15% к силе', en: 'Merges grant +15% power' }, icon: 'book_icon', max: 3, color: 0xb388ff },
  { id: 'bounty', name: { ru: 'Охотник за головами', en: 'Bounty Hunter' }, desc: { ru: 'Элиты и боссы: золото x3', en: 'Elites & bosses: x3 gold' }, icon: 'skull', max: 1, color: 0xffd54f },
  { id: 'frost', name: { ru: 'Ледяная ночь', en: 'Frost Night' }, desc: { ru: 'Враги медленнее на 12%', en: 'Enemies 12% slower' }, icon: 'proj_ice', max: 3, color: 0x80deea },
  { id: 'corpse', name: { ru: 'Взрывные трупы', en: 'Exploding Corpses' }, desc: { ru: 'Враги взрываются при смерти', en: 'Enemies explode on death' }, icon: 'fx_smallfire', max: 3, color: 0xff9800 },
  { id: 'volley', name: { ru: 'Мультивыстрел', en: 'Multishot' }, desc: { ru: 'Стрелки: +25% шанс доп. снаряда', en: 'Shooters: +25% extra projectile chance' }, icon: 'bow_icon', max: 3, color: 0x8bc34a },
  { id: 'rally', name: { ru: 'Второе дыхание', en: 'Second Wind' }, desc: { ru: 'Павшие герои встают с 50% HP', en: 'Fallen heroes rise with 50% HP' }, icon: 'ankh_icon', max: 1, color: 0xfff176 },
];
export const BOON_BY_ID: Record<string, BoonDef> = Object.fromEntries(BOONS.map((b) => [b.id, b]));
