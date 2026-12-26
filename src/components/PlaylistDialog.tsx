import { useState } from 'react';
import { Check, ListMusic, Plus, X } from 'lucide-react';
import type { PlayerApi } from '../hooks/usePlayer';

interface Props {
  mode: 'create' | 'add';
  player: PlayerApi;
  trackIds?: string[];
  onClose: () => void;
  onCreated?: (playlistId: string) => void;
}

export default function PlaylistDialog({ mode, player, trackIds = [], onClose, onCreated }: Props) {
  const [localMode, setLocalMode] = useState<'create' | 'add'>(mode);
  const [name, setName] = useState('');

  const submitCreate = () => {
    const pl = player.createPlaylist(name || '我的新歌单', trackIds);
    onCreated?.(pl.id);
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div className="modal-title" style={{ marginBottom: 0 }}>
            {localMode === 'create' ? '新建歌单' : '收藏到歌单'}
          </div>
          <button className="icon-btn sm" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        {localMode === 'create' ? (
          <>
            <input
              className="modal-input"
              style={{ marginTop: 16 }}
              placeholder="给歌单起个名字..."
              value={name}
              autoFocus
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') submitCreate();
              }}
            />
            <div className="modal-footer" style={{ marginTop: 18 }}>
              <button className="pill-btn sm" onClick={onClose}>取消</button>
              <button className="pill-btn sm primary" onClick={submitCreate}>
                <Plus size={14} /> 创建
              </button>
            </div>
          </>
        ) : (
          <>
            <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 8 }}>
              将 {trackIds.length} 首歌曲加入以下歌单
            </div>
            <div className="modal-list">
              {player.playlists.map((pl) => {
                const contains = trackIds.every((id) => pl.trackIds.includes(id));
                return (
                  <button
                    key={pl.id}
                    className="modal-list-item"
                    onClick={() => {
                      player.addToPlaylist(pl.id, trackIds);
                      onClose();
                    }}
                  >
                    {pl.cover ? (
                      <img src={pl.cover} alt="" />
                    ) : (
                      <span style={{ width: 32, height: 32, borderRadius: 8, background: 'var(--accent-soft)', display: 'grid', placeItems: 'center' }}>
                        <ListMusic size={16} color="var(--accent)" />
                      </span>
                    )}
                    <span style={{ flex: 1 }}>
                      <span style={{ fontWeight: 600 }}>{pl.name}</span>
                      <span style={{ fontSize: 11, color: 'var(--text-muted)', marginLeft: 8 }}>{pl.trackIds.length} 首</span>
                    </span>
                    {contains && <Check size={15} color="var(--accent)" />}
                  </button>
                );
              })}
            </div>
            <div className="modal-footer">
              <button className="pill-btn sm" onClick={() => onClose()}>关闭</button>
              <button
                className="pill-btn sm primary"
                onClick={() => setLocalMode('create')}
              >
                <Plus size={14} /> 新建歌单
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
