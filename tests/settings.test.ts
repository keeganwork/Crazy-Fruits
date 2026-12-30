import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { sanitizeSettings, upgradeSettings } from '../game/platform/storage';
import { DEFAULT_SETTINGS, durationLabel, FRUIT_SIZES, MODES } from '../shared/config/game';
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
    const chosen = { ...DEFAULT_SETTINGS, classicSeconds: 0, frenzySeconds: 45, fruitSize: 1.5 };
    expect(sanitizeSettings(upgradeSettings(chosen))).toEqual(chosen);
  });
});

describe('手机页面', () => {
  const html = readFileSync(resolve(import.meta.dirname, '../android/app/src/main/assets/lan/index.html'), 'utf8');
  const part = html.slice(html.indexOf('const LEVELS'), html.indexOf('const view ='));
  const page = new Function(`${part}; return { SETTINGS, DEFAULTS, toValue };`)() as {
    SETTINGS: [keyof Settings, string, Record<string, string>][];
    DEFAULTS: Partial<Settings>;
    toValue(text: string): unknown;
  };

  it('每个选项发到电视后都能生效', () => {
    for (const [key, , choices] of page.SETTINGS) {
      for (const v of Object.keys(choices)) {
        // 打包时没有自己的音乐也允许选“我的音乐”。
        expect(sanitizeSettings({ [key]: page.toValue(v) })[key], `${key}=${v}`).toBe(page.toValue(v));
      }
    }
  });

  it('默认值和可选项与电视一致', () => {
    expect(DEFAULT_SETTINGS).toMatchObject(page.DEFAULTS);
    const options = (key: string) => page.SETTINGS.find(([k]) => k === key)![2];
    expect(options('fruitSize')).toEqual(Object.fromEntries(FRUIT_SIZES));
    for (const { durationKey, durations } of Object.values(MODES)) {
      expect(options(durationKey)).toEqual(Object.fromEntries(durations.map((s) => [s, durationLabel(s)])));
    }
  });
});
