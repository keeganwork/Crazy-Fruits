import { describe, expect, it } from 'vitest';
import { GameSession, type GameEvent, type Target } from '../game/core/GameSession';
import { segmentDistance } from '../game/collision/geometry';
import { ALL_FRUITS, BOMB_RADIUS, CONTINENTS, DIFFICULTIES, ENDEMICS, FRUIT_SIZES, FRUITS, GAME_HEIGHT, GAME_WIDTH, RULES } from '../shared/config/game';
import type { Difficulty, GameMode } from '../shared/types/game';
import type { SlashSegment } from '../shared/types/motion';
import { seeded } from './helpers';

const cut = (x: number, y: number): SlashSegment => ({
  player: 0, hand: 'right', from: { x: x - 200, y }, to: { x: x + 200, y }, durationMs: 0,
});
const place = (s: GameSession, over: Partial<Target>): Target => {
  const t: Target = {
    id: 1000 + s.targets.length, kind: 'fruit', type: 'apple', radius: 80, points: 10,
    x: 900, y: 500, vx: 0, vy: 0, spin: 0, rotation: 0, sliced: false, scale: 1, ...over,
  };
  s.targets.push(t);
  return t;
};
/** 随机数固定为 0.5：不会暴击，结果可预期。 */
const game = (mode: GameMode, difficulty: Difficulty) => new GameSession(mode, difficulty, () => 0.5);
const types = (e: GameEvent[]) => e.map((x) => x.type);

describe('碰撞几何', () => {
  it('相交为 0，平行为间距', () => {
    const p = (x: number, y: number) => ({ x, y });
    expect(segmentDistance(p(0, 0), p(10, 10), p(0, 10), p(10, 0))).toBe(0);
    expect(segmentDistance(p(0, 0), p(10, 0), p(0, 5), p(10, 5))).toBe(5);
    expect(segmentDistance(p(0, 0), p(0, 0), p(3, 4), p(3, 4))).toBe(5);
  });
});

