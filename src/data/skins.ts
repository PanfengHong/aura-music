/**
 * 皮肤（主题）定义。
 *
 * 每个皮肤只做一件事：覆盖 `global.css` 里 `:root` 的那组主题变量
 * （`--accent*` / `--violet*` / `--ambient-*` / `--orb-*` 等），
 * 组件样式不需要任何改动。CSS 侧的对应规则在 `global.css` 的 `html[data-skin='...']` 块中。
 */

export interface SkinMeta {
  id: string;
  name: string;
  /** 一句话描述 */
  desc: string;
  /** 预览色卡：[主色, 辅色, 背景] */
  swatches: [string, string, string];
}

export const DEFAULT_SKIN_ID = 'sakura';

export const SKINS: SkinMeta[] = [
  {
    id: 'sakura',
    name: '樱花',
    desc: '默认的粉紫轻玻璃',
    swatches: ['#e56d92', '#8d7cf4', '#f4f1f9'],
  },
  {
    id: 'sky',
    name: '晴空',
    desc: '通透的蓝白，像雨后的上午',
    swatches: ['#4a90e2', '#7c6cf4', '#eef4fb'],
  },
  {
    id: 'mint',
    name: '薄荷',
    desc: '清冽的青绿，安静不刺眼',
    swatches: ['#2fb89a', '#4aa8d8', '#eef8f5'],
  },
  {
    id: 'dusk',
    name: '暮紫',
    desc: '偏冷的紫，适合夜里长时间听',
    swatches: ['#8b6cf6', '#e56d92', '#f3f0fb'],
  },
  {
    id: 'amber',
    name: '琥珀',
    desc: '暖调的橙，像傍晚的窗边',
    swatches: ['#e8862e', '#d9628a', '#fbf5ee'],
  },
  {
    id: 'graphite',
    name: '石墨',
    desc: '中性灰蓝，弱化色彩的存在感',
    swatches: ['#5b6b8c', '#7f8ca8', '#f1f2f6'],
  },
];

export function isSkinId(id: string): boolean {
  return SKINS.some((skin) => skin.id === id);
}
