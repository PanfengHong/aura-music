import { useEffect, useState } from 'react';
import { Disc3 } from 'lucide-react';
import { invoke } from '@tauri-apps/api/core';
import { WindowControls, WindowResizeHandles, useWindowDrag, useWindowMaximized } from './components/WindowControls';
import { isTauri } from './utils/bridge';
import type { LyricLine } from './types/music';

interface SyncPayload {
  type: 'state';
  track: { title: string; artist: string; cover: string } | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  lyrics: LyricLine[];
  activeLyricIndex: number;
}

export default function DesktopLyricsApp() {
  const [state, setState] = useState<SyncPayload | null>(null);
  const onPointerDown = useWindowDrag();
  const maximized = useWindowMaximized();

  useEffect(() => {
    if (isTauri()) {
      invoke('apply_window_round_corners').catch(() => undefined);
    }
  }, []);

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const channel = new BroadcastChannel('aura-music-sync');
    channel.onmessage = (event) => {
      if (event.data?.type === 'state') setState(event.data as SyncPayload);
    };
    return () => channel.close();
  }, []);

  const lines = state?.lyrics ?? [];
  const active = state?.activeLyricIndex ?? -1;
  const start = Math.max(0, Math.min(active - 1, lines.length - 5));
  const visible = lines.slice(start, start + 5);

  return (
    <div className="desktop-lyrics-window" onPointerDown={onPointerDown}>
      <div className="dl-header">
        <div className="dl-track">
          <Disc3 size={14} />
          {state?.track ? `${state.track.title} — ${state.track.artist}` : 'Aura Music 桌面歌词'}
        </div>
        <WindowControls compact maximized={maximized} />
      </div>
      <div
        className="desktop-lyrics"
        onDoubleClick={() => {
          if ('__TAURI_INTERNALS__' in window) window.close();
        }}
        title="双击关闭桌面歌词"
      >
        {visible.length ? (
          visible.map((line, i) => {
            const idx = start + i;
            return (
              <div key={`${line.time}-${idx}`} className={`dl-line ${idx === active ? 'active' : ''}`}>
                {line.text}
              </div>
            );
          })
        ) : (
          <div className="dl-empty">等待播放带歌词的歌曲…</div>
        )}
      </div>
      <WindowResizeHandles disabled={maximized} />
    </div>
  );
}
