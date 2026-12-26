import { Play, Shuffle, Sparkles, Upload } from 'lucide-react';
import type { PlayerApi } from '../hooks/usePlayer';
import TrackTable from '../components/TrackTable';

interface Props {
  player: PlayerApi;
  onOpenPlaylist: (id: string) => void;
  onAddToPlaylist: (trackIds: string[]) => void;
}

export default function DiscoverView({ player, onOpenPlaylist, onAddToPlaylist }: Props) {
  const featured = player.currentTrack ?? player.tracks[0];
  return (
    <div>
      <div className="hero-banner">
        <div>
          <div className="hero-eyebrow"><Sparkles size={12} style={{ verticalAlign: -1 }} /> AURA DAILY MIX</div>
          <div className="hero-title">让好音乐，落在透明的午后</div>
          <div className="hero-sub">轻玻璃拟态 · 黑胶留声机 · 逐行同步歌词，为安静聆听而设计的桌面播放器</div>
          <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
            <button className="pill-btn primary" onClick={() => player.playPlaylist('pl-sunlight')}>
              <Play size={14} fill="currentColor" /> 播放推荐歌单
            </button>
            <button className="pill-btn" onClick={player.importFiles}>
              <Upload size={14} /> 导入我的音乐
            </button>
          </div>
        </div>
        {featured && (
          <div className="hero-disc">
            <img src={featured.cover} alt="" />
          </div>
        )}
      </div>

      <div className="section-title" style={{ marginTop: 24 }}>
        精选歌单 <small>为不同心情准备的旋律</small>
      </div>
      <div className="playlist-grid">
        {player.playlists.map((pl) => (
          <button
            key={pl.id}
            className="playlist-card"
            onClick={() => onOpenPlaylist(pl.id)}
          >
            {pl.cover && <img src={pl.cover} alt={pl.name} />}
            <div
              className="play-badge"
              onClick={(e) => {
                e.stopPropagation();
                player.playPlaylist(pl.id, true);
              }}
              title="随机播放"
            >
              <Shuffle size={15} />
            </div>
            <div className="playlist-card-title">{pl.name}</div>
            <div className="playlist-card-desc">{pl.description || `${pl.trackIds.length} 首歌曲`}</div>
          </button>
        ))}
      </div>

      <div className="section-title" style={{ marginTop: 26 }}>
        全部歌曲 <small>{player.tracks.length} 首 · 双击播放</small>
      </div>
      <TrackTable player={player} tracks={player.tracks} onAddToPlaylist={(id) => onAddToPlaylist([id])} />
    </div>
  );
}
