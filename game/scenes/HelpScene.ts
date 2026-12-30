import type { RemoteKey } from '../platform/keys';
import { BaseScene, CENTER_X } from './BaseScene';

const HELP = [
  '1. 站在电视前约 2 米处，让摄像头能看到你的上半身和双手。',
  '2. 校准时举起双手，再左右手各挥一下。',
  '3. 水果从左、右、下三面飞来，挥动任意一只手切开，两只手可以同时切。',
  '4. 连续切中形成连击，一刀切中 3 个以上再加分，得分够了会补心。',
  '5. 经典模式：漏水果、切到炸弹扣一颗心，用完结束；时长可在设置里改。',
  '6. 限时模式有特殊水果：加时间、变慢、水果雨、双倍；最后切巨型南瓜。',
  '7. 水果狂欢里切中红色的狂热香蕉，水果从两边涌出 6 秒，再切中再加 6 秒。',
  '8. 切中五大洲的特有水果（榴莲、角瓜等），水果全部变大（倍数可设置），每次加 5 秒。',
  '9. 双人游戏时两人并排站，左边的人主要切左侧，屏幕上方显示各自得分。',
  '10. 游戏中按遥控器“返回”或“确认”键暂停，暂停时可以换音乐。',
  '11. 菜单用遥控器选择；摄像头只在切水果时开启，暂停时可把手停在按钮上一秒。',
  '没有摄像头时，也可以用遥控器方向键或鼠标切水果。',
];

export class HelpScene extends BaseScene {
  constructor() {
    super('Help');
  }

  create(): void {
    this.setup();
    this.title(CENTER_X, 110, '操作说明', 84);
    this.panel(CENTER_X, 540, 1600, 740);
    HELP.forEach((line, i) => this.text(210, 208 + i * 61, line, 38).setOrigin(0, 0.5));
    this.button({ x: CENTER_X, y: 990, width: 420, label: '返回首页', onPress: () => this.scene.start('Menu') });
  }

  protected override onKey(key: RemoteKey): void {
    if (key === 'back') this.scene.start('Menu');
    else super.onKey(key);
  }
}
