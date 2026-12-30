import { DIFFICULTIES, durationLabel, FRUIT_SIZES, GROW_SCALES, MODES } from '../../shared/config/game';
import { SENSITIVITY } from '../../shared/config/gesture';
import { MUSIC_MODES } from '../../shared/config/themes';
import { CUSTOM_TRACKS } from '../assets/files';
import type { GameMode, Settings } from '../../shared/types/game';
import type { Button } from '../objects/Button';
import type { RemoteKey } from '../platform/keys';
import { BaseScene, CENTER_X } from './BaseScene';

interface Option<K extends keyof Settings> {
  key: K;
  name: string;
  hint: string;
  choices: readonly (readonly [Settings[K], string])[];
  /** 改动后需要重新加载页面才生效。 */
  reload?: boolean;
  /** 只在电视应用里有意义。 */
  nativeOnly?: boolean;
}

const option = <K extends keyof Settings>(o: Option<K>) => o as unknown as Option<keyof Settings>;
const ON_OFF = [[true, '开'], [false, '关']] as const;

const DURATION_HINT: Record<GameMode, string> = {
  classic: '到时间或心用完就结束；也可以不限时',
  timed: '切金苹果加时间，切炸弹减时间',
  frenzy: '时间越长，遇到狂热香蕉的机会越多',
};
const duration = (mode: GameMode) =>
  option({
    key: MODES[mode].durationKey, name: `${MODES[mode].label}时长`, hint: DURATION_HINT[mode],
    choices: MODES[mode].durations.map((s) => [s, durationLabel(s)] as const),
  });

const GAME_OPTIONS = [
  option({ key: 'fruitSize', name: '水果大小', hint: '平时的大小；数字越大越容易切中', choices: FRUIT_SIZES }),
  option({ key: 'growScale', name: '特有水果变大', hint: '切中榴莲等特有水果后，水果变成平时的几倍', choices: GROW_SCALES }),
  duration('classic'),
  duration('timed'),
  duration('frenzy'),
  option({
    key: 'difficulty', name: '游戏难度', hint: '越难水果越快、炸弹越多、心越少',
    choices: (['easy', 'normal', 'hard'] as const).map((d) => [d, DIFFICULTIES[d].label] as const),
  }),
  option({
    key: 'sensitivity', name: '体感灵敏度', hint: '高：小幅挥动即可切到；低：不易误切',
    choices: (['low', 'medium', 'high'] as const).map((s) => [s, SENSITIVITY[s].label] as const),
  }),
];

const DEVICE_OPTIONS = [
  option({
    key: 'music', name: '背景音乐', hint: '按风格随机放；想固定放一首，用下面的“换音乐”',
    choices: MUSIC_MODES.filter(([m]) => m !== 'custom' || CUSTOM_TRACKS.length > 0),
  }),
  option({ key: 'sound', name: '音效', hint: '切水果、炸弹和按钮的声音', choices: ON_OFF }),
  option({ key: 'mirror', name: '左右镜像', hint: '向左挥手光标却向右时，切换此项', choices: ON_OFF }),
  option({
    key: 'rotation', name: '画面旋转', hint: '举手时光标方向不对，或始终识别不到人时调整', nativeOnly: true,
    choices: [[0, '0°'], [90, '90°'], [180, '180°'], [270, '270°']],
  }),
  option({
    key: 'acceleration', name: '识别加速', hint: '自动：实测后用更快的一种，GPU 出错时换回 CPU', nativeOnly: true,
    choices: [['auto', '自动'], ['cpu', 'CPU'], ['gpu', 'GPU']],
  }),
  option({
    key: 'renderScale', name: '画面清晰度', hint: '4K 更清晰，但可能变卡', reload: true,
    choices: [[1, '1080P'], [2, '4K']],
  }),
  option({ key: 'debug', name: '显示识别信息', hint: '游戏中显示骨骼和帧率', choices: ON_OFF }),
];

const TABS = [['游戏设置', GAME_OPTIONS], ['声音与画面', DEVICE_OPTIONS]] as const;

export class SettingsScene extends BaseScene {
  private needsReload = false;
  /** 选项按钮对应的加减一档。 */
  private adjust = new Map<Button, (by: number) => void>();

  constructor() {
    super('Settings');
  }

  /** tab：第几页；翻页时保留“需要重新加载”的标记。 */
  create({ tab }: { tab?: number }): void {
    this.setup();
    if (tab === undefined) this.needsReload = false;
    const page = tab ?? 0;
    const { settings, native } = this.services;
    this.title(CENTER_X, 80, '设置', 84);
    const options = TABS[page][1].filter((o) => native || !o.nativeOnly);
    const step = 90;
    const top = 336;
    this.panel(CENTER_X, top + ((options.length - 1) * step) / 2, 1640, options.length * step + 24);
    this.text(CENTER_X, 262, '按左右键减少、增加，按确认键换下一档', 26, { color: '#ecd2a6' });
    this.adjust = new Map();
    const refresh: (() => void)[] = [];
    options.forEach((o, i) => {
      const y = top + i * step;
      this.text(190, y, o.name, 40, { fontStyle: 'bold' }).setOrigin(0, 0.5);
      this.text(500, y, o.hint, 30, { color: '#ecd2a6' }).setOrigin(0, 0.5);
      const label = () => o.choices.find(([v]) => v === settings[o.key])?.[1] ?? '固定一首';
      const index = () => o.choices.findIndex(([v]) => v === settings[o.key]);
      const choose = (at: number) => {
        this.services.update(o.key, o.choices[at][0]);
        button.setLabel(label());
        if (o.reload) this.needsReload = true;
      };
      const button = this.button({
        x: 1560, y, width: 300, height: 68, fontSize: 34, label: label(),
        onPress: () => choose((index() + 1) % o.choices.length),
      });
      this.adjust.set(button, (by) => {
        const at = index() + by;
        if (at < 0 || at >= o.choices.length) return;
        this.services.audio.move();
        choose(at);
      });
      refresh.push(() => button.setLabel(label()));
    });
    this.services.onSettingsChanged = () => refresh.forEach((f) => f());
    const actions: [string, () => void][] = [
      ['换背景', () => this.leave('Background')],
      ['换音乐', () => this.leave('Music')],
      ...(native ? [['网络设置', () => this.leave('Network')] as [string, () => void]] : []),
      ['返回首页', () => this.leave('Menu')],
    ];
    TABS.forEach(([name], i) => {
      const button = this.button({
        x: CENTER_X + (i - 0.5) * 440, y: 185, width: 410, height: 80, primary: i === page, label: name,
        onPress: () => i !== page && this.scene.restart({ tab: i }),
      });
      if (tab !== undefined && i === page) this.focus(button, true);
    });
    actions.forEach(([label, onPress], i) =>
      this.button({ x: CENTER_X + (i - (actions.length - 1) / 2) * 430, y: 1005, width: 400, height: 84, label, onPress }),
    );
  }

  protected override onKey(key: RemoteKey): void {
    const adjust = this.focused && this.adjust.get(this.focused);
    if (key === 'back') this.leave('Menu');
    else if (adjust && (key === 'left' || key === 'right')) adjust(key === 'left' ? -1 : 1);
    else super.onKey(key);
  }

  private leave(to: string): void {
    if (this.needsReload) window.location.reload();
    else this.scene.start(to);
  }
}
