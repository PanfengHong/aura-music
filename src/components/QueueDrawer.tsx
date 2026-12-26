import { GripVertical, ListMusic, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import type { PlayerApi } from '../hooks/usePlayer';
import { formatTime } from '../utils/format';

interface Props {
  player: PlayerApi;
  onClose: () => void;
}

export default function QueueDrawer({ player, onClose }: Props) {
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  return (
    <aside className="queue-drawer">
      <div className="drawer-header">
        <div>
          <div className="drawer-title">播放队列</div>
          <div className="drawer-sub">共 {player.queue.length} 首 · 拖拽可调整顺序</div>
        </div>
        <div style={{ display: 'flex', gap: 4 }}>
          <button className="icon-btn sm" onClick={player.clearQueue} title="清空队列">
            <Trash2 size={15} />
          </button>
          <button className="icon-btn sm" onClick={onClose} title="关闭">
            <X size={16} />
          </button>
        </div>
      </div>

      <div className="drawer-list">
        {player.queue.length === 0 ? (
          <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)', fontSize: 12 }}>
            <ListMusic size={26} style={{ marginBottom: 8 }} />
            <div>队列为空</div>
          </div>
        ) : (
          player.queue.map((id, index) => {
            const track = player.trackMap.get(id);
            if (!track) return null;
            const active = id === player.currentTrackId;
            return (
              <div
                key={`${id}-${index}`}
                className={`queue-item ${active ? 'active' : ''}`}
                draggable
                onDragStart={() => setDragIndex(index)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragIndex !== null) player.moveQueueItem(dragIndex, index);
                  setDragIndex(null);
                }}
                onDragEnd={() => setDragIndex(null)}
              >
                <GripVertical size={13} className="queue-drag" />
                <img src={track.cover} alt="" />
                <div className="queue-item-meta" onClick={() => player.playTrack(id)} style={{ cursor: 'pointer' }}>
                  <div className="queue-item-title">{track.title}</div>
                  <div className="queue-item-artist">{track.artist} · {formatTime(track.duration)}</div>
                </div>
                <button
                  className="icon-btn sm"
                  onClick={() => player.removeFromQueue(index)}
                  title="移出队列"
                  style={{ opacity: 0.45 }}
                >
                  <X size={13} />
                </button>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
