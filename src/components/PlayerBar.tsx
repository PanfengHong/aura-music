import {
  Heart,
  ListMusic,
  ListOrdered,
  Mic2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { PlayerApi } from '../hooks/usePlayer';
import type { RepeatMode } from '../types/music';
import { formatTime } from '../utils/format';

interface Props {
  player: PlayerApi;
  onOpenNowPlaying: () => void;
  onToggleQueue: () => void;
  onToggleEq: () => void;
  queueOpen: boolean;
  eqOpen: boolean;
}

const REPEAT_META: Record<RepeatMode, { label: string; icon: typeof Repeat }> = {
  loop: { label: '列表循环', icon: Repeat },
  single: { label: '单曲循环', icon: Repeat1 },
  shuffle: { label: '随机播放', icon: Shuffle },
  order: { label: '顺序播放', icon: ListOrdered },
};

export default function PlayerBar({
  player,
  onOpenNowPlaying,
  onToggleQueue,
  onToggleEq,
  queueOpen,
  eqOpen,
}: Props) {
  const { currentTrack, isPlaying, currentTime, duration, volume, muted, repeatMode } = player;
  const progress = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const RepeatIcon = REPEAT_META[repeatMode].icon;
  const liked = currentTrack ? player.likedIds.includes(currentTrack.id) : false;

  const cycleRepeat = () => {
    const order: RepeatMode[] = ['loop', 'single', 'shuffle', 'order'];
    player.setRepeatMode(order[(order.indexOf(repeatMode) + 1) % order.length]);
  };

  return (
    <footer className="player-bar glass">
      <div className="now-mini">
        {currentTrack && (
          <>
            <img
              className="mini-cover"
              src={currentTrack.cover}
              alt={currentTrack.title}
              onClick={onOpenNowPlaying}
            />
            <div className="mini-meta">
              <div className="mini-title" onClick={onOpenNowPlaying}>
                {currentTrack.title}
                {currentTrack.quality && <span className="quality-tag">{currentTrack.quality}</span>}
              </div>
              <div className="mini-artist">{currentTrack.artist} · {currentTrack.album}</div>
            </div>
            <button
              className={`icon-btn ${liked ? 'active' : ''}`}
              onClick={() => player.toggleLike(currentTrack.id)}
              title={liked ? '取消喜欢' : '喜欢'}
            >
              <Heart size={17} fill={liked ? 'currentColor' : 'none'} />
            </button>
          </>
        )}
      </div>

      <div className="transport">
        <div className="transport-buttons">
          <button className="icon-btn" onClick={player.playPrev} title="上一首">
            <SkipBack size={19} fill="currentColor" />
          </button>
          <button className="play-main" onClick={player.togglePlay} title={isPlaying ? '暂停' : '播放'}>
            {isPlaying ? <Pause size={19} fill="currentColor" /> : <Play size={19} fill="currentColor" style={{ marginLeft: 2 }} />}
          </button>
          <button className="icon-btn" onClick={() => player.playNext(true)} title="下一首">
            <SkipForward size={19} fill="currentColor" />
          </button>
        </div>

        <div className="progress-row">
          <span className="time-label">{formatTime(currentTime)}</span>
          <input
            className="range"
            type="range"
            min={0}
            max={duration || 1}
            step={0.1}
            value={Math.min(currentTime, duration || 0)}
            style={{ '--fill': `${progress}%` } as React.CSSProperties}
            onChange={(e) => player.seek(Number(e.target.value))}
            aria-label="播放进度"
          />
          <span className="time-label right">{formatTime(duration)}</span>
        </div>
      </div>

      <div className="player-tools">
        {/* 循环方式切换：列表循环 → 单曲循环 → 随机播放 → 顺序播放。
            放在 tools 列最左侧，与左侧 now-mini 末尾的「喜欢」按钮关于 transport 左右对称。 */}
        <button
          className={`icon-btn repeat-btn ${repeatMode === 'single' || repeatMode === 'shuffle' ? 'active' : ''}`}
          onClick={cycleRepeat}
          title={`${REPEAT_META[repeatMode].label}（点击切换）`}
        >
          <RepeatIcon size={17} />
        </button>
        <button className="icon-btn" onClick={onOpenNowPlaying} title="歌词页 / 桌面歌词">
          <Mic2 size={17} />
        </button>
        <button
          className={`icon-btn ${eqOpen ? 'active' : ''}`}
          onClick={onToggleEq}
          title="音效均衡器"
          data-eq-trigger
        >
          <SlidersHorizontal size={17} />
        </button>
        <button
          className={`icon-btn ${queueOpen ? 'active' : ''}`}
          onClick={onToggleQueue}
          title="播放队列"
        >
          <ListMusic size={18} />
        </button>
        <div className="volume-group">
          <button className="icon-btn sm" onClick={player.toggleMute} title={muted ? '取消静音' : '静音'}>
            {muted || volume === 0 ? <VolumeX size={17} /> : <Volume2 size={17} />}
          </button>
          <input
            className="range"
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={muted ? 0 : volume}
            style={{ '--fill': `${(muted ? 0 : volume) * 100}%` } as React.CSSProperties}
            onChange={(e) => player.setVolume(Number(e.target.value))}
            aria-label="音量"
          />
        </div>
      </div>
    </footer>
  );
}
