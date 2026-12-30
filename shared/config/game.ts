import type { Difficulty, GameMode, Settings } from '../types/game';

export const GAME_WIDTH = 1920;
export const GAME_HEIGHT = 1080;

export const DEFAULT_SETTINGS: Settings = {
  version: 2,
  sound: true,
  music: 'mix',
  background: 'dojo',
  difficulty: 'normal',
  fruitSize: 1,
  growScale: 2,
  classicSeconds: 60,
  timedSeconds: 60,
  frenzySeconds: 60,
  sensitivity: 'medium',
  mirror: true,
  rotation: 0,
  acceleration: 'auto',
  blade: 'classic',
  renderScale: 1,
  debug: false,
};

/** 从 from 到 to，每档加 step；按整数算再除，避免 1.1 变成 1.1000000000000001。 */
const steps = (from: number, to: number, step: number): (readonly [number, string])[] =>
  Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => {
    const v = Math.round((from + i * step) * 10) / 10;
    return [v, `${v} 倍`] as const;
  });
/** 设置里可选的水果大小，和切中大洲特有水果后变大的倍数。 */
export const FRUIT_SIZES = steps(1, 2, 0.1);
export const GROW_SCALES = steps(2, 4, 0.2);
/** 两项叠加后，水果直径最多和画面一样高。 */
export const MAX_FRUIT_RADIUS = GAME_HEIGHT / 2;

export const CONTINENTS = { asia: '亚洲', europe: '欧洲', africa: '非洲', americas: '美洲', oceania: '大洋洲' } as const;
export type Continent = keyof typeof CONTINENTS;

export interface FruitSpec {
  key: string;
  name: string;
  radius: number;
  points: number;
  /** 汁液颜色。 */
  juice: number;
}

/** 归到原产的大洲；猕猴桃等以某地出产闻名的，归到那里。 */
type RegionalSpec = FruitSpec & { continent: Continent };
export const FRUITS: readonly RegionalSpec[] = [
  { key: 'watermelon', name: '西瓜', continent: 'africa', radius: 108, points: 10, juice: 0xff3b4a },
  { key: 'coconut', name: '椰子', continent: 'oceania', radius: 90, points: 10, juice: 0xf4fbff },
  { key: 'pineapple', name: '菠萝', continent: 'americas', radius: 100, points: 10, juice: 0xffd93b },
  { key: 'mango', name: '芒果', continent: 'asia', radius: 84, points: 10, juice: 0xffab1f },
  { key: 'orange', name: '橙子', continent: 'asia', radius: 80, points: 10, juice: 0xff9a1f },
  { key: 'apple', name: '苹果', continent: 'asia', radius: 80, points: 10, juice: 0xffefb0 },
  { key: 'peach', name: '桃子', continent: 'asia', radius: 80, points: 10, juice: 0xffb06a },
  { key: 'pear', name: '梨', continent: 'europe', radius: 82, points: 10, juice: 0xf0f0a0 },
  { key: 'banana', name: '香蕉', continent: 'asia', radius: 88, points: 10, juice: 0xffee90 },
  { key: 'lemon', name: '柠檬', continent: 'asia', radius: 72, points: 15, juice: 0xffe94a },
  { key: 'kiwi', name: '猕猴桃', continent: 'oceania', radius: 70, points: 15, juice: 0x9bdc3c },
  { key: 'strawberry', name: '草莓', continent: 'europe', radius: 72, points: 15, juice: 0xff2d3f },
  // 美国特色水果：原产北美，或以加州、华盛顿州等地出产闻名。
  { key: 'blueberry', name: '蓝莓', continent: 'americas', radius: 70, points: 15, juice: 0x6a5cff },
  { key: 'cranberry', name: '蔓越莓', continent: 'americas', radius: 68, points: 15, juice: 0xe0143c },
  { key: 'grape', name: '康科德葡萄', continent: 'americas', radius: 88, points: 10, juice: 0x9a4dff },
  { key: 'pawpaw', name: '泡泡果', continent: 'americas', radius: 80, points: 15, juice: 0xffd66a },
  { key: 'cherry', name: '车厘子', continent: 'europe', radius: 84, points: 15, juice: 0xc8102e },
  { key: 'avocado', name: '加州牛油果', continent: 'americas', radius: 82, points: 10, juice: 0xb7d84b },
  // 补齐五大洲。
  { key: 'lychee', name: '荔枝', continent: 'asia', radius: 74, points: 15, juice: 0xfff0f0 },
  { key: 'mangosteen', name: '山竹', continent: 'asia', radius: 78, points: 15, juice: 0xc02a6a },
  { key: 'raspberry', name: '树莓', continent: 'europe', radius: 76, points: 15, juice: 0xff2a5c },
  { key: 'plum', name: '欧洲李', continent: 'europe', radius: 78, points: 10, juice: 0xffa030 },
  { key: 'baobab', name: '猴面包果', continent: 'africa', radius: 90, points: 10, juice: 0xf6ecd2 },
  { key: 'coffee', name: '咖啡果', continent: 'africa', radius: 84, points: 15, juice: 0xff4a30 },
  { key: 'passion', name: '百香果', continent: 'americas', radius: 76, points: 15, juice: 0xffc21a },
  { key: 'papaya', name: '番木瓜', continent: 'americas', radius: 94, points: 10, juice: 0xff7a2a },
  { key: 'greenapple', name: '澳洲青苹', continent: 'oceania', radius: 80, points: 10, juice: 0xe8f5a0 },
];

