import type { EnemyDef } from '../core/types';

type E = Omit<EnemyDef, 'scale' | 'weight' | 'cost' | 'aspd' | 'range'> & Partial<Pick<EnemyDef, 'scale' | 'weight' | 'cost' | 'aspd' | 'range'>>;
const e = (d: E): EnemyDef => ({ scale: 1, weight: 10, cost: 1, aspd: 0.9, range: 26, ...d });

export const ENEMIES: Record<string, EnemyDef> = {};
const add = (d: EnemyDef) => { ENEMIES[d.id] = d; };

// ---- day: bandits & beasts ----
add(e({ id: 'bandit', name: { ru: 'Бандит', en: 'Bandit' }, hp: 42, atk: 6, speed: 40, gold: 2, night: false, minNight: 1, sprite: 'e_bandit', weight: 14 }));
add(e({ id: 'thief', name: { ru: 'Поджигатель', en: 'Arsonist' }, hp: 30, atk: 9, speed: 62, gold: 2, night: false, minNight: 1, sprite: 'e_thief', weight: 9 }));
add(e({ id: 'bandit_archer', name: { ru: 'Бандит-лучник', en: 'Bandit Archer' }, hp: 28, atk: 5, range: 165, speed: 36, gold: 3, night: false, minNight: 2, proj: 'arrow', sprite: 'e_bandit_archer', weight: 8 }));
add(e({ id: 'wolf', name: { ru: 'Волк', en: 'Wolf' }, hp: 26, atk: 5, aspd: 1.3, speed: 78, gold: 1, night: false, minNight: 1, sprite: 'e_wolf', weight: 10 }));
add(e({ id: 'goblin', name: { ru: 'Гоблин-подрывник', en: 'Goblin Bomber' }, hp: 32, atk: 0, speed: 58, gold: 4, night: false, minNight: 2, bomber: 45, sprite: 'e_goblin', weight: 6, cost: 2 }));
add(e({ id: 'boar', name: { ru: 'Кабан', en: 'Boar' }, hp: 75, atk: 11, speed: 66, gold: 4, night: false, minNight: 3, sprite: 'e_boar', weight: 6, cost: 2 }));
add(e({ id: 'orc', name: { ru: 'Орк-налётчик', en: 'Orc Raider' }, hp: 120, atk: 13, speed: 38, gold: 5, night: false, minNight: 4, sprite: 'e_orc', weight: 6, cost: 3 }));
add(e({ id: 'brute', name: { ru: 'Громила', en: 'Brute' }, hp: 240, atk: 20, aspd: 0.7, speed: 30, gold: 8, night: false, minNight: 6, sprite: 'e_brute', weight: 4, cost: 5, scale: 1.25 }));

