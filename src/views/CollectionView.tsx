import { FolderOpen, Heart, Music2, Play, Search, Shuffle, Upload } from 'lucide-react';
import type { PlayerApi } from '../hooks/usePlayer';
import type { ViewType } from '../types/music';
import TrackTable from '../components/TrackTable';

interface Props {
  player: PlayerApi;
  view: Extract<ViewType, 'liked' | 'local' | 'search'>;
  query: string;
  onAddToPlaylist: (trackIds: string[]) => void;
  onOpenPlaylist: (id: string) => void;
}

export default function CollectionView({ player, view, query, onAddToPlaylist, onOpenPlaylist }: Props) {
  const q = query.trim().toLowerCase();

  let tracks = player.tracks;
  let title = '曲库';
  let desc = '';
  let icon = <Music2 size={48} strokeWidth={1.3} />;

  if (view === 'liked') {
    tracks = player.tracks.filter((t) => player.likedIds.includes(t.id));
    title = '我喜欢的音乐';
    desc = '所有被你轻轻点亮红心的旋律，都收在这里。';
    icon = <Heart size={48} strokeWidth={1.3} />;
  } else if (view === 'local') {
    tracks = player.tracks.filter((t) => t.source === 'local');
    title = '本地与曲库';
    desc = '导入电脑里的音频文件，或扫描整个音乐文件夹。';
    icon = <FolderOpen size={48} strokeWidth={1.3} />;
  } else if (q) {
    tracks = [
      ...player.tracks.filter((t) =>
        [t.title, t.artist, t.album].some((field) => field.toLowerCase().includes(q)),
      ),
    ];
    title = `搜索「${query}」`;
    desc = `找到 ${tracks.length} 首匹配的歌曲`;
    icon = <Search size={48} strokeWidth={1.3} />;
  } else {
    const seen = new Set<string>();
    tracks = player.historyIds
      .map((id) => player.trackMap.get(id))
      .filter((t): t is NonNullable<typeof t> => {
        if (!t || seen.has(t.id)) return false;
        seen.add(t.id);
        return true;
      });
    title = '最近播放';
    desc = '回听最近听过的旋律，或在上方搜索框查找歌曲与歌手。';
    icon = <Music2 size={48} strokeWidth={1.3} />;
  }

  const matchedPlaylists = view === 'search' && q
    ? player.playlists.filter((p) => p.name.toLowerCase().includes(q) || (p.description ?? '').toLowerCase().includes(q))
    : [];

  return (
    <div>
      <div className="page-header">
        <div
          className="page-cover"
          style={{
            display: 'grid',
            placeItems: 'center',
            background: view === 'liked' ? 'var(--cover-liked)' : 'var(--cover-default)',
            color: view === 'liked' ? 'var(--accent-strong)' : 'var(--violet)',
          }}
        >
          {icon}
        </div>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div className="page-title">{title}</div>
          <div className="page-desc">{desc}</div>
          <div className="page-meta">
            <span>{tracks.length} 首歌曲</span>
            {view === 'liked' && <span>喜欢列表会自动保存</span>}
          </div>
        </div>
        <div className="page-actions">
          {tracks.length > 0 && (
            <>
              <button
                className="pill-btn primary"
                onClick={() => player.playTrack(tracks[0].id, tracks.map((t) => t.id))}
              >
                <Play size={14} fill="currentColor" /> 播放全部
              </button>
              <button
                className="pill-btn"
                onClick={() => {
                  player.setRepeatMode('shuffle');
                  const shuffled = [...tracks].sort(() => Math.random() - 0.5);
                  player.playTrack(shuffled[0].id, shuffled.map((t) => t.id));
                }}
              >
                <Shuffle size={14} /> 随机
              </button>
            </>
          )}
          {(view === 'local' || view === 'liked' && !tracks.length) && (
            <>
              <button className="pill-btn" onClick={player.importFiles}>
                <Upload size={14} /> 导入文件
              </button>
              <button className="pill-btn" onClick={player.importFolder}>
                <FolderOpen size={14} /> 扫描文件夹
              </button>
            </>
          )}
        </div>
      </div>

      {matchedPlaylists.length > 0 && (
        <>
          <div className="section-title">相关歌单</div>
          <div className="playlist-grid">
            {matchedPlaylists.map((pl) => (
              <div key={pl.id} className="playlist-card" onClick={() => onOpenPlaylist(pl.id)} style={{ cursor: 'pointer' }}>
                {pl.cover && <img src={pl.cover} alt={pl.name} />}
                <div className="playlist-card-title">{pl.name}</div>
                <div className="playlist-card-desc">{pl.description ?? `${pl.trackIds.length} 首`}</div>
              </div>
            ))}
          </div>
        </>
      )}

      <div className="section-title">
        {view === 'search' && q ? '歌曲结果' : '歌曲列表'}
        <small>双击或点击歌名播放</small>
      </div>
      <TrackTable
        player={player}
        tracks={tracks}
        onAddToPlaylist={(id) => onAddToPlaylist([id])}
        emptyText={
          view === 'liked'
            ? '还没有喜欢的歌曲，点击爱心收藏吧'
            : view === 'local'
              ? '还没有导入本地音乐，点击右上角导入文件或扫描文件夹'
              : q
                ? '没有找到匹配的歌曲，换个关键词试试'
                : '还没有播放记录，先听一首吧'
        }
      />
    </div>
  );
}