/** 每个大洲特有的水果，三种模式都会出现；只有切中它们，才会让屏幕上的水果全部变大。 */
export type EndemicKey = 'durian' | 'redcurrant' | 'kiwano' | 'cacao' | 'fingerlime';
export const ENDEMICS: Record<EndemicKey, RegionalSpec> = {
  durian: { key: 'durian', name: '榴莲', continent: 'asia', radius: 92, points: 20, juice: 0xffd84a },
  redcurrant: { key: 'redcurrant', name: '红醋栗', continent: 'europe', radius: 92, points: 20, juice: 0xff2424 },
  kiwano: { key: 'kiwano', name: '非洲角瓜', continent: 'africa', radius: 90, points: 20, juice: 0x7fe02a },
  cacao: { key: 'cacao', name: '可可果', continent: 'americas', radius: 94, points: 20, juice: 0xffa040 },
  fingerlime: { key: 'fingerlime', name: '澳洲指橙', continent: 'oceania', radius: 92, points: 20, juice: 0xff8f9a },
};

/** 限时挑战和水果狂欢里偶尔出现的特殊水果，切中后立即生效；狂热香蕉只在水果狂欢里有。 */
export type SpecialKey = 'golden' | 'freeze' | 'storm' | 'double' | 'frenzy';
type SpecialSpec = FruitSpec & { effect: string };
export const SPECIALS: Record<SpecialKey, SpecialSpec> = {
  golden: { key: 'golden', name: '金苹果', radius: 72, points: 30, juice: 0xffd23c, effect: '+3 秒' },
  freeze: { key: 'freeze', name: '冰冻果', radius: 76, points: 10, juice: 0x9be8ff, effect: '时间变慢！' },
  storm: { key: 'storm', name: '风暴果', radius: 76, points: 10, juice: 0xff7ad9, effect: '水果雨！' },
  double: { key: 'double', name: '双倍果', radius: 76, points: 10, juice: 0xb98cff, effect: '双倍得分！' },
  frenzy: { key: 'frenzy', name: '狂热香蕉', radius: 92, points: 10, juice: 0xff5a1f, effect: '水果狂热！' },
};
/** 限时模式最后出场的巨型水果，可以反复切。 */
export const GIANT: FruitSpec = { key: 'giant', name: '巨型南瓜', radius: 170, points: 5, juice: 0xff9a2e };
export const ALL_FRUITS: readonly FruitSpec[] = [...FRUITS, ...Object.values(ENDEMICS), ...Object.values(SPECIALS), GIANT];

export const BOMB_RADIUS = 74;

export interface ModeSpec {
  label: string;
  summary: string;
  /** 是否扣心（漏水果、切炸弹）；不扣心的模式切炸弹减时间。 */
  hasLives: boolean;
  /** 时长保存在哪个设置项，可选哪些秒数。 */
  durationKey: 'classicSeconds' | 'timedSeconds' | 'frenzySeconds';
  durations: readonly number[];
  /** 时间到以后是否出巨型水果。 */
  finale: boolean;
  /** 相对难度设定的调整：两波间隔的倍数、每波增加的水果数、炸弹概率的倍数；每波带一个特殊水果的概率。 */
  intervalScale: number;
  extraPerWave: number;
  bombScale: number;
  specialChance: number;
  specials: readonly SpecialKey[];
  /** 每波带一个大洲特有水果的概率。 */
  endemicChance: number;
}

/** 可选的一局时长，秒；经典模式靠心结束，还可以不限时。 */
const DURATIONS = [30, 45, 60, 90, 120, 180, 300] as const;

