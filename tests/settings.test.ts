import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { sanitizeSettings, upgradeSettings } from '../game/platform/storage';
import { DEFAULT_SETTINGS, durationLabel, FRUIT_SIZES, GROW_SCALES, MODES } from '../shared/config/game';
import type { Settings } from '../shared/types/game';

describe('旧版本的设置', () => {
  it('没改过的时长换成新的默认值，其余保留', () => {
    const s = sanitizeSettings(upgradeSettings({ classicSeconds: 0, timedSeconds: 60, frenzySeconds: 45, sound: false }));
    expect(s).toMatchObject({ classicSeconds: 60, timedSeconds: 60, frenzySeconds: 60, fruitSize: 1, sound: false });
  });

  it('改过的时长保留', () => {
    const s = sanitizeSettings(upgradeSettings({ classicSeconds: 180, timedSeconds: 90, frenzySeconds: 30 }));
    expect(s).toMatchObject({ classicSeconds: 180, timedSeconds: 90, frenzySeconds: 30 });
  });

  it('升级以后再选不限时、45 秒，不会被改掉', () => {
    const chosen = { ...DEFAULT_SETTINGS, classicSeconds: 0, frenzySeconds: 45, fruitSize: 1.5, growScale: 2.6 };
    expect(sanitizeSettings(upgradeSettings(chosen))).toEqual(chosen);
  });
});

describe('可选的倍数', () => {
  it('水果大小 1 到 2 倍每档 0.1；变大 2 到 4 倍每档 0.2', () => {
    expect(FRUIT_SIZES.map(([v]) => v)).toEqual([1, 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 1.9, 2]);
    expect(GROW_SCALES.map(([v]) => v)).toEqual([2, 2.2, 2.4, 2.6, 2.8, 3, 3.2, 3.4, 3.6, 3.8, 4]);
  });
});

describe('手机页面', () => {
  const html = readFileSync(resolve(import.meta.dirname, '../android/app/src/main/assets/lan/index.html'), 'utf8');
  const part = html.slice(html.indexOf('const LEVELS'), html.indexOf('const view ='));
  const page = new Function(`${part}; return { SETTINGS, DEFAULTS, toValue };`)() as {
    SETTINGS: [keyof Settings, string, Record<string, string> | [string, string][]][];
    DEFAULTS: Partial<Settings>;
    toValue(text: string): unknown;
  };

  const entries = (c: Record<string, string> | [string, string][]) => (Array.isArray(c) ? c : Object.entries(c));

  it('每个选项发到电视后都能生效', () => {
    for (const [key, , choices] of page.SETTINGS) {
      for (const v of entries(choices).map(([k]) => k)) {
        // 打包时没有自己的音乐也允许选“我的音乐”。
        expect(sanitizeSettings({ [key]: page.toValue(v) })[key], `${key}=${v}`).toBe(page.toValue(v));
      }
    }
  });

  it('默认值和可选项与电视一致', () => {
    expect(DEFAULT_SETTINGS).toMatchObject(page.DEFAULTS);
    const options = (key: string) => page.SETTINGS.find(([k]) => k === key)![2];
    const same = (key: string, list: readonly (readonly [number, string])[]) => expect(options(key)).toEqual(list.map(([v, name]) => [String(v), name]));
    same('fruitSize', FRUIT_SIZES);
    same('growScale', GROW_SCALES);
    for (const { durationKey, durations } of Object.values(MODES)) {
      expect(options(durationKey)).toEqual(Object.fromEntries(durations.map((s) => [s, durationLabel(s)])));
    }
  });
});
