import { BOMB_RADIUS, ENDEMICS, FRUITS, GAME_HEIGHT, GAME_WIDTH, MAX_FRUIT_RADIUS, RULES, SPECIALS, type DifficultySpec, type FruitSpec, type ModeSpec } from '../../shared/config/game';

export interface SpawnSpec {
  kind: 'fruit' | 'bomb' | 'giant';
  /** 水果种类；炸弹为 'bomb'。 */
  type: string;
  radius: number;
  points: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  spin: number;
}

const MARGIN = 260;
const SIDES = ['left', 'bottom', 'right'] as const;
type Side = (typeof SIDES)[number];
/** 从两侧飞入时的起点高度范围。 */
const SIDE_Y = [420, 840] as const;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** 决定什么时候抛、抛什么、往哪抛。 */
export class Spawner {
  private nextWaveAt: number = RULES.firstWaveMs;

  constructor(
    private readonly spec: DifficultySpec,
    private readonly mode: ModeSpec,
    private readonly random: () => number = Math.random,
    /** 设置里选的水果大小。 */
    private readonly fruitSize = 1,
  ) {}

  /** scale：水果当前的放大倍数，决定从多远的画面外飞入、最高飞到哪里。 */
  update(elapsedMs: number, scale = 1): SpawnSpec[] {
    if (elapsedMs < this.nextWaveAt) return [];
    const ramp = Math.min(1, elapsedMs / this.spec.rampMs);
    this.nextWaveAt = elapsedMs + lerp(...this.spec.waveIntervalMs, ramp) * this.mode.intervalScale * lerp(0.85, 1.15, this.random());

    const max = Math.round(lerp(...this.spec.maxPerWave, ramp));
    const fruits = 1 + this.mode.extraPerWave + Math.floor(this.random() * max);
    const withBomb = this.random() < lerp(...this.spec.bombChance, ramp) * this.mode.bombScale;
    return this.wave(fruits, withBomb, scale);
  }

  /** 同一波轮流从左、下、右飞入；同一方向的目标各占一条通道，起抛时不会叠在一起。 */
  private wave(fruits: number, withBomb: boolean, scale: number): SpawnSpec[] {
    const total = fruits + (withBomb ? 1 : 0);
    const { specials, specialChance } = this.mode;
    const special = this.random() < specialChance ? specials[Math.floor(this.random() * specials.length)] : null;
    // 第几个水果换成特殊水果、大洲特有水果；撞在一起时后者顺延，一波只有一个水果时让给前者。
    const swaps = new Map<number, FruitSpec>();
    if (this.random() < this.mode.endemicChance) {
      const all = Object.values(ENDEMICS);
      swaps.set(Math.floor(this.random() * fruits), all[Math.floor(this.random() * all.length)]);
    }
    if (special) {
      const at = Math.floor(this.random() * fruits);
      const moved = swaps.get(at);
      if (moved && fruits > 1) swaps.set((at + 1) % fruits, moved);
      swaps.set(at, SPECIALS[special]);
    }
    let nth = 0;
    const bombAt = withBomb ? Math.floor(this.random() * total) : -1;
    // 起始方向随机，只有一两个目标时也不会总偏向某一侧。
    const first = Math.floor(this.random() * SIDES.length);
    const sides = Array.from({ length: total }, (_, i) => SIDES[(first + i) % SIDES.length]);
    return sides.map((side, i) => {
      const lanes = sides.filter((s) => s === side).length;
      const lane = sides.slice(0, i).filter((s) => s === side).length;
      const at = (lane + lerp(0.25, 0.75, this.random())) / lanes;
      if (i === bombAt) {
        return this.launch({ kind: 'bomb', type: 'bomb', radius: BOMB_RADIUS, points: 0 }, side, at, 1);
      }
      return this.fruit(side, at, swaps.get(nth++) ?? this.anyFruit(), scale);
    });
  }

  /** 水果雨、狂热时额外的一个水果，不带炸弹。 */
  extra(scale = 1, side: Side = SIDES[Math.floor(this.random() * SIDES.length)]): SpawnSpec {
    return this.fruit(side, this.random(), this.anyFruit(), scale);
  }

  private anyFruit(): FruitSpec {
    return FRUITS[Math.floor(this.random() * FRUITS.length)];
  }

  private fruit(side: Side, at: number, f: FruitSpec, scale: number): SpawnSpec {
    return this.launch({ kind: 'fruit', type: f.key, radius: f.radius * this.fruitSize, points: f.points }, side, at, scale);
  }

  /** at 是 0–1 的通道位置：下方决定横坐标，两侧决定高度。 */
  private launch(base: Pick<SpawnSpec, 'kind' | 'type' | 'radius' | 'points'>, side: Side, at: number, scale: number): SpawnSpec {
    const radius = Math.min(base.radius * scale, MAX_FRUIT_RADIUS);
    const bottom = side === 'bottom';
    const x = bottom ? lerp(MARGIN, GAME_WIDTH - MARGIN, at) : side === 'left' ? -radius : GAME_WIDTH + radius;
    // 变大以后，两侧的起点要低一些，才有向上抛的余地。
    const y = bottom ? GAME_HEIGHT + radius : Math.max(lerp(...SIDE_Y, at), radius + 130);
    // 最高点：两侧飞入的从起点再向上抛一段。
    // 大水果的最高点要压低一些，整个留在画面内。
    const apex = Math.max(radius + 10, bottom ? lerp(200, 460, this.random()) : y - lerp(120, 280, this.random()));
    const vy = -Math.sqrt(2 * RULES.gravity * (y - apex));
    // 从起抛到落出画面底部的时间。
    const airTime = (-vy + Math.sqrt(vy * vy + 2 * RULES.gravity * (GAME_HEIGHT + radius - y))) / RULES.gravity;
    // 落点都在画面内：下方抛的偏向中央；两侧飞入的越过大半个屏幕。
    const across = GAME_WIDTH * lerp(0.4, 0.8, this.random());
    const landing = bottom
      ? lerp(x, GAME_WIDTH / 2 + (this.random() - 0.5) * 900, lerp(0.2, 0.7, this.random()))
      : side === 'left' ? across : GAME_WIDTH - across;
    return { ...base, x, y, vx: (landing - x) / airTime, vy, spin: lerp(-2.5, 2.5, this.random()) };
  }
}
