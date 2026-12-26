import { Heart, ListPlus, Pause, Play, Sparkles } from 'lucide-react';
import type { Track } from '../types/music';

interface Props {
  track: Track | null;
  isPlaying: boolean;
  liked: boolean;
  onTogglePlay: () => void;
  onToggleLike: () => void;
  onAddToPlaylist: () => void;
}

export default function Turntable({
  track,
  isPlaying,
  liked,
  onTogglePlay,
  onToggleLike,
  onAddToPlaylist,
}: Props) {
  if (!track) {
    return (
      <div className="stage-card glass-soft">
        <div className="stage-halo paused" />
        <p style={{ color: 'var(--text-muted)' }}>选择一首歌，让唱片开始转动</p>
      </div>
    );
  }

  return (
    <section className="stage-card">
      <div className={`stage-halo ${isPlaying ? '' : 'paused'}`} />

      <div className="gramophone" onClick={onTogglePlay} title={isPlaying ? '暂停' : '播放'} style={{ cursor: 'pointer' }}>
        <div className="plinth" />
        <div className={`vinyl ${isPlaying ? 'spinning' : ''}`}>
          <div className="vinyl-label">
            <img src={track.cover} alt={track.title} />
          </div>
        </div>
        <div className="spindle" />
        <div className={`tonearm ${isPlaying ? 'engaged' : ''}`}>
          <div className="tonearm-pivot" />
          <div className="tonearm-rod" />
          <div className="tonearm-head" />
        </div>
      </div>

      <div className="stage-meta">
        <div className="stage-title-row">
          <h1 className="stage-title">{track.title}</h1>
          {track.quality && <span className="quality-tag">{track.quality}</span>}
        </div>
        <div className="stage-sub">
          <span>{track.artist}</span>
          <span className="dot">·</span>
          <span>{track.album}</span>
        </div>

        <div className="stage-actions">
          <button
            className={`pill-btn ${liked ? 'liked' : ''}`}
            onClick={onToggleLike}
            title={liked ? '取消喜欢' : '喜欢这首歌'}
          >
            <Heart size={15} fill={liked ? 'currentColor' : 'none'} />
            {liked ? '已喜欢' : '喜欢'}
          </button>
          <button className="pill-btn" onClick={onAddToPlaylist} title="收藏到歌单">
            <ListPlus size={15} />
            收藏到歌单
          </button>
          <button className="pill-btn primary" onClick={onTogglePlay}>
            {isPlaying ? <Pause size={15} /> : <Play size={15} />}
            {isPlaying ? '暂停' : '继续播放'}
          </button>
        </div>

        <div className="stage-hint">
          <Sparkles size={12} />
          轻点黑胶即可 {isPlaying ? '暂停' : '播放'} · 唱针会跟随唱片落下
        </div>
      </div>
    </section>
  );
}
