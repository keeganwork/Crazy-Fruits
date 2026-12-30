import { FRUIT_TEXTURE_SCALE } from '../assets/textures';
import type { RemoteKey } from '../platform/keys';
import { BaseScene, CENTER_X, TITLE_FONT } from './BaseScene';

export class MenuScene extends BaseScene {
  constructor() {
    super('Menu');
  }

  create(): void {
    this.services.shuffleBackground();
    this.setup();
    const { native, input, storage } = this.services;
    // 菜单只用遥控器，摄像头进入切水果时才打开。
    input.release();
    this.text(CENTER_X, 455, '用遥控器选择，进入游戏后开启体感', 32, { color: '#fff1d6' });

    this.decorate();
    this.logo();

    ([1, 2] as const).forEach((players) =>
      this.button({
        x: CENTER_X + (players === 1 ? -262 : 262), y: 560, width: 460, height: 130, fontSize: 58, primary: true,
        icon: players === 1 ? 'orange' : 'watermelon',
        label: players === 1 ? '单人游戏' : '双人游戏',
        onPress: () => this.scene.start('Mode', { players }),
      }),
    );
    const items: [string, () => void][] = [
      ['体感校准', () => this.scene.start('Calibration', { mode: null, players: 1 })],
      ['操作说明', () => this.scene.start('Help')],
      ['成就与刀光', () => this.scene.start('Achievements')],
      ['换背景', () => this.scene.start('Background')],
      ['换音乐', () => this.scene.start('Music')],
      ['历史成绩', () => this.scene.start('History', { mode: 'classic', players: 1 })],
      ['设置', () => this.scene.start('Settings')],
    ];
    if (native) {
      items.push(['摄像头检测', () => native.openDiagnostics()], ['退出游戏', () => native.exitApp()]);
    }
    const perRow = native ? 5 : 4;
    items.forEach(([label, onPress], i) => {
      const col = i % perRow;
      const row = Math.floor(i / perRow);
      const inRow = Math.min(perRow, items.length - row * perRow);
      this.button({
        x: CENTER_X + (col - (inRow - 1) / 2) * 335, y: 740 + row * 125, width: 300, label, onPress,
      });
    });

    const best = ([1, 2] as const)
      .map((players) => [players === 1 ? '单人' : '双人', storage.stats({ mode: 'classic', players }).bestScore] as const)
      .filter(([, score]) => score > 0)
      .map(([name, score]) => `${name}最高分 ${score}`);
    this.text(CENTER_X, 1010, best.length > 0 ? `经典模式　${best.join('　')}` : '', 36, { color: '#ffe9a8' });
  }

  protected override onKey(key: RemoteKey): void {
    if (key === 'back') this.services.native?.exitApp();
    else super.onKey(key);
  }

  /** 游戏名：每个字大小、倾斜不同，依次弹出。 */
  private logo(): void {
    const glow = this.image(CENTER_X, 215, 'glow').setTint(0xffa53a).setAlpha(0.5).setDepth(-2);
    glow.setScale(glow.scale * 6.5, glow.scale * 2.6);
    const chars: [string, number, number, number, string][] = [
      ['疯', -390, -7, 215, '#ffd23c'],
      ['狂', -185, 4, 225, '#ff7a2e'],
      ['的', -8, -3, 140, '#fff3d0'],
      ['水', 170, 6, 225, '#7ed13a'],
      ['果', 385, -5, 215, '#ff4a4a'],
    ];
    chars.forEach(([char, dx, angle, size, color], i) => {
      const label = this.title(CENTER_X + dx, 215 + (i % 2) * 12, char, size, color).setAngle(angle).setScale(0);
      this.tweens.add({ targets: label, scale: 1, delay: 80 + i * 70, duration: 420, ease: 'Back.easeOut' });
    });
    this.text(CENTER_X, 385, 'CRAZY FRUITS', 50, { fontFamily: TITLE_FONT, fontStyle: 'bold', color: '#fff1d6', letterSpacing: 14, stroke: '#5a1a00', strokeThickness: 9 });
  }

  private decorate(): void {
    const spots: [string, number, number, number][] = [
      ['pineapple', 210, 290, 1.6],
      ['blueberry', 395, 520, 1.0],
      ['cherry', 150, 640, 1.2],
      ['strawberry', 425, 130, 1.0],
      ['grape', 1715, 290, 1.4],
      ['kiwano', 1530, 520, 1.0],
      ['avocado', 1775, 640, 1.15],
      ['durian', 1500, 130, 1.0],
    ];
    spots.forEach(([key, x, y, scale], i) => {
      const img = this.image(x, y, key).setAngle(i % 2 ? 12 : -14).setDepth(-1);
      img.setScale((img.scale * scale) / FRUIT_TEXTURE_SCALE);
      this.tweens.add({
        targets: img, y: y - 26, angle: img.angle + 10, duration: 1500 + i * 170, yoyo: true, repeat: -1, ease: 'Sine.easeInOut',
      });
    });
  }
}
