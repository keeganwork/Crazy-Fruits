import { CUSTOM_PREFIX, singleKey, TRACKS, type MusicChoice, type TrackSpec } from '../../shared/config/themes';
import { CUSTOM_TRACKS, MUSIC } from '../assets/files';
import { decode } from './AudioManager';

const VOLUME = 0.42;
const DUCKED = 0.13;
const FADE_S = 0.7;
/** 对局中内置曲子循环几遍后换下一首；自己添加的歌一般较长，放一遍。 */
const LOOPS = 2;
const PRELOAD_S = 12;

type Mood = 'menu' | 'game';

interface Playing {
  track: TrackSpec;
  source: AudioBufferSourceNode;
  gain: GainNode;
  /** 换曲时刻；首页曲和固定的一首一直循环。 */
  endsAt: number;
}

const isOwn = (t: TrackSpec) => t.key.startsWith(CUSTOM_PREFIX);

/** 对局选曲：固定了一首就放那首；否则在所选范围里随机，不连续重复。选了“我的音乐”但没有添加时按全部随机。 */
export function pickTrack(
  choice: MusicChoice,
  last: string | null,
  random: () => number = Math.random,
  tracks: readonly TrackSpec[] = TRACKS,
): TrackSpec | null {
  if (choice === 'off') return null;
  const fixed = tracks.find((t) => t.key === singleKey(choice));
  if (fixed) return fixed;
  const pool = trackPool(choice, tracks);
  const fresh = pool.filter((t) => t.key !== last);
  const from = fresh.length > 0 ? fresh : pool;
  return from[Math.floor(random() * from.length)] ?? null;
}

/** 对局中可以轮换的曲子；固定一首时，手动换歌在全部曲子里换。 */
function trackPool(choice: MusicChoice, tracks: readonly TrackSpec[]): readonly TrackSpec[] {
  const game = tracks.filter((t) => t.style !== 'menu');
  const pool = game.filter((t) => (choice === 'custom' ? isOwn(t) : t.style === choice));
  return pool.length > 0 ? pool : game;
}

/** 手动换歌：按列表顺序换到下一首，一直按就能听遍全部。 */
export function nextTrack(choice: MusicChoice, current: string | null, tracks: readonly TrackSpec[] = TRACKS): TrackSpec | null {
  if (choice === 'off') return null;
  const pool = trackPool(choice, tracks);
  return pool[(pool.findIndex((t) => t.key === current) + 1) % pool.length] ?? null;
}

/** 首页曲：自己放了首页音乐就用自己的。 */
export function menuTrack(tracks: readonly TrackSpec[]): TrackSpec | null {
  const menu = tracks.filter((t) => t.style === 'menu');
  return menu.find(isOwn) ?? menu[0] ?? null;
}

/** 背景音乐。整首解码后循环，接缝处没有停顿；同一时刻只保留在用的曲子，控制内存。 */
export class MusicPlayer {
  /** 对局换曲时通知界面显示曲名。 */
  onTrack: ((track: TrackSpec) => void) | null = null;
  private choice: MusicChoice = 'mix';
  private mood: Mood | null = null;
  private current: Playing | null = null;
  private last: string | null = null;
  /** 最近一次要放的曲子，可能还在解码；连按换歌时从它往下数。 */
  private wanted: string | null = null;
  private readonly master: GainNode;
  /** 每次切换加一，过期的加载结果直接丢弃。 */
  private request = 0;
  private preloading = false;
  /** 可选的曲子；解不开的会从里面去掉。 */
  private tracks: TrackSpec[] = [...TRACKS, ...CUSTOM_TRACKS];

  constructor(private readonly ctx: AudioContext) {
    this.master = ctx.createGain();
    this.master.gain.value = VOLUME;
    this.master.connect(ctx.destination);
    setInterval(() => this.tick(), 1000);
  }

  setChoice(choice: MusicChoice): void {
    if (choice === this.choice) return;
    const wasOff = this.choice === 'off';
    this.choice = choice;
    if (choice === 'off') this.stop();
    else if (this.mood && (wasOff || this.mood === 'game')) this.start(this.mood);
  }

  /** 已经在放首页曲时，切换菜单页面不会重头开始。 */
  play(mood: Mood, keep = mood === 'menu'): void {
    const same = this.mood === mood && keep;
    this.mood = mood;
    this.duck(false);
    if (!same) this.start(mood);
  }

  /** 正在放的曲名。 */
  get nowPlaying(): string | null {
    return this.current?.track.name ?? null;
  }

  /** 对局中手动换到下一首，不改设置。 */
  next(): void {
    const track = nextTrack(this.choice, this.wanted, this.tracks);
    if (track && this.mood === 'game') void this.load(track, 'game');
  }

  /** 暂停时压低音乐。 */
  duck(on: boolean): void {
    this.master.gain.setTargetAtTime(on ? DUCKED : VOLUME, this.ctx.currentTime, 0.12);
  }

  private start(mood: Mood): void {
    if (this.choice === 'off') return;
    const track = mood === 'menu' ? menuTrack(this.tracks) : pickTrack(this.choice, this.last, Math.random, this.tracks);
    if (track) void this.load(track, mood);
  }

  private async load(track: TrackSpec, mood: Mood, at = 0): Promise<void> {
    const id = ++this.request;
    this.wanted = track.key;
    try {
      const buffer = await decode(this.ctx, MUSIC[track.key]);
      if (id === this.request) this.begin(track, buffer, mood, at);
    } catch (e) {
      console.warn(`音乐 ${track.key} 加载失败`, e);
      this.tracks = this.tracks.filter((t) => t.key !== track.key);
      // 正要放的这首坏了就换一首；预加载失败的由 tick 重选。
      if (at === 0 && id === this.request) this.start(mood);
    } finally {
      this.preloading = false;
    }
  }

  private begin(track: TrackSpec, buffer: AudioBuffer, mood: Mood, at: number): void {
    const start = Math.max(at, this.ctx.currentTime + 0.02);
    this.fadeOut(start);
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(1, start + (mood === 'menu' ? FADE_S : 0.05));
    source.connect(gain).connect(this.master);
    source.start(start);
    this.current = { track, source, gain, endsAt: mood === 'menu' || singleKey(this.choice) !== null ? Infinity : start + buffer.duration * (isOwn(track) ? 1 : LOOPS) };
    if (mood === 'game') {
      this.last = track.key;
      this.onTrack?.(track);
    }
  }

  private tick(): void {
    const c = this.current;
    if (!c || this.preloading || this.mood !== 'game' || c.endsAt - this.ctx.currentTime > PRELOAD_S) return;
    const next = pickTrack(this.choice, this.last, Math.random, this.tracks);
    if (!next) return;
    this.preloading = true;
    void this.load(next, 'game', c.endsAt);
  }

  private stop(): void {
    this.request++;
    this.fadeOut(this.ctx.currentTime);
  }

  private fadeOut(at: number): void {
    const c = this.current;
    if (!c) return;
    this.current = null;
    c.gain.gain.cancelScheduledValues(at);
    c.gain.gain.setValueAtTime(1, at);
    c.gain.gain.linearRampToValueAtTime(0.0001, at + FADE_S);
    c.source.stop(at + FADE_S + 0.05);
  }
}
