import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ALL_FRUITS } from '../shared/config/game';
import { AUDIO_FORMATS, BACKGROUNDS, customTrack, single, TRACKS, type TrackSpec } from '../shared/config/themes';
import { menuTrack, nextTrack, pickTrack } from '../game/managers/MusicPlayer';
import { sanitizeSettings } from '../game/platform/storage';

const asset = (path: string) => existsSync(resolve(import.meta.dirname, '../game/assets', path));

describe('选曲', () => {
  it('只在所选风格里选，不连续重复', () => {
    for (const style of ['sport', 'kungfu'] as const) {
      let last: string | null = null;
      for (let i = 0; i < 40; i++) {
        const track: TrackSpec = pickTrack(style, last)!;
        expect(track.style).toBe(style);
        expect(track.key).not.toBe(last);
        last = track.key;
      }
    }
  });

  it('混合时两种风格都会出现，首页曲不会出现', () => {
    const styles = new Set(Array.from({ length: 20 }, (_, i) => pickTrack('mix', null, () => i / 20)!.style));
    expect([...styles].sort()).toEqual(['kungfu', 'sport']);
  });

  it('固定一首时只放那首；那首不在了就随机', () => {
    for (let i = 0; i < 5; i++) expect(pickTrack(single('drunken-step'), 'drunken-step')!.key).toBe('drunken-step');
    expect(pickTrack(single('custom:没了.mp3'), null)).not.toBeNull();
    expect(sanitizeSettings({ music: single('drunken-step') }).music).toBe('track:drunken-step');
    expect(sanitizeSettings({ music: single('custom:没了.mp3') }).music).toBe('mix');
  });

  it('手动换歌按顺序走遍所选范围', () => {
    const walk = (choice: Parameters<typeof nextTrack>[0], n: number) => {
      const seen: string[] = [];
      for (let i = 0; i < n; i++) seen.push(nextTrack(choice, seen.at(-1) ?? null)!.key);
      return new Set(seen);
    };
    expect(walk('kungfu', 3).size).toBe(3);
    expect(walk('mix', 6).size).toBe(6);
    expect(walk(single('juice-rush'), 6).size).toBe(6);
    expect(nextTrack('off', null)).toBeNull();
  });

  it('关闭音乐时不选曲', () => {
    expect(pickTrack('off', null)).toBeNull();
  });
});

describe('自己添加的音乐', () => {
  const own = ['跑.mp3', 'sport/冲.M4A', 'menu/首页.ogg'].map(customTrack);
  const all = [...TRACKS, ...own];

  it('子目录决定用途，文件名是曲名', () => {
    expect(own.map((t) => [t.name, t.style])).toEqual([['跑', 'custom'], ['冲', 'sport'], ['首页', 'menu']]);
  });

  it('“我的音乐”只放自己的对局曲，没有时按全部随机', () => {
    const picked = new Set(Array.from({ length: 10 }, (_, i) => pickTrack('custom', null, () => i / 10, all)!.name));
    expect([...picked].sort()).toEqual(['冲', '跑']);
    expect(pickTrack('custom', null)).not.toBeNull();
  });

  it('首页优先用自己的曲子', () => {
    expect(menuTrack(all)!.name).toBe('首页');
    expect(menuTrack(TRACKS)!.key).toBe('fruit-market');
  });
});

describe('音频格式', () => {
  it('打包时的匹配规则和格式清单一致', () => {
    const source = readFileSync(resolve(import.meta.dirname, '../game/assets/files.ts'), 'utf8');
    const listed = source.match(/\*\.\{([^}]+)\}/)![1].split(',');
    expect(listed.sort()).toEqual([...AUDIO_FORMATS, ...AUDIO_FORMATS.map((f) => f.toUpperCase())].sort());
  });
});

describe('外观设置', () => {
  it('保留合法的音乐和背景，旧版本或损坏的值用默认值', () => {
    expect(sanitizeSettings({ music: 'kungfu', background: 'random' })).toMatchObject({ music: 'kungfu', background: 'random' });
    expect(sanitizeSettings({ sound: false })).toMatchObject({ sound: false, music: 'mix', background: 'dojo' });
    expect(sanitizeSettings({ music: 'x', background: 'y' } as never)).toMatchObject({ music: 'mix', background: 'dojo' });
  });
});

describe('资源文件齐全', () => {
  it.each(TRACKS.map((t) => t.key))('音乐 %s', (key) => expect(asset(`music/${key}.ogg`)).toBe(true));
  it.each(BACKGROUNDS.map((b) => b.key))('背景 %s', (key) => {
    expect(asset(`backgrounds/${key}.webp`)).toBe(true);
    expect(asset(`backgrounds/thumbs/${key}.webp`)).toBe(true);
  });
  it.each(ALL_FRUITS.map((f) => f.key))('水果 %s', (key) => expect(asset(`art/${key}.webp`)).toBe(true));
});