// ---- night: monsters ----
add(e({ id: 'zombie', name: { ru: 'Зомби', en: 'Zombie' }, hp: 62, atk: 7, speed: 28, gold: 2, night: true, minNight: 1, sprite: 'e_zombie', weight: 12 }));
add(e({ id: 'skeleton', name: { ru: 'Скелет', en: 'Skeleton' }, hp: 40, atk: 7, aspd: 1.0, speed: 46, gold: 2, night: true, minNight: 1, sprite: 'e_skeleton', weight: 14 }));
add(e({ id: 'skel_archer', name: { ru: 'Скелет-лучник', en: 'Skeleton Archer' }, hp: 30, atk: 6, range: 170, speed: 38, gold: 3, night: true, minNight: 2, proj: 'arrow', sprite: 'e_skel_archer', weight: 8 }));
add(e({ id: 'bat', name: { ru: 'Летучая мышь', en: 'Bat' }, hp: 18, atk: 4, aspd: 1.2, speed: 88, gold: 1, night: true, minNight: 2, flying: true, sprite: 'e_bat', weight: 9 }));
add(e({ id: 'ghost', name: { ru: 'Призрак', en: 'Ghost' }, hp: 46, atk: 8, speed: 50, gold: 3, night: true, minNight: 3, ghost: true, sprite: 'e_ghost', weight: 7, cost: 2 }));
add(e({ id: 'slime', name: { ru: 'Слизень', en: 'Slime' }, hp: 85, atk: 8, speed: 32, gold: 2, night: true, minNight: 2, split: { id: 'slime_small', count: 2 }, sprite: 'e_slime', weight: 8, cost: 2, scale: 1.2 }));
add(e({ id: 'slime_small', name: { ru: 'Слизнёнок', en: 'Slimelet' }, hp: 26, atk: 4, speed: 52, gold: 1, night: true, minNight: 99, sprite: 'e_slime', weight: 0, scale: 0.7 }));
add(e({ id: 'imp', name: { ru: 'Бес', en: 'Imp' }, hp: 36, atk: 8, range: 130, speed: 72, gold: 2, night: true, minNight: 4, proj: 'fire', sprite: 'e_imp', weight: 7 }));
add(e({ id: 'spider', name: { ru: 'Паук', en: 'Spider' }, hp: 52, atk: 8, speed: 72, gold: 3, night: true, minNight: 4, slowOnHit: 0.4, sprite: 'e_spider', weight: 7 }));
add(e({ id: 'mummy', name: { ru: 'Мумия', en: 'Mummy' }, hp: 150, atk: 11, speed: 26, gold: 4, night: true, minNight: 5, armor: 0.3, sprite: 'e_mummy', weight: 6, cost: 3 }));
add(e({ id: 'demon', name: { ru: 'Демон', en: 'Demon' }, hp: 230, atk: 20, speed: 40, gold: 8, night: true, minNight: 6, sprite: 'e_demon', weight: 5, cost: 5, scale: 1.2 }));
add(e({ id: 'vampire', name: { ru: 'Вампир', en: 'Vampire' }, hp: 130, atk: 15, aspd: 1.1, speed: 56, gold: 6, night: true, minNight: 7, lifesteal: 0.5, sprite: 'e_vampire', weight: 5, cost: 4 }));
add(e({ id: 'wraith', name: { ru: 'Жнец душ', en: 'Wraith' }, hp: 170, atk: 17, speed: 46, gold: 7, night: true, minNight: 9, ghost: true, sprite: 'e_wraith', weight: 4, cost: 5 }));

// ---- bosses (every 5th night) ----
add(e({ id: 'b_ogre', name: { ru: 'Огр-вождь', en: 'Ogre Chief' }, hp: 1500, atk: 34, aspd: 0.6, range: 40, speed: 24, gold: 60, night: true, minNight: 99, boss: true, sprite: 'b_ogre', weight: 0, scale: 2.4 }));
add(e({ id: 'b_lich', name: { ru: 'Король-лич', en: 'Lich King' }, hp: 1500, atk: 24, aspd: 0.7, range: 190, speed: 22, gold: 70, night: true, minNight: 99, boss: true, proj: 'ice', sprite: 'b_lich', weight: 0, scale: 2.3 }));
add(e({ id: 'b_dragon', name: { ru: 'Древний дракон', en: 'Ancient Dragon' }, hp: 1700, atk: 30, aspd: 0.6, range: 170, speed: 26, gold: 80, night: true, minNight: 99, boss: true, proj: 'fire', flying: true, sprite: 'b_dragon', weight: 0, scale: 2.6 }));
add(e({ id: 'b_demonlord', name: { ru: 'Владыка демонов', en: 'Demon Lord' }, hp: 2000, atk: 40, aspd: 0.7, range: 44, speed: 30, gold: 90, night: true, minNight: 99, boss: true, sprite: 'b_demonlord', weight: 0, scale: 2.6 }));
add(e({ id: 'b_beholder', name: { ru: 'Всевидящее око', en: 'Beholder' }, hp: 1800, atk: 26, aspd: 1.0, range: 200, speed: 20, gold: 90, night: true, minNight: 99, boss: true, proj: 'bolt', flying: true, sprite: 'b_beholder', weight: 0, scale: 2.4 }));

export const BOSS_ORDER = ['b_ogre', 'b_lich', 'b_dragon', 'b_demonlord', 'b_beholder'];
export const DAY_POOL = Object.values(ENEMIES).filter((d) => !d.night && !d.boss && d.weight > 0);
export const NIGHT_POOL = Object.values(ENEMIES).filter((d) => d.night && !d.boss && d.weight > 0);