describe('经典模式规则', () => {
  it('一刀切中多个水果，每个只计一次分', () => {
    const s = game('classic', 'normal');
    place(s, { x: 800 });
    place(s, { x: 1000 });
    expect(types(s.slash([cut(900, 500), cut(900, 500)]))).toEqual(['slice', 'slice']);
    expect(s.score.score).toBe(20);
    expect(s.score.combo).toBe(2);
    expect(s.targets).toHaveLength(0);
  });

  it('第 3 连击起有奖励，超时后连击中断', () => {
    const s = game('classic', 'normal');
    for (let i = 0; i < 3; i++) {
      place(s, {});
      s.slash([cut(900, 500)]);
      // 隔开一点，不算一刀多切。
      s.elapsedMs += RULES.multiWindowMs + 1;
    }
    expect(s.score.score).toBe(10 + 10 + 15);
    s.score.update(s.elapsedMs + RULES.comboWindowMs + 1);
    expect(s.score.combo).toBe(0);
    expect(s.score.maxCombo).toBe(3);
  });

  it('没碰到的不算切中', () => {
    const s = game('classic', 'normal');
    place(s, { y: 700 });
    expect(s.slash([cut(900, 500)])).toEqual([]);
  });

  it('快速下落的水果按识别延迟回溯，不会因慢几十毫秒而切空', () => {
    const s = game('classic', 'normal');
    place(s, { y: 620, vy: 1200 });
    expect(s.slash([cut(900, 500)])).toEqual([]);
    expect(types(s.slash([{ ...cut(900, 500), durationMs: 100 }]))).toEqual(['slice']);
  });

  it('切到炸弹扣一颗心并中断连击；短时间内不连扣', () => {
    const s = game('classic', 'normal');
    place(s, { kind: 'bomb', type: 'bomb', points: 0 });
    place(s, { kind: 'bomb', type: 'bomb', points: 0, x: 1000 });
    expect(types(s.slash([cut(900, 500)]))).toEqual(['bomb']);
    expect(s.lives!.lives).toBe(DIFFICULTIES.normal.lives - 1);
    expect(s.bombs).toBe(1);
  });

  it('漏掉水果扣心，漏掉炸弹不扣，心用完结束', () => {
    const s = game('classic', 'hard');
    place(s, { kind: 'bomb', type: 'bomb', y: 1300, vy: 100 });
    s.update(1);
    expect(s.lives!.lives).toBe(3);
    for (let i = 0; i < 3; i++) place(s, { y: 1300, vy: 100 });
    expect(types(s.update(1))).toEqual(['miss', 'miss', 'miss', 'over']);
    expect(s.over).toBe(true);
    expect(s.update(16)).toEqual([]);
    expect(s.slash([cut(900, 500)])).toEqual([]);
  });

  it.each(['easy', 'normal', 'hard'] as const)('%s：水果都会飞进可切范围，进来后不再出左右边界', (difficulty) => {
    const s = new GameSession('classic', difficulty, seeded(7), 0);
    const top = new Map<number, number>();
    const entered = new Set<number>();
    for (let ms = 0; ms < 180_000; ms += 16) {
      s.lives!.lives = 99;
      s.update(16);
      for (const t of s.targets) {
        const inside = t.x > t.radius && t.x < GAME_WIDTH - t.radius;
        if (inside) entered.add(t.id);
        else expect(entered.has(t.id)).toBe(false);
        if (inside) top.set(t.id, Math.min(top.get(t.id) ?? Infinity, t.y));
      }
    }
    const done = [...top].filter(([id]) => !s.targets.some((t) => t.id === id)).map(([, y]) => y);
    expect(done.length).toBeGreaterThan(80);
    expect(Math.min(...done)).toBeGreaterThan(130);
    expect(Math.max(...done)).toBeLessThan(730);
  });

  it('一波三个以上时，左、右、下同时出现', () => {
    const s = new GameSession('frenzy', 'normal', seeded(11));
    for (let ms = 0; ms <= RULES.firstWaveMs + 32; ms += 16) {
      const spawned = s.update(16).flatMap((e) => (e.type === 'spawn' ? [e.target] : []));
      if (spawned.length === 0) continue;
      expect(spawned.length).toBeGreaterThanOrEqual(3);
      expect(spawned.some((t) => t.x < 0 && t.vx > 0)).toBe(true);
      expect(spawned.some((t) => t.x > GAME_WIDTH && t.vx < 0)).toBe(true);
      expect(spawned.some((t) => t.y > GAME_HEIGHT)).toBe(true);
      return;
    }
    throw new Error('没有出第一波');
  });

  it('不操作时一局会自然结束', () => {
    const s = new GameSession('classic', 'normal', seeded(1));
    let ms = 0;
    while (!s.over && ms < 120_000) {
      s.update(16);
      ms += 16;
    }
    expect(s.over).toBe(true);
    expect(s.result(123, 2)).toMatchObject({ mode: 'classic', players: 2, score: 0, playedAt: 123 });
  });
});

describe('默认大小', () => {
  it('没切中特有水果时，水果按原始大小出现', () => {
    for (const f of [...FRUITS, ...Object.values(ENDEMICS)]) expect(f.radius).toBeLessThanOrEqual(108);
    for (const mode of ['classic', 'timed', 'frenzy'] as const) {
      const s = new GameSession(mode, 'normal', seeded(3));
      for (let ms = 0; ms < 20_000; ms += 16) {
        if (s.lives) s.lives.lives = 99;
        s.update(16);
        for (const t of s.targets) expect(t.scale).toBe(1);
      }
    }
  });
});

