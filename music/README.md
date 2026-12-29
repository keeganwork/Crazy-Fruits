# 背景音乐

## 内置曲目（`game/assets/music/`）

| 曲名 | 文件 | 风格 |
|---|---|---|
| 水果市集 | `fruit-market.ogg` | 首页和菜单 |
| 果汁冲刺 | `juice-rush.ogg` | 动感 |
| 热力全开 | `full-heat.ogg` | 动感 |
| 极速闪切 | `field-sprint.ogg` | 动感 |
| 山门晨练 | `mountain-gate.ogg` | 功夫 |
| 醉步 | `drunken-step.ogg` | 功夫 |
| 擂台争锋 | `arena-showdown.ogg` | 功夫 |

## 添加自己的音乐

把下载好的文件放进下面的目录，重新打包即可。文件名就是游戏里显示的曲名。

```
music/
├── （直接放这里）  对局音乐，设置里选“全部随机”或“我的音乐”时播放
├── sport/          对局音乐，同时归到“动感”
├── kungfu/         对局音乐，同时归到“功夫”
└── menu/           首页和菜单音乐（多首时用文件名排序的第一首）
```

## 支持的格式

| 格式 | 扩展名 | 说明 |
|---|---|---|
| MP3 | `.mp3` | 推荐 |
| MP4 / AAC | `.mp4`、`.m4a`、`.aac` | `.mp4` 视频只播放其中的声音；画面也会占安装包体积，建议先导出成 `.m4a` |
| Ogg Vorbis / Opus | `.ogg`、`.opus` | 体积小 |
| WAV | `.wav` | 体积很大 |
| FLAC | `.flac` | 无损，体积大 |
| WebM | `.webm` | 同样只播放声音 |

不支持 WMA、APE、AMR、MIDI，以及音乐软件的加密格式（如 `.ncm`、`.qmc`、`.kgm`）。改扩展名没有用，需要先转换成上面的格式。

文件名（含子目录名）不要带 `#`、`?`、`%`，带了的不会打包。

建议每首不超过 5 分钟：播放前会整首解码到内存，很长的曲子可能让电视卡顿。

## 在游戏里切换

- 首页或设置页的“换音乐”：选随机范围，或固定放某一首，选中立即试听。
- 对局中按“返回”暂停，选“换音乐”换到下一首（只影响这一局）。
- 手机页面的“背景音乐”也能改。

## 打包

需要 Node.js 22、JDK 17 和 Android SDK 35，在仓库根目录运行：

```bash
npm ci
npm run build:android-assets   # 会列出打包进去的曲目
cd android && ./gradlew assembleDebug
```

安装包在 `android/app/build/outputs/apk/debug/app-debug.apk`。

GitHub 自动构建的安装包**不包含**你本地的音乐：`music/` 里的音频默认不提交（仓库是公开的）。自己创作或有权公开分发的曲子，可以用 `git add -f` 提交。
