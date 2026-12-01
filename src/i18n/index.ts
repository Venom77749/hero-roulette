export type Lang = 'ru' | 'en' | 'tr';
export type LStr = { ru: string; en: string; tr?: string };

let current: Lang = 'ru';

export function setLang(code: string): void {
  const c = (code || 'ru').toLowerCase();
  if (['ru', 'be', 'kk', 'uk', 'uz'].includes(c)) current = 'ru';
  else if (c === 'tr') current = 'tr';
  else current = 'en';
}
export function lang(): Lang { return current; }

/** Localize an inline string object. */
export function L(s: LStr | string): string {
  if (typeof s === 'string') return s;
  return (s as Record<string, string | undefined>)[current] ?? s.en;
}

const UI: Record<string, LStr> = {
  title: { ru: 'РУЛЕТКА ГЕРОЕВ', en: 'HERO ROULETTE', tr: 'KAHRAMAN RULETİ' },
  subtitle: { ru: 'Защита лагеря', en: 'Camp Defense', tr: 'Kamp Savunması' },
  play: { ru: 'ИГРАТЬ', en: 'PLAY', tr: 'OYNA' },
  camp: { ru: 'ЛАГЕРЬ', en: 'CAMP', tr: 'KAMP' },
  codex: { ru: 'КОДЕКС', en: 'CODEX', tr: 'KODEKS' },
  credits: { ru: 'АВТОРЫ', en: 'CREDITS', tr: 'EMEKLER' },
  spin: { ru: 'КРУТИТЬ', en: 'SPIN', tr: 'ÇEVİR' },
  free: { ru: 'БЕСПЛАТНО', en: 'FREE', tr: 'BEDAVA' },
  day: { ru: 'ДЕНЬ', en: 'DAY', tr: 'GÜN' },
  night: { ru: 'НОЧЬ', en: 'NIGHT', tr: 'GECE' },
  dawn: { ru: 'РАССВЕТ', en: 'DAWN', tr: 'ŞAFAK' },
  bloodMoon: { ru: 'КРОВАВАЯ ЛУНА', en: 'BLOOD MOON', tr: 'KANLI AY' },
  bossComing: { ru: 'БОСС ИДЁТ!', en: 'BOSS INCOMING!', tr: 'BOSS GELİYOR!' },
  newHybrid: { ru: 'НОВЫЙ ГИБРИД!', en: 'NEW HYBRID!', tr: 'YENİ MELEZ!' },
  legend: { ru: 'ЛЕГЕНДА!', en: 'LEGEND!', tr: 'EFSANE!' },
  starUp: { ru: 'УСИЛЕНИЕ!', en: 'STAR UP!', tr: 'YILDIZ!' },
  cantMerge: { ru: 'Нельзя соединить', en: "Can't merge", tr: 'Birleştirilemez' },
  fieldFull: { ru: 'Лимит отряда', en: 'Squad is full', tr: 'Takım dolu' },
  benchFull: { ru: 'Скамья заполнена', en: 'Bench is full', tr: 'Yedek dolu' },
  noGold: { ru: 'Мало золота', en: 'Not enough gold', tr: 'Yetersiz altın' },
  sold: { ru: 'Продано', en: 'Sold', tr: 'Satıldı' },
  sell: { ru: 'ПРОДАТЬ', en: 'SELL', tr: 'SAT' },
  chooseBoon: { ru: 'ДАР РАССВЕТА', en: 'GIFT OF DAWN', tr: 'ŞAFAK HEDİYESİ' },
  chooseOne: { ru: 'Выбери один', en: 'Choose one', tr: 'Birini seç' },
  goldenSpin: { ru: 'ЗОЛОТОЙ ПРОКРУТ!', en: 'GOLDEN SPIN!', tr: 'ALTIN ÇEVİRME!' },
  pickHero: { ru: 'Выбери героя', en: 'Pick a hero', tr: 'Kahraman seç' },
  campFell: { ru: 'КОСТЁР ПОГАС', en: 'THE FIRE IS OUT', tr: 'ATEŞ SÖNDÜ' },
  nightsSurvived: { ru: 'Ночей пережито', en: 'Nights survived', tr: 'Hayatta kalınan gece' },
  kills: { ru: 'Убито', en: 'Kills', tr: 'Öldürme' },
  best: { ru: 'Рекорд', en: 'Best', tr: 'Rekor' },
  embers: { ru: 'Угли', en: 'Embers', tr: 'Köz' },
  revive: { ru: 'ВОЗРОДИТЬ', en: 'REVIVE', tr: 'CANLAN' },
  double: { ru: 'x2 УГЛИ', en: 'x2 EMBERS', tr: 'x2 KÖZ' },
  again: { ru: 'НОВЫЙ ЗАБЕГ', en: 'NEW RUN', tr: 'YENİ TUR' },
  continue: { ru: 'ПРОДОЛЖИТЬ', en: 'CONTINUE', tr: 'DEVAM' },
  close: { ru: 'ЗАКРЫТЬ', en: 'CLOSE', tr: 'KAPAT' },
  pause: { ru: 'ПАУЗА', en: 'PAUSE', tr: 'DURAKLAT' },
  giveUp: { ru: 'СДАТЬСЯ', en: 'GIVE UP', tr: 'PES ET' },
  sound: { ru: 'Звук', en: 'Sound', tr: 'Ses' },
  music: { ru: 'Музыка', en: 'Music', tr: 'Müzik' },
  on: { ru: 'вкл', en: 'on', tr: 'açık' },
  off: { ru: 'выкл', en: 'off', tr: 'kapalı' },
  upgrades: { ru: 'УЛУЧШЕНИЯ ЛАГЕРЯ', en: 'CAMP UPGRADES', tr: 'KAMP GELİŞTİRMELERİ' },
  maxed: { ru: 'МАКС', en: 'MAX', tr: 'MAKS' },
  level: { ru: 'ур.', en: 'lv.', tr: 'sv.' },
  dailyChest: { ru: 'Ежедневный сундук', en: 'Daily chest', tr: 'Günlük sandık' },
  open: { ru: 'ОТКРЫТЬ', en: 'OPEN', tr: 'AÇ' },
  tomorrow: { ru: 'Завтра', en: 'Tomorrow', tr: 'Yarın' },
  tut1: { ru: 'Крути рулетку — получи героя!', en: 'Spin the roulette to get a hero!', tr: 'Kahraman için ruleti çevir!' },
  tut2: { ru: 'Перетащи героя к костру', en: 'Drag the hero next to the fire', tr: 'Kahramanı ateşin yanına sürükle' },
  tut3: { ru: 'Перетащи героя на другого — ГИБРИД!', en: 'Drop a hero onto another — HYBRID!', tr: 'Bir kahramanı diğerine bırak — MELEZ!' },
  tut4: { ru: 'Защищай костёр до рассвета!', en: 'Protect the fire until dawn!', tr: 'Ateşi şafağa kadar koru!' },
  pity: { ru: 'Гарант эпика', en: 'Epic pity', tr: 'Epik garanti' },
  squad: { ru: 'Отряд', en: 'Squad', tr: 'Takım' },
  secret: { ru: 'СЕКРЕТ НАЙДЕН!', en: 'SECRET FOUND!', tr: 'SIR BULUNDU!' },
  combo: { ru: 'КОМБО', en: 'COMBO', tr: 'KOMBO' },
  locked: { ru: 'Закрыто', en: 'Locked', tr: 'Kilitli' },
  unknown: { ru: '???', en: '???', tr: '???' },
  watchAd: { ru: 'реклама', en: 'ad', tr: 'reklam' },
  hybrids: { ru: 'Гибриды', en: 'Hybrids', tr: 'Melezler' },
  legends: { ru: 'Легенды', en: 'Legends', tr: 'Efsaneler' },
  tapToStart: { ru: 'Нажми, чтобы начать', en: 'Tap to start', tr: 'Başlamak için dokun' },
  hp: { ru: 'Здоровье', en: 'Health', tr: 'Can' },
  atk: { ru: 'Атака', en: 'Attack', tr: 'Saldırı' },
  speedLbl: { ru: 'Скорость атаки', en: 'Attack speed', tr: 'Saldırı hızı' },
  rangeLbl: { ru: 'Дальность', en: 'Range', tr: 'Menzil' },
  unlockedClass: { ru: 'Новый класс открыт!', en: 'New class unlocked!', tr: 'Yeni sınıf açıldı!' },
  creditsText: {
    ru: 'Игра: Рулетка Героев\n\nГрафика: DawnLike — DragonDePlatino (CC-BY 4.0),\nпалитра DawnBringer\nОгонь и дым: Reactorcore / RC Art (CC0)\nСпецэффекты: 2D special effects, OpenGameArt (CC0)\nЗвуки: Kenney.nl (CC0)\nШрифт: Tiny5 (OFL)\nДвижок: Phaser 3',
    en: 'Game: Hero Roulette\n\nArt: DawnLike — DragonDePlatino (CC-BY 4.0),\nDawnBringer palette\nFire & smoke: Reactorcore / RC Art (CC0)\nEffects: 2D special effects, OpenGameArt (CC0)\nSounds: Kenney.nl (CC0)\nFont: Tiny5 (OFL)\nEngine: Phaser 3',
  },
};

export function t(key: keyof typeof UI | string): string {
  const s = UI[key];
  return s ? L(s) : key;
}