describe('水果大小设置', () => {
  it.each(FRUIT_SIZES.flatMap(([size]) => [2, 3, 4].map((g) => [size, g])))('%s 倍、变大 %s 倍：水果按比例，炸弹和巨型水果不变；再变大时仍能飞进画面', (size, growScale) => {
    const spawned = (fruitSize: number, grow: boolean) => {
      const s = new GameSession('timed', 'hard', seeded(9), 40, fruitSize, growScale);
      const seen: { t: Target; top: number }[] = [];
      while (!s.over) {
        if (grow && s.growRemainingMs < 1000 && s.targets.every((t) => t.kind !== 'giant')) {
          place(s, { type: 'durian' });
          s.slash([cut(900, 500)]);
        }
        for (const e of s.update(16)) if (e.type === 'spawn') seen.push({ t: e.target, top: e.target.y });
        for (const x of seen) x.top = Math.min(x.top, x.t.y);
      }
      return seen;
    };
    const base = (type: string) => ALL_FRUITS.find((f) => f.key === type)!.radius;
    const plain = spawned(size, false);
    for (const { t } of plain) {
      expect(t.radius).toBeCloseTo(t.kind === 'bomb' ? BOMB_RADIUS : base(t.type) * (t.kind === 'giant' ? 1 : size));
    }
    expect(new Set(plain.map((x) => x.t.kind))).toEqual(new Set(['fruit', 'bomb', 'giant']));
    // 最后一两秒出来的、触发变大时顺带切掉的还没飞完，不算。
    const flown = spawned(size, true).slice(0, -20).filter(({ t }) => !t.sliced);
    expect(flown.length).toBeGreaterThan(20);
    for (const { t, top } of flown) {
      expect(Number.isFinite(t.vx + t.vy)).toBe(true);
      expect(top).toBeLessThan(GAME_HEIGHT - 200);
    }
    const s = new GameSession('timed', 'normal', () => 0.5, 60, size, growScale);
    const small = place(s, { radius: 70 * size, vy: -900 });
    const big = place(s, { radius: 108 * size, vy: -900 });
    place(s, { type: 'durian' });
    s.targets.at(-1)!.x = 200;
    s.slash([{ player: 0, hand: 'right', from: { x: 190, y: 500 }, to: { x: 210, y: 500 }, durationMs: 0 }]);
    for (let i = 0; i < 40; i++) s.update(10);
    expect(small.radius * small.scale).toBeCloseTo(Math.min(70 * size * growScale, GAME_HEIGHT / 2));
    expect(big.radius * big.scale).toBeCloseTo(Math.min(108 * size * growScale, GAME_HEIGHT / 2));
  });
});

describe('狂热香蕉', () => {
  const count = (s: GameSession, ms: number) => {
    const spawned: Target[] = [];
    for (let t = 0; t < ms; t += 10) for (const e of s.update(10)) if (e.type === 'spawn') spawned.push(e.target);
    return spawned;
  };
  const eat = (s: GameSession) => {
    place(s, { type: 'frenzy' });
    return s.slash([cut(900, 500)]).filter((e) => e.type === 'special');
  };

  it('切中后 6 秒内水果从两侧大量涌出，没有炸弹，结束后恢复', () => {
    const calm = count(game('frenzy', 'normal'), 6000).length;
    const s = game('frenzy', 'normal');
    expect(eat(s)).toMatchObject([{ special: 'frenzy' }]);
    expect(s.frenzyRemainingMs).toBe(6000);
    const wild = count(s, 6000);
    expect(wild.length).toBeGreaterThan(calm * 2);
    expect(wild.every((t) => t.kind === 'fruit' && t.scale === 1)).toBe(true);
    expect(wild.filter((t) => t.vx > 0).length).toBeGreaterThan(20);
    expect(wild.filter((t) => t.vx < 0).length).toBeGreaterThan(20);
    expect(s.frenzyRemainingMs).toBe(0);
    expect(count(s, 6000).length).toBeLessThan(calm * 1.5);
  });

  it('再切中累加时长；最后的巨型水果出场时停止', () => {
    const s = game('frenzy', 'normal');
    eat(s);
    count(s, 1000);
    eat(s);
    expect(s.frenzyRemainingMs).toBeCloseTo(11_000);
    s.timer!.add(-1e6);
    expect(types(s.update(10))).toContain('finale');
    expect(s.frenzyRemainingMs).toBe(0);
    expect(count(s, 1000)).toHaveLength(0);
  });

  it('只在水果狂欢里出现，而且几乎每局都有', () => {
    const seen = (mode: GameMode, seed: number) => {
      const s = new GameSession(mode, 'normal', seeded(seed));
      s.lives && (s.lives.lives = 999);
      return count(s, 45_000).some((t) => t.type === 'frenzy');
    };
    const games = Array.from({ length: 20 }, (_, i) => i);
    expect(games.filter((i) => seen('frenzy', i)).length).toBeGreaterThanOrEqual(17);
    expect(games.some((i) => seen('classic', i) || seen('timed', i))).toBe(false);
  });
});

