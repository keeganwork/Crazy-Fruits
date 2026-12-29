import { CUSTOM_PREFIX, customTrack } from '../../shared/config/themes';

/** 打包进应用的资源文件。键为去掉目录和扩展名的文件名，值为地址。 */
function byName(files: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.entries(files).map(([path, url]) => [path.replace(/^.*\/|\.\w+$/g, ''), url]));
}

export const ART = byName(import.meta.glob<string>('./art/*.webp', { eager: true, query: '?url', import: 'default' }));
export const BACKGROUND_FILES = byName(import.meta.glob<string>('./backgrounds/*.webp', { eager: true, query: '?url', import: 'default' }));
export const THUMBS = byName(import.meta.glob<string>('./backgrounds/thumbs/*.webp', { eager: true, query: '?url', import: 'default' }));
// 仓库根目录 music/ 里自己添加的音乐，打包时一起带上。
// 文件名带 # ? % 的会让打包失败或读不出来，排除掉，构建时给出提示。
const own = import.meta.glob<string>(['../../music/**/*.{mp3,mp4,m4a,aac,ogg,opus,wav,flac,webm,MP3,MP4,M4A,AAC,OGG,OPUS,WAV,FLAC,WEBM}', '!../../music/**/*[#?%]*', '!../../music/**/*[#?%]*/**'], { eager: true, query: '?url', import: 'default' });
export const CUSTOM_TRACKS = Object.keys(own).sort().map((path) => customTrack(path.replace('../../music/', '')));
export const MUSIC: Record<string, string> = {
  ...byName(import.meta.glob<string>('./music/*.ogg', { eager: true, query: '?url', import: 'default' })),
  ...Object.fromEntries(Object.entries(own).map(([path, url]) => [CUSTOM_PREFIX + path.replace('../../music/', ''), url])),
};
export const SFX = byName(import.meta.glob<string>('./sfx/*.ogg', { eager: true, query: '?url', import: 'default' }));
export const TITLE_FONT_FILE = new URL('./fonts/zcool-kuaile.woff2', import.meta.url).href;
