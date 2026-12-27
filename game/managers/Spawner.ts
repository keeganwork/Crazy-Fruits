import { BOMB_RADIUS, FRUITS, GAME_HEIGHT, GAME_WIDTH, RULES, SPECIALS, type DifficultySpec, type FruitSpec, type ModeSpec } from '../../shared/config/game';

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
  ) {}

  update(elapsedMs: number): SpawnSpec[] {
    if (elapsedMs < this.nextWaveAt) return [];
    const ramp = Math.min(1, elapsedMs / this.spec.rampMs);
    this.nextWaveAt = elapsedMs + lerp(...this.spec.waveIntervalMs, ramp) * this.mode.intervalScale * lerp(0.85, 1.15, this.random());

    const max = Math.round(lerp(...this.spec.maxPerWave, ramp));
    const fruits = 1 + this.mode.extraPerWave + Math.floor(this.random() * max);
    const withBomb = this.random() < lerp(...this.spec.bombChance, ramp) * this.mode.bombScale;
    return this.wave(fruits, withBomb);
  }

  /** 同一波轮流从左、下、右飞入；同一方向的目标各占一条通道，起抛时不会叠在一起。 */
  private wave(fruits: number, withBomb: boolean): SpawnSpec[] {
    const total = fruits + (withBomb ? 1 : 0);
    const { specials, specialChance } = this.mode;
    const special = this.random() < specialChance ? specials[Math.floor(this.random() * specials.length)] : null;
    // 数到第几个水果时换成特殊水果。
    let untilSpecial = special ? Math.floor(this.random() * fruits) : -1;
    const bombAt = withBomb ? Math.floor(this.random() * total) : -1;
    // 起始方向随机，只有一两个目标时也不会总偏向某一侧。
    const first = Math.floor(this.random() * SIDES.length);
    const sides = Array.from({ length: total }, (_, i) => SIDES[(first + i) % SIDES.length]);
    return sides.map((side, i) => {
      const lanes = sides.filter((s) => s === side).length;
      const lane = sides.slice(0, i).filter((s) => s === side).length;
      const at = (lane + lerp(0.25, 0.75, this.random())) / lanes;
      if (i === bombAt) {
        return this.launch({ kind: 'bomb', type: 'bomb', radius: BOMB_RADIUS, points: 0 }, side, at);
      }
      return this.fruit(side, at, special && untilSpecial-- === 0 ? SPECIALS[special] : this.anyFruit());
    });
  }

  /** 水果雨中的一个水果，不带炸弹。 */
  extra(): SpawnSpec {
    const side = SIDES[Math.floor(this.random() * SIDES.length)];
    return this.fruit(side, this.random(), this.anyFruit());
  }

  private anyFruit(): FruitSpec {
    return FRUITS[Math.floor(this.random() * FRUITS.length)];
  }

  private fruit(side: Side, at: number, f: FruitSpec): SpawnSpec {
    return this.launch({ kind: 'fruit', type: f.key, radius: f.radius, points: f.points }, side, at);
  }

  /** at 是 0–1 的通道位置：下方决定横坐标，两侧决定高度。 */
  private launch(base: Pick<SpawnSpec, 'kind' | 'type' | 'radius' | 'points'>, side: Side, at: number): SpawnSpec {
    const bottom = side === 'bottom';
    const x = bottom ? lerp(MARGIN, GAME_WIDTH - MARGIN, at) : side === 'left' ? -base.radius : GAME_WIDTH + base.radius;
    const y = bottom ? GAME_HEIGHT + base.radius : lerp(...SIDE_Y, at);
    // 最高点：两侧飞入的从起点再向上抛一段。
    // 大水果的最高点要压低一些，整个留在画面内。
    const apex = Math.max(base.radius + 10, bottom ? lerp(200, 460, this.random()) : y - lerp(120, 280, this.random()));
    const vy = -Math.sqrt(2 * RULES.gravity * (y - apex));
    // 从起抛到落出画面底部的时间。
    const airTime = (-vy + Math.sqrt(vy * vy + 2 * RULES.gravity * (GAME_HEIGHT + base.radius - y))) / RULES.gravity;
    // 落点都在画面内：下方抛的偏向中央；两侧飞入的越过大半个屏幕。
    const across = GAME_WIDTH * lerp(0.4, 0.8, this.random());
    const landing = bottom
      ? lerp(x, GAME_WIDTH / 2 + (this.random() - 0.5) * 900, lerp(0.2, 0.7, this.random()))
      : side === 'left' ? across : GAME_WIDTH - across;
    return { ...base, x, y, vx: (landing - x) / airTime, vy, spin: lerp(-2.5, 2.5, this.random()) };
  }
}