describe('大洲特有水果', () => {
  const run = (s: GameSession, ms: number) => {
    for (let t = 0; t < ms; t += 10) s.update(10);
  };

  it('每个大洲都有普通水果和一种特有水果', () => {
    for (const c of Object.keys(CONTINENTS)) {
      expect(FRUITS.filter((f) => f.continent === c).length).toBeGreaterThanOrEqual(3);
      expect(Object.values(ENDEMICS).filter((f) => f.continent === c)).toHaveLength(1);
    }
  });

  it.each(Object.keys(ENDEMICS))('切中 %s，水果变大 2 倍，5 秒后恢复；炸弹不变', (type) => {
    const s = game('classic', 'normal');
    s.lives!.lives = 99;
    place(s, { type });
    expect(types(s.slash([cut(900, 500)]))).toEqual(['slice', 'grow']);
    expect(s.growRemainingMs).toBe(5000);
    const still = place(s, { vy: -900, y: 1000 });
    const bomb = place(s, { kind: 'bomb', type: 'bomb', vy: -900, y: 1000 });
    run(s, 300);
    expect(still.scale).toBe(2);
    expect(bomb.scale).toBe(1);
    run(s, 4600);
    const late = place(s, { vy: -2000, y: 1000 });
    run(s, 50);
    expect(late.scale).toBe(2);
    run(s, 400);
    expect(s.growRemainingMs).toBe(0);
    expect(late.scale).toBe(1);
  });

  it('变大期间再切中，剩余时间直接加 5 秒，可以一直累加', () => {
    const s = game('classic', 'normal');
    s.lives!.lives = 99;
    place(s, { type: 'durian' });
    s.slash([cut(900, 500)]);
    run(s, 2000);
    place(s, { type: 'cacao' });
    expect(s.slash([cut(900, 500)]).find((e) => e.type === 'grow')).toMatchObject({ extended: true });
    expect(s.growRemainingMs).toBeCloseTo(8000);
    place(s, { type: 'kiwano' });
    s.slash([cut(900, 500)]);
    expect(s.growRemainingMs).toBeCloseTo(13_000);
  });

  it('普通水果和其他特殊水果不会让水果变大', () => {
    const s = game('timed', 'normal');
    for (const type of ['apple', 'golden', 'freeze', 'storm', 'double']) place(s, { type });
    s.slash([cut(900, 500)]);
    expect(s.growRemainingMs).toBe(0);
  });

  it('变大后更容易切到', () => {
    const s = game('classic', 'normal');
    place(s, { y: 660 });
    expect(s.slash([cut(900, 500)])).toEqual([]);
    s.targets[0].scale = 2;
    expect(types(s.slash([cut(900, 500)]))).toEqual(['slice']);
  });

  it.each(['classic', 'timed', 'frenzy'] as const)('%s：五种都会出现；一直变大时，水果仍从画面外飞入，中心能进到画面里', (mode) => {
    const seen = new Set<string>();
    for (let seed = 0; seed < 12; seed++) {
      const s = new GameSession(mode, 'normal', seeded(seed));
      const top = new Map<number, number>();
      for (let ms = 0; ms < 40_000; ms += 16) {
        if (s.lives) s.lives.lives = 99;
        if (s.growRemainingMs < 1000 && s.targets.length === 0) {
          place(s, { id: -1, type: 'durian' });
          s.slash([cut(900, 500)]);
        }
        for (const e of s.update(16)) {
          if (e.type !== 'spawn' || e.target.kind !== 'fruit') continue;
          const t = e.target;
          expect([t.x, t.y, t.vx, t.vy].every(Number.isFinite)).toBe(true);
          expect(t.x < 0 || t.x > GAME_WIDTH || t.y > GAME_HEIGHT).toBe(true);
          if (t.type in ENDEMICS) seen.add(t.type);
        }
        for (const t of s.targets) if (t.kind === 'fruit' && t.id > 0) top.set(t.id, Math.min(top.get(t.id) ?? Infinity, t.y));
      }
      const gone = [...top].filter(([id]) => !s.targets.some((t) => t.id === id)).map(([, y]) => y);
      expect(Math.max(...gone)).toBeLessThan(760);
    }
    expect([...seen].sort()).toEqual(Object.keys(ENDEMICS).sort());
  });
});

