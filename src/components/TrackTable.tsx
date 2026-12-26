import { Heart, ListMusic, ListPlus, Trash2 } from 'lucide-react';
import type { PlayerApi } from '../hooks/usePlayer';
import type { Track } from '../types/music';
import { formatTime } from '../utils/format';

interface Props {
  player: PlayerApi;
  tracks: Track[];
  onAddToPlaylist?: (trackId: string) => void;
  onRemoveFromPlaylist?: (trackId: string) => void;
  emptyText?: string;
}

export default function TrackTable({
  player,
  tracks,
  onAddToPlaylist,
  onRemoveFromPlaylist,
  emptyText = '这里还没有歌曲',
}: Props) {
  if (!tracks.length) {
    return (
      <div style={{ padding: '50px 0', textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
        {emptyText}
      </div>
    );
  }

  return (
    <div className="track-table">
      <div className="track-thead">
        <span style={{ textAlign: 'center' }}>#</span>
        <span>歌曲</span>
        <span>歌手</span>
        <span>专辑</span>
        <span style={{ textAlign: 'right' }}>时长</span>
        <span />
      </div>
      {tracks.map((track, index) => {
        const isCurrent = player.currentTrackId === track.id;
        const liked = player.likedIds.includes(track.id);
        return (
          <div
            key={track.id}
            className={`track-row ${isCurrent ? 'active' : ''}`}
            onDoubleClick={() => player.playTrack(track.id, tracks.map((t) => t.id))}
          >
            <div className="track-index" onClick={() => player.playTrack(track.id, tracks.map((t) => t.id))} style={{ cursor: 'pointer' }}>
              {isCurrent && player.isPlaying ? (
                <span className="playing-bars"><i /><i /><i /></span>
              ) : (
                <span className="track-index-number">{String(index + 1).padStart(2, '0')}</span>
              )}
            </div>

            <div className="track-name-cell">
              <img className="track-cover" src={track.cover} alt="" />
              <div style={{ minWidth: 0 }}>
                <div className="track-name" onClick={() => player.playTrack(track.id, tracks.map((t) => t.id))}>
                  {track.title}
                </div>
                <div className="track-sub">{track.source === 'local' ? '本地导入' : track.quality ?? 'SQ'}</div>
              </div>
            </div>

            <div className="track-cell">{track.artist}</div>
            <div className="track-cell">{track.album}</div>
            <div className="track-cell" style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
              {formatTime(track.duration)}
            </div>

            <div className="track-actions">
              <button
                className={`icon-btn sm ${liked ? 'active' : ''}`}
                onClick={() => player.toggleLike(track.id)}
                title={liked ? '取消喜欢' : '喜欢'}
              >
                <Heart size={15} fill={liked ? 'currentColor' : 'none'} />
              </button>
              {onAddToPlaylist && (
                <button className="icon-btn sm" onClick={() => onAddToPlaylist(track.id)} title="收藏到歌单">
                  <ListPlus size={15} />
                </button>
              )}
              <button className="icon-btn sm" onClick={() => player.addToQueue(track.id)} title="加入播放队列">
                <ListMusic size={15} />
              </button>
              {onRemoveFromPlaylist && (
                <button className="icon-btn sm" onClick={() => onRemoveFromPlaylist(track.id)} title="从歌单移除">
                  <Trash2 size={14} />
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