export const MODES: Record<GameMode, ModeSpec> = {
  classic: {
    label: '经典模式',
    summary: '漏水果、切炸弹都会扣心\n心用完就结束',
    hasLives: true,
    durationKey: 'classicSeconds',
    durations: [...DURATIONS, 0],
    finale: false,
    intervalScale: 1,
    extraPerWave: 0,
    bombScale: 1,
    specialChance: 0,
    specials: [],
    endemicChance: 0.22,
  },
  timed: {
    label: '限时挑战',
    summary: '限定时间内拿最高分\n特殊水果有惊喜，炸弹减时间',
    hasLives: false,
    durationKey: 'timedSeconds',
    durations: DURATIONS,
    finale: true,
    intervalScale: 0.75,
    extraPerWave: 1,
    bombScale: 1,
    specialChance: 0.4,
    specials: ['golden', 'freeze', 'storm', 'double'],
    endemicChance: 0.2,
  },
  frenzy: {
    label: '水果狂欢',
    summary: '水果更密，没有炸弹\n切中狂热香蕉，水果大爆发',
    hasLives: false,
    durationKey: 'frenzySeconds',
    durations: DURATIONS,
    finale: true,
    intervalScale: 0.42,
    extraPerWave: 3,
    bombScale: 0,
    specialChance: 0.2,
    // 狂热香蕉是这个模式的主角，出现机会加倍。
    specials: ['frenzy', 'frenzy', 'golden', 'freeze', 'double'],
    endemicChance: 0.12,
  },
};

export const durationLabel = (seconds: number): string =>
  seconds === 0 ? '不限时' : seconds % 60 ? `${seconds} 秒` : `${seconds / 60} 分钟`;

export interface DifficultySpec {
  label: string;
  lives: number;
  /** 两波之间的间隔，毫秒：开局值和最终值。 */
  waveIntervalMs: readonly [number, number];
  /** 一波最多的水果数：开局值和最终值。 */
  maxPerWave: readonly [number, number];
  /** 每波出现炸弹的概率：开局值和最终值。 */
  bombChance: readonly [number, number];
  /** 从开局值过渡到最终值所用的时长。 */
  rampMs: number;
}

export const DIFFICULTIES: Record<Difficulty, DifficultySpec> = {
  easy: {
    label: '简单',
    lives: 7,
    waveIntervalMs: [2600, 1700],
    maxPerWave: [1, 3],
    bombChance: [0.05, 0.2],
    rampMs: 120_000,
  },
  normal: {
    label: '标准',
    lives: 5,
    waveIntervalMs: [2200, 1200],
    maxPerWave: [2, 4],
    bombChance: [0.12, 0.35],
    rampMs: 90_000,
  },
  hard: {
    label: '困难',
    lives: 3,
    waveIntervalMs: [1700, 850],
    maxPerWave: [2, 5],
    bombChance: [0.25, 0.5],
    rampMs: 60_000,
  },
};

export const RULES = {
  /** 重力，像素/秒²。 */
  gravity: 900,
  /** 两次切中间隔不超过这个时长即算连击。 */
  comboWindowMs: 1200,
  /** 从第几连击开始有奖励分。 */
  comboBonusFrom: 3,
  comboBonusStep: 5,
  comboBonusMax: 30,
  /** 切中炸弹后短暂免疫，避免一次挥动连扣两条命。 */
  bombImmunityMs: 900,
  /** 暴击：概率和加分。 */
  criticalChance: 0.07,
  criticalBonus: 20,
  /** 靠生命的模式里，每得这么多分补一颗心。 */
  lifeEvery: 500,
  /** 特殊水果的效果时长；冰冻时一切按这个倍数变慢。 */
  freezeMs: 5000,
  freezeScale: 0.4,
  doubleMs: 8000,
  stormMs: 4000,
  /** 狂热香蕉：每次增加的时长（可累加），两侧每隔多久各涌出一个水果。 */
  frenzyMs: 6000,
  frenzyIntervalMs: 240,
  /** 切中大洲特有水果：每次增加的时长（可累加）、变大变小的过渡时间；变大的倍数在设置里。 */
  growMs: 5000,
  growEaseMs: 220,
  stormIntervalMs: 170,
  /** 巨型水果的停留时间、同一只手两次计分的最短间隔、最多切几刀。 */
  finaleMs: 4500,
  giantHitMs: 90,
  giantMaxHits: 40,
  /** 切中金苹果增加、限时挑战中切到炸弹减少的时间。 */
  goldenBonusMs: 3000,
  bombPenaltyMs: 5000,
  /** 同一只手在这段时间内连续切中，算一刀多切；从第几个开始有奖励，每个加多少分。 */
  multiWindowMs: 300,
  multiFrom: 3,
  multiBonus: 10,
  /** 开局先等一会儿再抛第一波。 */
  firstWaveMs: 600,
} as const;