describe('限时挑战与水果狂欢', () => {
  it('倒计时结束后结束，漏掉水果不惩罚', () => {
    const s = new GameSession('timed', 'normal', seeded(3));
    expect(s.lives).toBeNull();
    const seen = new Set<string>();
    let ms = 0;
    while (!s.over) {
      for (const e of s.update(16)) seen.add(e.type);
      ms += 16;
    }
    expect(ms).toBeCloseTo(60_000 + RULES.finaleMs, -2);
    expect(seen.has('miss')).toBe(false);
  });

  it('金苹果高分并加时间，炸弹减时间且中断连击', () => {
    const s = game('timed', 'normal');
    place(s, { type: 'golden', points: 30 });
    s.slash([cut(900, 500)]);
    expect(s.score.score).toBe(30);
    expect(s.timer!.remainingMs).toBe(63_000);
    place(s, { kind: 'bomb', type: 'bomb', points: 0 });
    s.slash([cut(900, 500)]);
    expect(s.timer!.remainingMs).toBe(58_000);
    expect(s.score.combo).toBe(0);
    expect(s.over).toBe(false);
  });

  it('时间到后巨型水果出场，可以反复切，同一只手有最短间隔', () => {
    const s = game('timed', 'normal');
    s.timer!.remainingMs = 2000;
    place(s, { kind: 'bomb', type: 'bomb', points: 0 });
    place(s, { kind: 'bomb', type: 'bomb', points: 0, x: 300 });
    expect(types(s.slash([cut(900, 500)]))).toEqual(['bomb', 'spawn', 'finale']);
    for (let ms = 0; ms < 1000; ms += 16) s.update(16);
    expect(s.targets.map((t) => t.kind)).toEqual(['giant']);
    const giant = s.targets[0];
    const hit = cut(giant.x, giant.y);
    expect(types(s.slash([hit, hit, { ...hit, hand: 'left' }]))).toEqual(['giant', 'giant']);
    expect(s.over).toBe(false);
    for (let ms = 0; ms < RULES.finaleMs; ms += 16) s.update(16);
    expect(s.over).toBe(true);
  });

  it('冰冻让水果和倒计时变慢，双倍期间得分翻倍，水果雨不带炸弹', () => {
    const s = game('timed', 'normal');
    place(s, { type: 'freeze' });
    expect(types(s.slash([cut(900, 500)]))).toEqual(['slice', 'special']);
    const left = s.timer!.remainingMs;
    s.update(1000);
    expect(left - s.timer!.remainingMs).toBeCloseTo(1000 * RULES.freezeScale);
    const d = game('timed', 'normal');
    place(d, { type: 'double' });
    d.slash([cut(900, 500)]);
    place(d, {});
    expect(d.slash([cut(900, 500)])[0]).toMatchObject({ type: 'slice', gained: 20 });
    const r = game('timed', 'normal');
    place(r, { type: 'storm' });
    r.slash([cut(900, 500)]);
    let rain = 0;
    for (let ms = 0; ms < 500; ms += 16) for (const e of r.update(16)) if (e.type === 'spawn') rain += e.target.kind === 'fruit' ? 1 : 99;
    expect(rain).toBeGreaterThanOrEqual(3);
    expect(rain).toBeLessThan(10);
  });

  it('暴击加分；经典模式分数够了补心，但不超过上限', () => {
    const s = new GameSession('classic', 'normal', () => 0);
    place(s, {});
    expect(s.slash([cut(900, 500)])[0]).toMatchObject({ critical: true, gained: 10 + RULES.criticalBonus });
    const c = game('classic', 'normal');
    place(c, { points: RULES.lifeEvery });
    expect(types(c.slash([cut(900, 500)]))).toEqual(['slice']);
    c.lives!.lose();
    place(c, { points: RULES.lifeEvery });
    expect(types(c.slash([cut(900, 500)]))).toEqual(['slice', 'life']);
    expect(c.lives!.lives).toBe(DIFFICULTIES.normal.lives);
  });

  it('推算的刀尖能切水果，但不会切到炸弹；得分记在切中的玩家名下', () => {
    const s = game('classic', 'normal');
    place(s, { x: 800 });
    place(s, { kind: 'bomb', type: 'bomb', points: 0, x: 1000 });
    expect(types(s.slash([{ ...cut(900, 500), predicted: true, player: 1 }]))).toEqual(['slice']);
    expect(s.playerScores).toEqual([0, 10]);
  });

  it('狂欢没有炸弹，水果明显更密', () => {
    const count = (mode: 'classic' | 'frenzy') => {
      const s = new GameSession(mode, 'normal', seeded(5));
      let fruits = 0;
      for (let ms = 0; ms < 40_000; ms += 16) {
        if (s.lives) s.lives.lives = 99;
        for (const e of s.update(16)) {
          if (e.type !== 'spawn') continue;
          if (mode === 'frenzy') expect(e.target.kind).toBe('fruit');
          if (e.target.kind === 'fruit') fruits++;
        }
      }
      return fruits;
    };
    expect(count('frenzy')).toBeGreaterThan(count('classic') * 3);
  });

  it('一刀切中 3 个有奖励，只算同一只手', () => {
    const three = (segments: SlashSegment[]) => {
      const s = game('classic', 'normal');
      [760, 900, 1040].forEach((x) => place(s, { x }));
      return types(s.slash(segments)).filter((t) => t === 'multi').length;
    };
    expect(three([cut(900, 500)])).toBe(1);
    const narrow = (x: number, player: number) => ({ ...cut(x, 500), from: { x, y: 480 }, to: { x, y: 520 }, player });
    expect(three([narrow(760, 0), narrow(900, 0), narrow(1040, 1)])).toBe(0);
  });
});

