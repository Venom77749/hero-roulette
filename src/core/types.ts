import type { LStr } from '../i18n';

export type ClassId = 'warrior' | 'archer' | 'mage' | 'priest' | 'rogue' | 'shield';
export type DmgType = 'phys' | 'magic';
export type ProjKind = 'none' | 'arrow' | 'fire' | 'ice' | 'bolt' | 'orb' | 'poison' | 'holy';
export type Phase = 'day' | 'dusk' | 'night' | 'dawn';

export interface Abil {
  cleave?: number;       // fraction of damage dealt to enemies around target (r=55)
  heal?: number;         // heal power (x atk); heals the most injured ally/fire instead of attacking
  taunt?: number;        // radius enemies prefer this unit
  lifesteal?: number;
  frenzy?: number;       // attack speed bonus per hit (stacks to +120%)
  stunEvery?: number;    // every N hits: AoE stun 1s r=75
  bounce?: number;       // projectile bounces
  healOnHit?: number;    // heals allies near self by fraction of damage
  execute?: number;      // instantly kill non-boss enemies below this hp fraction
  knockback?: number;
  slow?: number;         // slow fraction for 1.5s
  summonEvery?: number;  // seconds between spirit wolf summons
  blink?: boolean;       // teleports to targets
  poison?: number;       // poison dps as fraction of atk, 3s
  shieldEvery?: number;  // seconds; shields allies and the fire
  aura?: number;         // damage reduction for allies within 120
  pulseEvery?: number;   // seconds; AoE pulse r=95 for 1.6x atk
  thorns?: number;       // reflect fraction of melee damage taken
  reach?: boolean;       // melee that can hit flyers
  multishot?: number;    // extra projectiles to other targets
  fireHeal?: number;     // heals campfire by fraction of damage
  whirl?: boolean;       // melee hits all enemies around
  cone?: boolean;        // breath: splash on the line to target
}

export interface UnitDef {
  id: string;
  kind: 'base' | 'hybrid' | 'legend' | 'summon';
  classes: ClassId[];
  name: LStr;
  desc: LStr;
  hp: number; atk: number; aspd: number; range: number; move: number; leash: number;
  dmg: DmgType; proj: ProjKind; crit: number; splash: number;
  ab: Abil;
}

export interface EnemyDef {
  id: string; name: LStr;
  hp: number; atk: number; aspd: number; range: number; speed: number; gold: number;
  night: boolean; minNight: number; cost: number; weight: number;
  flying?: boolean; ghost?: boolean; armor?: number; proj?: ProjKind; bomber?: number;
  split?: { id: string; count: number }; boss?: boolean; scale: number; lifesteal?: number; slowOnHit?: number;
  sprite: string;
}

export type Elite = 'fast' | 'armored' | 'vampire' | 'giant';

export interface Unit {
  uid: number;
  def: UnitDef;
  rarity: number;
  stars: number;
  bonus: number;           // permanent stat bonus from merges (boon)
  x: number; y: number; postX: number; postY: number;
  hp: number; maxHp: number; atk: number; aspd: number; range: number; crit: number; splash: number;
  heal: number; dr: number; shield: number;
  cd: number; hits: number; frenzy: number; stun: number; ko: boolean;
  target: number; // eid or -1
  summonT: number; shieldT: number; pulseT: number; blinkT: number; lifeT: number; // lifeT for summons (>0 means temporary)
  revived: boolean; healMult: number; lifesteal: number;
  facing: number; attackAnim: number; onField: boolean;
}

export interface Enemy {
  eid: number; def: EnemyDef; elite: Elite | null;
  x: number; y: number; hp: number; maxHp: number; atk: number; speed: number; cd: number;
  targetUid: number; // -1 = fire
  slowT: number; slowPct: number; stunT: number; poisonT: number; poisonDps: number; poisonSrc: number;
  kbx: number; kby: number; flash: number; dead: boolean; scale: number; bossT: number; attackAnim: number;
}

export interface Proj {
  id: number; x: number; y: number; speed: number; kind: ProjKind; dead: boolean;
  enemy: boolean;             // fired by enemy
  targetEid: number; targetUid: number; toFire: boolean; tx: number; ty: number;
  dmg: number; type: DmgType; crit: boolean; splash: number; bounce: number; hit: number[];
  src: Unit | null; angle: number;
}

export type GameEvent =
  | { t: 'dmg'; x: number; y: number; v: number; crit: boolean; magic: boolean; toUnit?: boolean }
  | { t: 'heal'; x: number; y: number; v: number }
  | { t: 'kill'; x: number; y: number; gold: number; e: Enemy }
  | { t: 'ko'; u: Unit }
  | { t: 'hit'; x: number; y: number; kind: ProjKind | 'melee' }
  | { t: 'explode'; x: number; y: number; r: number; kind: 'fire' | 'magic' | 'holy' | 'poison' | 'stun' | 'ice' }
  | { t: 'fireHit'; v: number }
  | { t: 'boss'; e: Enemy }
  | { t: 'spawnPack'; angle: number }
  | { t: 'summon'; u: Unit }
  | { t: 'shield'; x: number; y: number }
  | { t: 'blink'; x: number; y: number }
  | { t: 'execute'; x: number; y: number }
  | { t: 'phase'; phase: Phase; night: number }
  | { t: 'shoot'; kind: ProjKind };
