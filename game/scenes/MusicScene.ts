import { MUSIC_MODES, single, TRACKS, type MusicChoice } from '../../shared/config/themes';
import { CUSTOM_TRACKS } from '../assets/files';
import type { Button } from '../objects/Button';
import type { RemoteKey } from '../platform/keys';
import { BaseScene, CENTER_X } from './BaseScene';

const COLS = 3;
const PER_PAGE = 12;
const MAX_NAME = 11;
const short = (name: string) => (name.length > MAX_NAME ? `${name.slice(0, MAX_NAME - 1)}…` : name);

/** 挑选对局音乐：按下就开始放，所听即所得。 */
export class MusicScene extends BaseScene {
  /** 按对局的方式放，选中后立即试听。 */
  protected override readonly mood = 'game';
  /** 翻页时不打断。 */
  protected override keepMusic = true;

  constructor() {
    super('Music');
  }

  create({ page = 0 }: { page?: number }): void {
    this.setup();
    const { settings, music } = this.services;
    this.title(CENTER_X, 85, '换音乐', 84);
    const now = this.text(CENTER_X, 165, '', 34, { color: '#ffe9a8' });
    const showNow = () => now.setText(settings.music === 'off' ? '音乐已关闭' : music.nowPlaying ? `♪ 正在播放：${music.nowPlaying}` : '');
    music.onTrack = showNow;
    this.events.once('shutdown', () => (music.onTrack = null));

    const choices: { choice: MusicChoice; name: string; button: Button }[] = [];
    const add = (choice: MusicChoice, name: string, x: number, y: number, width: number) => {
      const button = this.button({
        x, y, width, height: 82, fontSize: 36, label: name,
        onPress: () => {
          this.services.update('music', choice);
          refresh();
        },
      });
      choices.push({ choice, name, button });
    };
    const refresh = () => {
      for (const c of choices) c.button.setLabel(settings.music === c.choice ? `✓ ${c.name}` : c.name);
      showNow();
    };

    const modes = MUSIC_MODES.filter(([m]) => m !== 'custom' || CUSTOM_TRACKS.length > 0);
    modes.forEach(([mode, name], i) => add(mode, name, CENTER_X + (i - (modes.length - 1) / 2) * 340, 255, 310));

    this.text(CENTER_X, 345, '或者固定放一首', 32, { color: '#fff1d6' });
    const tracks = [...CUSTOM_TRACKS, ...TRACKS];
    const pages = Math.ceil(tracks.length / PER_PAGE);
    tracks.slice(page * PER_PAGE, (page + 1) * PER_PAGE).forEach((t, i) =>
      add(single(t.key), short(t.name), CENTER_X + ((i % COLS) - 1) * 560, 430 + Math.floor(i / COLS) * 112, 520),
    );
    refresh();
    this.services.onSettingsChanged = refresh;
    const current = choices.find((c) => c.choice === settings.music);
    if (current) this.focus(current.button, true);

    const actions: [string, () => void][] = [
      ...(pages > 1 ? [[`下一页（${page + 1}/${pages}）`, () => this.scene.restart({ page: (page + 1) % pages })] as [string, () => void]] : []),
      ['返回首页', () => this.scene.start('Menu')],
    ];
    actions.forEach(([label, onPress], i) =>
      this.button({ x: CENTER_X + (i - (actions.length - 1) / 2) * 460, y: 985, width: 420, height: 84, label, onPress }),
    );
  }

  protected override onKey(key: RemoteKey): void {
    if (key === 'back') this.scene.start('Menu');
    else super.onKey(key);
  }
}