describe('自定义时长', () => {
  const run = (s: GameSession) => {
    let ms = 0;
    while (!s.over && ms < 600_000) {
      if (s.lives) s.lives.lives = 99;
      s.update(16);
      ms += 16;
    }
    return ms;
  };

  it('经典模式限时：到点结束，没有巨型水果', () => {
    const s = new GameSession('classic', 'normal', seeded(2), 120);
    expect(run(s)).toBeCloseTo(120_000, -2);
    expect(s.targets.some((t) => t.kind === 'giant')).toBe(false);
  });

  it('三种模式默认都是 1 分钟', () => {
    for (const mode of ['classic', 'timed', 'frenzy'] as const) expect(game(mode, 'normal').timer!.remainingMs).toBe(60_000);
  });

  it('经典模式可以不限时；切炸弹只扣心不减时间', () => {
    expect(new GameSession('classic', 'normal', () => 0.5, 0).timer).toBeNull();
    const s = new GameSession('classic', 'normal', () => 0.5, 60);
    place(s, { kind: 'bomb', type: 'bomb', points: 0 });
    s.slash([cut(900, 500)]);
    expect(s.lives!.lives).toBe(DIFFICULTIES.normal.lives - 1);
    expect(s.timer!.remainingMs).toBe(60_000);
  });

  it.each(['timed', 'frenzy'] as const)('%s 按所选时长结束', (mode) => {
    expect(run(new GameSession(mode, 'normal', seeded(4), 90))).toBeCloseTo(90_000 + RULES.finaleMs, -2);
  });
});
