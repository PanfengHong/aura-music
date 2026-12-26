import type { LyricLine } from '../types/music';

const TIME_TAG = /\[(\d{1,2}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g;
const META_TAG = /^\[(ti|ar|al|by|offset|length):([^\]]*)\]/i;

/** 解析标准 LRC 文本，支持一行多个时间戳与 offset 偏移。 */
export function parseLrc(text: string): LyricLine[] {
  if (!text) return [];
  let offset = 0;
  const lines: LyricLine[] = [];

  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;

    const meta = line.match(META_TAG);
    if (meta && meta[1].toLowerCase() === 'offset') {
      offset = Number(meta[2]) || 0;
      continue;
    }
    if (meta) continue;

    const matches = [...line.matchAll(TIME_TAG)];
    if (!matches.length) continue;
    const content = line.replace(TIME_TAG, '').trim();
    if (!content) continue;

    for (const m of matches) {
      const min = Number(m[1]);
      const sec = Number(m[2]);
      let frac = 0;
      if (m[3]) {
        frac = Number(m[3]) / (m[3].length === 3 ? 1000 : 100);
      }
      const time = min * 60 + sec + frac + offset / 1000;
      lines.push({ time: Math.max(0, time), text: content });
    }
  }

  return lines.sort((a, b) => a.time - b.time);
}

/** 返回当前时间对应的歌词行索引，没有匹配时返回 -1。 */
export function findLyricIndex(lines: LyricLine[], time: number): number {
  if (!lines.length) return -1;
  let lo = 0;
  let hi = lines.length - 1;
  let result = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (lines[mid].time <= time + 0.08) {
      result = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return result;
}
