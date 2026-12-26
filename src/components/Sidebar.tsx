import {
  Compass,
  Disc3,
  Heart,
  History,
  ListMusic,
  Music2,
  Plus,
} from 'lucide-react';
import type { PlayerApi } from '../hooks/usePlayer';
import type { ViewType } from '../types/music';
import { useWindowDrag } from './WindowControls';

interface Props {
  player: PlayerApi;
  view: ViewType;
  selectedPlaylistId: string | null;
  /** 「最近播放」是否高亮：处于搜索结果页时不高亮 */
  recentActive?: boolean;
  onNavigate: (view: ViewType, playlistId?: string) => void;
  onCreatePlaylist: () => void;
}

export default function Sidebar({
  player,
  view,
  selectedPlaylistId,
  recentActive = view === 'search',
  onNavigate,
  onCreatePlaylist,
}: Props) {
  // 侧边栏空白处同样可以拖拽窗口（按钮、输入框会被自动跳过）
  const onPointerDown = useWindowDrag();

  return (
    <aside className="sidebar glass" onPointerDown={onPointerDown}>
      <div className="brand">
        <div className="brand-mark">
          <Disc3 size={21} strokeWidth={2.1} />
        </div>
        <div className="brand-text">
          <div className="brand-name">Aura Music</div>
          <div className="brand-sub">SOFT GLASS PLAYER</div>
        </div>
      </div>

      <div className="nav-section-title">探索</div>
      <nav className="nav-list">
        <button
          className={`nav-item ${view === 'discover' ? 'active' : ''}`}
          onClick={() => onNavigate('discover')}
        >
          <Compass size={17} />
          <span>发现音乐</span>
        </button>
        <button
          className={`nav-item ${view === 'liked' ? 'active' : ''}`}
          onClick={() => onNavigate('liked')}
        >
          <Heart size={17} />
          <span>我喜欢的音乐</span>
          <span className="count">{player.likedIds.length}</span>
        </button>
        <button
          className={`nav-item ${view === 'local' ? 'active' : ''}`}
          onClick={() => onNavigate('local')}
        >
          <Music2 size={17} />
          <span>本地与曲库</span>
          <span className="count">{player.tracks.length}</span>
        </button>
        <button
          className={`nav-item ${recentActive ? 'active' : ''}`}
          onClick={() => onNavigate('search')}
        >
          <History size={17} />
          <span>最近播放</span>
          <span className="count">{player.historyIds.length}</span>
        </button>
      </nav>

      <div className="nav-section-title">
        <span>我的歌单</span>
        <button onClick={onCreatePlaylist} title="新建歌单">
          <Plus size={15} />
        </button>
      </div>
      <nav className="nav-list" data-no-drag style={{ overflowY: 'auto', minHeight: 0 }}>
        {player.playlists.map((pl) => (
          <button
            key={pl.id}
            className={`nav-item ${view === 'playlist' && selectedPlaylistId === pl.id ? 'active' : ''}`}
            onClick={() => onNavigate('playlist', pl.id)}
          >
            {pl.cover ? (
              <img className="nav-cover" src={pl.cover} alt="" />
            ) : (
              <ListMusic size={17} />
            )}
            <span className="nav-label">{pl.name}</span>
            <span className="count">{pl.trackIds.length}</span>
          </button>
        ))}
      </nav>

      <div className="sidebar-footer">
        
      </div>
    </aside>
  );
}
