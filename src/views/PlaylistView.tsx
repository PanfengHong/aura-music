import { useState } from 'react';
import { Pencil, Play, Shuffle, Trash2 } from 'lucide-react';
import type { PlayerApi } from '../hooks/usePlayer';
import type { Playlist } from '../types/music';
import { formatDate } from '../utils/format';
import TrackTable from '../components/TrackTable';

interface Props {
  player: PlayerApi;
  playlist: Playlist;
  onAddToPlaylist: (trackIds: string[]) => void;
  onNotify: (message: string) => void;
}

export default function PlaylistView({ player, playlist, onAddToPlaylist, onNotify }: Props) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(playlist.name);
  const items = playlist.trackIds
    .map((id) => player.trackMap.get(id))
    .filter((t): t is NonNullable<typeof t> => Boolean(t));
  const total = items.reduce((sum, t) => sum + (t.duration || 0), 0);
  const mins = Math.max(1, Math.round(total / 60));

  return (
    <div>
      <div className="page-header">
        {playlist.cover ? (
          <img className="page-cover" src={playlist.cover} alt={playlist.name} />
        ) : (
          <div className="page-cover" style={{ display: 'grid', placeItems: 'center', background: 'var(--accent-soft)', color: 'var(--accent)' }}>
            <Play size={34} />
          </div>
        )}
        <div style={{ minWidth: 0, flex: 1 }}>
          {editing ? (
            <input
              className="modal-input"
              value={draft}
              autoFocus
              onChange={(e) => setDraft(e.target.value)}
              onBlur={() => {
                player.renamePlaylist(playlist.id, draft);
                setEditing(false);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  player.renamePlaylist(playlist.id, draft);
                  setEditing(false);
                }
                if (e.key === 'Escape') setEditing(false);
              }}
            />
          ) : (
            <div className="page-title">{playlist.name}</div>
          )}
          <div className="page-desc">{playlist.description ?? '由你创建的私人歌单'}</div>
          <div className="page-meta">
            <span>{items.length} 首歌曲</span>
            <span>约 {mins} 分钟</span>
            <span>创建于 {formatDate(playlist.createdAt)}</span>
          </div>
        </div>
        <div className="page-actions">
          <button className="pill-btn primary" onClick={() => player.playPlaylist(playlist.id)}>
            <Play size={14} fill="currentColor" /> 播放全部
          </button>
          <button className="pill-btn" onClick={() => player.playPlaylist(playlist.id, true)}>
            <Shuffle size={14} /> 随机
          </button>
          <button className="icon-btn" title="重命名歌单" onClick={() => { setDraft(playlist.name); setEditing(true); }}>
            <Pencil size={15} />
          </button>
          {!playlist.builtin && (
            <button
              className="icon-btn"
              title="删除歌单"
              onClick={() => {
                if (window.confirm(`确定删除歌单「${playlist.name}」吗？`)) {
                  player.deletePlaylist(playlist.id);
                  onNotify('歌单已删除');
                }
              }}
            >
              <Trash2 size={15} />
            </button>
          )}
        </div>
      </div>

      <TrackTable
        player={player}
        tracks={items}
        onAddToPlaylist={(id) => onAddToPlaylist([id])}
        onRemoveFromPlaylist={(id) => player.removeFromPlaylist(playlist.id, id)}
        emptyText="歌单还是空的，去发现页添加喜欢的歌曲吧"
      />
    </div>
  );
}
