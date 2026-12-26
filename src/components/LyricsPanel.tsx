import { useEffect, useRef, useState } from 'react';
import { AudioLines, BarChart3, Music4 } from 'lucide-react';
import type { LyricLine } from '../types/music';
import { formatTime } from '../utils/format';

interface Props {
  lyrics: LyricLine[];
  activeIndex: number;
  isPlaying: boolean;
  currentTime: number;
  onSeek: (time: number) => void;
}

function Visualizer({ isPlaying, currentTime }: { isPlaying: boolean; currentTime: number }) {
  const [heights, setHeights] = useState<number[]>(() => Array.from({ length: 22 }, () => 18));

  useEffect(() => {
    if (!isPlaying) {
      setHeights(Array.from({ length: 22 }, (_, i) => 14 + Math.sin(i * 0.7) * 6));
      return;
    }
    const tick = () => {
      const t = performance.now() / 1000;
      setHeights(
        Array.from({ length: 22 }, (_, i) => {
          const wave =
            0.5 +
            0.28 * Math.sin(t * 3.4 + i * 0.55) +
            0.22 * Math.sin(t * 6.2 - i * 0.9 + currentTime * 0.4);
          return Math.max(12, Math.min(100, (0.2 + 0.8 * wave) * 100));
        }),
      );
    };
    tick();
    const id = window.setInterval(tick, 90);
    return () => window.clearInterval(id);
  }, [isPlaying, currentTime]);

  return (
    <div className="visualizer">
      {heights.map((h, i) => (
        <span key={i} style={{ height: `${h}%` }} />
      ))}
    </div>
  );
}

export default function LyricsPanel({ lyrics, activeIndex, isPlaying, currentTime, onSeek }: Props) {
  const [tab, setTab] = useState<'lyrics' | 'visualizer'>('lyrics');
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const lineRefs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    if (tab !== 'lyrics' || activeIndex < 0 || !scrollRef.current) return;
    const el = lineRefs.current[activeIndex];
    if (!el) return;
    const container = scrollRef.current;
    const target = el.offsetTop - container.clientHeight / 2 + el.clientHeight / 2;
    container.scrollTo({ top: Math.max(0, target), behavior: 'smooth' });
  }, [activeIndex, tab, lyrics]);

  return (
    <aside className="lyrics-card">
      <div className="lyrics-header">
        <div className="lyrics-header-title">
          <AudioLines size={16} color="var(--accent)" />
          {tab === 'lyrics' ? '同步歌词' : '律动频谱'}
        </div>
        <div className="lyrics-tabs">
          <button className={tab === 'lyrics' ? 'active' : ''} onClick={() => setTab('lyrics')}>
            歌词
          </button>
          <button className={tab === 'visualizer' ? 'active' : ''} onClick={() => setTab('visualizer')}>
            频谱
          </button>
        </div>
      </div>

      {tab === 'visualizer' ? (
        <Visualizer isPlaying={isPlaying} currentTime={currentTime} />
      ) : lyrics.length ? (
        <div className="lyrics-scroll" ref={scrollRef}>
          {lyrics.map((line, i) => (
            <button
              key={`${line.time}-${i}`}
              ref={(el) => {
                lineRefs.current[i] = el;
              }}
              className={`lyric-line ${i === activeIndex ? 'active' : ''} ${
                Math.abs(i - activeIndex) === 1 ? 'near' : ''
              }`}
              onClick={() => onSeek(line.time)}
              title={`跳转到 ${formatTime(line.time)}`}
            >
              {line.text}
            </button>
          ))}
        </div>
      ) : (
        <div className="lyrics-empty">
          <Music4 size={28} strokeWidth={1.5} />
          <span>这首歌暂时没有歌词</span>
          <span style={{ fontSize: 11 }}>导入同名 .lrc 文件即可显示同步歌词</span>
        </div>
      )}

      <div
        style={{
          padding: '10px 18px',
          borderTop: '1px solid rgba(160,148,195,0.14)',
          fontSize: 10.5,
          color: 'var(--text-muted)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
          <BarChart3 size={12} /> 点击歌词可跳转到对应时间
        </span>
        <span>{formatTime(currentTime)}</span>
      </div>
    </aside>
  );
}
