export type BackgroundKey = 'dojo' | 'bamboo' | 'ink' | 'beach' | 'canyon' | 'neon';
/** random：每次回到首页换一张。 */
export type BackgroundChoice = BackgroundKey | 'random';

export interface BackgroundSpec {
  key: BackgroundKey;
  name: string;
  /** 飘落物的颜色。 */
  drift: number;
  /** 背景是平面墙时，水果在上面投下影子。 */
  wall?: boolean;
}

export const BACKGROUNDS: readonly BackgroundSpec[] = [
  { key: 'dojo', name: '木板道场', drift: 0xffd9a0, wall: true },
  { key: 'bamboo', name: '竹林晨光', drift: 0xb8e068 },
  { key: 'ink', name: '水墨山河', drift: 0xe88a92 },
  { key: 'beach', name: '夏日海滩', drift: 0xffffff },
  { key: 'canyon', name: '大峡谷日落', drift: 0xffb870 },
  { key: 'neon', name: '霓虹都市', drift: 0x7fe3ff },
];

export type MusicStyle = 'sport' | 'kungfu' | 'custom';
/** custom：只放自己添加的音乐；track:<曲目 key>：固定放这一首。 */
export type MusicChoice = 'mix' | MusicStyle | 'off' | `track:${string}`;
const SINGLE_PREFIX = 'track:';
export const single = (key: string): MusicChoice => `${SINGLE_PREFIX}${key}` as MusicChoice;
/** 固定放一首时是哪首，否则为 null。 */
export const singleKey = (choice: MusicChoice): string | null => (choice.startsWith(SINGLE_PREFIX) ? choice.slice(SINGLE_PREFIX.length) : null);
export const MUSIC_MODES: readonly (readonly [MusicChoice, string])[] = [
  ['mix', '全部随机'], ['sport', '动感'], ['kungfu', '功夫'], ['custom', '我的音乐'], ['off', '关'],
];

export interface TrackSpec {
  /** 内置曲是 game/assets/music/<key>.ogg；自己添加的是 custom:<music/ 下的路径>。 */
  key: string;
  name: string;
  style: MusicStyle | 'menu';
}

export const TRACKS: readonly TrackSpec[] = [
  { key: 'fruit-market', name: '水果市集', style: 'menu' },
  { key: 'juice-rush', name: '果汁冲刺', style: 'sport' },
  { key: 'full-heat', name: '热力全开', style: 'sport' },
  { key: 'field-sprint', name: '极速闪切', style: 'sport' },
  { key: 'mountain-gate', name: '山门晨练', style: 'kungfu' },
  { key: 'drunken-step', name: '醉步', style: 'kungfu' },
  { key: 'arena-showdown', name: '擂台争锋', style: 'kungfu' },
];

/** 自己添加的音乐支持的格式。要和 game/assets/files.ts 里的匹配规则一致。 */
export const AUDIO_FORMATS = ['mp3', 'mp4', 'm4a', 'aac', 'ogg', 'opus', 'wav', 'flac', 'webm'] as const;
export const CUSTOM_PREFIX = 'custom:';

/** path 是 music/ 下的相对路径：子目录决定用途，文件名就是曲名。 */
export function customTrack(path: string): TrackSpec {
  const parts = path.split('/');
  const folder = parts.length > 1 ? parts[0] : '';
  const style = folder === 'menu' || folder === 'sport' || folder === 'kungfu' ? folder : 'custom';
  return { key: CUSTOM_PREFIX + path, name: parts[parts.length - 1].replace(/\.\w+$/, ''), style };
}
