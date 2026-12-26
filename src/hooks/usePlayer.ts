import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_EQ_PRESETS, DEMO_PLAYLISTS, DEMO_TRACKS, EQ_FREQUENCIES } from '../data/library';
import type { LyricLine, PersistedState, Playlist, RepeatMode, Track } from '../types/music';
import {
  loadPersistedState,
  pickLocalAudioFiles,
  pickLocalMusicFolder,
  savePersistedState,
  type ImportedTrack,
} from '../utils/bridge';
import { findLyricIndex, parseLrc } from '../utils/lrc';

const BROADCAST_NAME = 'aura-music-sync';

export type PlayerApi = ReturnType<typeof usePlayer>;

function randomPick(ids: string[], exclude?: string): string | null {
  if (!ids.length) return null;
  const pool = ids.length > 1 && exclude ? ids.filter((id) => id !== exclude) : ids;
  return pool[Math.floor(Math.random() * pool.length)] ?? null;
}

export function usePlayer() {
  const [tracks, setTracks] = useState<Track[]>(DEMO_TRACKS);
  const [playlists, setPlaylists] = useState<Playlist[]>(DEMO_PLAYLISTS);
  const [likedIds, setLikedIds] = useState<string[]>(['demo-glass-afternoon', 'demo-vinyl-sea']);
  const [queue, setQueue] = useState<string[]>(DEMO_TRACKS.map((t) => t.id));
  const [currentTrackId, setCurrentTrackId] = useState<string | null>(DEMO_TRACKS[0].id);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(DEMO_TRACKS[0].duration);
  const [volume, setVolumeState] = useState(0.72);
  const [muted, setMuted] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('loop');
  const [historyIds, setHistoryIds] = useState<string[]>([]);
  const [eqEnabled, setEqEnabled] = useState(false);
  const [eqPreset, setEqPresetValue] = useState('默认');
  const [eqBands, setEqBands] = useState<number[]>([...DEFAULT_EQ_PRESETS['默认']]);
  const [lyrics, setLyrics] = useState<LyricLine[]>([]);
  const [ready, setReady] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const filtersRef = useRef<BiquadFilterNode[]>([]);
  const channelRef = useRef<BroadcastChannel | null>(null);
  const lyricCacheRef = useRef<Map<string, LyricLine[]>>(new Map());
  const hydratedRef = useRef(false);
  const toastTimerRef = useRef<number | null>(null);

  const trackMap = useMemo(() => new Map(tracks.map((t) => [t.id, t])), [tracks]);
  const currentTrack = currentTrackId ? trackMap.get(currentTrackId) ?? null : null;
  const activeLyricIndex = useMemo(
    () => findLyricIndex(lyrics, currentTime),
    [lyrics, currentTime],
  );

  const notify = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  // 初始化音频元素与广播通道
  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'metadata';
    audioRef.current = audio;

    if (typeof BroadcastChannel !== 'undefined') {
      channelRef.current = new BroadcastChannel(BROADCAST_NAME);
    }

    return () => {
      audio.pause();
      audio.src = '';
      channelRef.current?.close();
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // 恢复本地持久化状态
  useEffect(() => {
    let cancelled = false;
    loadPersistedState()
      .then((raw) => {
        if (cancelled || !raw) return;
        const saved = JSON.parse(raw) as Partial<PersistedState>;
        const builtinIds = new Set(DEMO_TRACKS.map((t) => t.id));
        const localTracks = (saved.trackIds ?? [])
          .filter((id) => !builtinIds.has(id))
          .map((id) => trackMap.get(id))
          .filter((t): t is Track => Boolean(t && (t.source === 'demo' || !t.src.startsWith('blob:'))));

        if (localTracks.length) {
          setTracks((prev) => {
            const existing = new Set(prev.map((t) => t.id));
            return [...prev, ...localTracks.filter((t) => !existing.has(t.id))];
          });
        }
        if (saved.playlists?.length) setPlaylists(saved.playlists);
        if (saved.likedIds) setLikedIds(saved.likedIds);
        if (saved.currentTrackId) setCurrentTrackId(saved.currentTrackId);
        if (typeof saved.volume === 'number') setVolumeState(saved.volume);
        if (saved.repeatMode) setRepeatMode(saved.repeatMode);
        if (typeof saved.eqEnabled === 'boolean') setEqEnabled(saved.eqEnabled);
        if (saved.eqPreset) setEqPresetValue(saved.eqPreset);
        if (Array.isArray(saved.eqBands) && saved.eqBands.length === 5) setEqBands(saved.eqBands);
        if (saved.historyIds) setHistoryIds(saved.historyIds);
      })
      .catch(() => {
        // 首启或数据损坏时直接使用默认曲库
      })
      .finally(() => {
        if (!cancelled) {
          hydratedRef.current = true;
          setReady(true);
        }
      });
    return () => {
      cancelled = true;
    };
    // 仅在挂载时恢复
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 状态持久化（节流写入）
  useEffect(() => {
    if (!ready || !hydratedRef.current) return;
    const timer = window.setTimeout(() => {
      const payload: PersistedState = {
        trackIds: tracks.map((t) => t.id),
        playlists,
        likedIds,
        currentTrackId,
        volume,
        repeatMode,
        eqEnabled,
        eqPreset,
        eqBands,
        historyIds: historyIds.slice(0, 60),
      };
      savePersistedState(JSON.stringify(payload)).catch(() => undefined);
    }, 500);
    return () => window.clearTimeout(timer);
  }, [
    ready,
    tracks,
    playlists,
    likedIds,
    currentTrackId,
    volume,
    repeatMode,
    eqEnabled,
    eqPreset,
    eqBands,
    historyIds,
  ]);

  // 均衡器音频图（按需创建）
  const ensureEqGraph = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || audioCtxRef.current || filtersRef.current.length) return;
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    try {
      const ctx = new Ctor();
      const source = ctx.createMediaElementSource(audio);
      const filters = EQ_FREQUENCIES.map((freq, i) => {
        const filter = ctx.createBiquadFilter();
        filter.type = i === 0 ? 'lowshelf' : i === EQ_FREQUENCIES.length - 1 ? 'highshelf' : 'peaking';
        filter.frequency.value = freq;
        filter.Q.value = 1.0;
        filter.gain.value = eqBands[i] ?? 0;
        return filter;
      });
      let prev: AudioNode = source;
      for (const filter of filters) {
        prev.connect(filter);
        prev = filter;
      }
      prev.connect(ctx.destination);
      audioCtxRef.current = ctx;
      filtersRef.current = filters;
    } catch {
      // 某些 webview 对本地 asset 协议禁用 MediaElementSource，保持直连播放
    }
  }, [eqBands]);

  useEffect(() => {
    if (eqEnabled) {
      ensureEqGraph();
      audioCtxRef.current?.resume().catch(() => undefined);
    }
    filtersRef.current.forEach((f, i) => {
      f.gain.setTargetAtTime(eqEnabled ? (eqBands[i] ?? 0) : 0, audioCtxRef.current?.currentTime ?? 0, 0.03);
    });
  }, [eqEnabled, eqBands, ensureEqGraph]);

  // 加载当前曲目歌词
  useEffect(() => {
    if (!currentTrack) {
      setLyrics([]);
      return;
    }
    const cached = lyricCacheRef.current.get(currentTrack.id);
    if (cached) {
      setLyrics(cached);
      return;
    }
    if (currentTrack.lrcText) {
      const parsed = parseLrc(currentTrack.lrcText);
      lyricCacheRef.current.set(currentTrack.id, parsed);
      setLyrics(parsed);
      return;
    }
    if (!currentTrack.lyricsUrl) {
      setLyrics([]);
      return;
    }
    let active = true;
    fetch(currentTrack.lyricsUrl)
      .then((res) => (res.ok ? res.text() : ''))
      .then((text) => {
        if (!active) return;
        const parsed = parseLrc(text);
        lyricCacheRef.current.set(currentTrack.id, parsed);
        setLyrics(parsed);
      })
      .catch(() => {
        if (active) setLyrics([]);
      });
    return () => {
      active = false;
    };
  }, [currentTrack]);

  // 同步音量与静音
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = muted ? 0 : volume;
    audio.muted = muted;
  }, [volume, muted]);

  // 切歌：加载音源
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (!currentTrack) {
      audio.pause();
      audio.src = '';
      setCurrentTime(0);
      return;
    }
    setCurrentTime(0);
    setDuration(currentTrack.duration || 0);
    audio.src = currentTrack.src;
    audio.load();
    if (isPlaying) {
      audio.play().catch(() => setIsPlaying(false));
    }
    // 只在切歌时触发；播放状态由下方 effect 控制
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentTrack?.id, currentTrack?.src]);

  // 播放/暂停
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;
    if (isPlaying) {
      audioCtxRef.current?.resume().catch(() => undefined);
      audio.play().catch(() => setIsPlaying(false));
    } else {
      audio.pause();
    }
  }, [isPlaying, currentTrack]);

  const playNext = useCallback(
    (manual = false) => {
      if (!queue.length) return;
      let nextId: string | null = null;
      const idx = queue.indexOf(currentTrackId ?? '');
      if (repeatMode === 'shuffle') {
        nextId = randomPick(queue, currentTrackId ?? undefined);
      } else if (idx === -1) {
        nextId = queue[0];
      } else if (idx + 1 < queue.length) {
        nextId = queue[idx + 1];
      } else if (repeatMode === 'single' && !manual) {
        const audio = audioRef.current;
        if (audio) {
          audio.currentTime = 0;
          audio.play().catch(() => undefined);
          return;
        }
      } else if (repeatMode === 'loop' || manual) {
        nextId = queue[0];
      }
      if (!nextId) {
        setIsPlaying(false);
        return;
      }
      setCurrentTrackId(nextId);
      setHistoryIds((prev) => [nextId!, ...prev].slice(0, 60));
      setTracks((prev) =>
        prev.map((t) => (t.id === nextId ? { ...t, playCount: (t.playCount ?? 0) + 1 } : t)),
      );
      setIsPlaying(true);
    },
    [queue, currentTrackId, repeatMode],
  );

  const playPrev = useCallback(() => {
    const audio = audioRef.current;
    if (audio && audio.currentTime > 3) {
      audio.currentTime = 0;
      setCurrentTime(0);
      return;
    }
    if (!queue.length) return;
    const idx = queue.indexOf(currentTrackId ?? '');
    const prevId =
      repeatMode === 'shuffle'
        ? randomPick(queue, currentTrackId ?? undefined)
        : queue[(idx <= 0 ? queue.length - 1 : idx - 1)];
    if (prevId) {
      setCurrentTrackId(prevId);
      setIsPlaying(true);
    }
  }, [queue, currentTrackId, repeatMode]);

  // 音频事件监听
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const onTime = () => setCurrentTime(audio.currentTime || 0);
    const onMeta = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
        setTracks((prev) =>
          prev.map((t) => (t.id === currentTrackId && t.duration !== audio.duration ? { ...t, duration: audio.duration } : t)),
        );
      }
    };
    const onEnd = () => playNext(false);
    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);
    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('loadedmetadata', onMeta);
    audio.addEventListener('durationchange', onMeta);
    audio.addEventListener('ended', onEnd);
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    return () => {
      audio.removeEventListener('timeupdate', onTime);
      audio.removeEventListener('loadedmetadata', onMeta);
      audio.removeEventListener('durationchange', onMeta);
      audio.removeEventListener('ended', onEnd);
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
    };
  }, [playNext, currentTrackId]);

  // 向桌面歌词窗口广播播放状态
  useEffect(() => {
    if (!channelRef.current) return;
    channelRef.current.postMessage({
      type: 'state',
      track: currentTrack ? {
        title: currentTrack.title,
        artist: currentTrack.artist,
        cover: currentTrack.cover,
      } : null,
      isPlaying,
      currentTime,
      duration,
      lyrics,
      activeLyricIndex,
    });
  }, [currentTrack, isPlaying, currentTime, duration, lyrics, activeLyricIndex]);

  const seek = useCallback((time: number) => {
    const audio = audioRef.current;
    const clamped = Math.max(0, Math.min(time, duration || 0));
    if (audio) audio.currentTime = clamped;
    setCurrentTime(clamped);
  }, [duration]);

  const togglePlay = useCallback(() => {
    if (!currentTrackId && queue.length) setCurrentTrackId(queue[0]);
    setIsPlaying((p) => !p);
  }, [currentTrackId, queue]);

  const setVolume = useCallback((value: number) => {
    setVolumeState(Math.max(0, Math.min(1, value)));
    if (value > 0) setMuted(false);
  }, []);

  const toggleMute = useCallback(() => setMuted((m) => !m), []);

  const playTrack = useCallback(
    (id: string, newQueue?: string[]) => {
      if (newQueue) setQueue(newQueue);
      if (id === currentTrackId) {
        setIsPlaying(true);
      } else {
        setCurrentTrackId(id);
        setHistoryIds((prev) => [id, ...prev].slice(0, 60));
        setTracks((prev) =>
          prev.map((t) => (t.id === id ? { ...t, playCount: (t.playCount ?? 0) + 1 } : t)),
        );
      }
      setIsPlaying(true);
    },
    [currentTrackId],
  );

  const playPlaylist = useCallback(
    (playlistId: string, shuffle = false) => {
      const pl = playlists.find((p) => p.id === playlistId);
      if (!pl || !pl.trackIds.length) {
        notify('这个歌单还没有歌曲');
        return;
      }
      const ids = pl.trackIds.filter((id) => trackMap.has(id));
      const ordered = shuffle ? [...ids].sort(() => Math.random() - 0.5) : ids;
      if (shuffle) setRepeatMode('shuffle');
      playTrack(ordered[0], ordered);
    },
    [playlists, trackMap, playTrack, notify],
  );

  const toggleLike = useCallback((id: string) => {
    setLikedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [id, ...prev]));
  }, []);

  const createPlaylist = useCallback(
    (name: string, trackIds: string[] = []): Playlist => {
      const pl: Playlist = {
        id: `pl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: name.trim() || '新建歌单',
        description: '由你创建的私人歌单',
        cover: trackIds.length ? trackMap.get(trackIds[0])?.cover : undefined,
        trackIds,
        createdAt: Date.now(),
      };
      setPlaylists((prev) => [...prev, pl]);
      notify(`已创建歌单「${pl.name}」`);
      return pl;
    },
    [trackMap, notify],
  );

  const deletePlaylist = useCallback(
    (id: string) => {
      setPlaylists((prev) => prev.filter((p) => p.id !== id || p.builtin));
      notify('已删除歌单');
    },
    [notify],
  );

  const addToPlaylist = useCallback(
    (playlistId: string, trackIds: string[]) => {
      setPlaylists((prev) =>
        prev.map((p) => {
          if (p.id !== playlistId) return p;
          const merged = [...p.trackIds];
          for (const id of trackIds) {
            if (!merged.includes(id)) merged.push(id);
          }
          return {
            ...p,
            trackIds: merged,
            cover: p.cover ?? trackMap.get(merged[0])?.cover,
          };
        }),
      );
      const pl = playlists.find((p) => p.id === playlistId);
      notify(`已添加到「${pl?.name ?? '歌单'}」`);
    },
    [playlists, trackMap, notify],
  );

  const removeFromPlaylist = useCallback((playlistId: string, trackId: string) => {
    setPlaylists((prev) =>
      prev.map((p) =>
        p.id === playlistId ? { ...p, trackIds: p.trackIds.filter((id) => id !== trackId) } : p,
      ),
    );
  }, []);

  const renamePlaylist = useCallback((playlistId: string, name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setPlaylists((prev) => prev.map((p) => (p.id === playlistId ? { ...p, name: trimmed } : p)));
  }, []);

  const addToQueue = useCallback(
    (trackId: string) => {
      setQueue((prev) => [...prev, trackId]);
      notify('已加入播放队列');
    },
    [notify],
  );

  const removeFromQueue = useCallback((index: number) => {
    setQueue((prev) => prev.filter((_, i) => i !== index));
  }, []);

  const moveQueueItem = useCallback((from: number, to: number) => {
    setQueue((prev) => {
      if (to < 0 || to >= prev.length || from === to) return prev;
      const next = [...prev];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });
  }, []);

  const clearQueue = useCallback(() => {
    setQueue(currentTrackId ? [currentTrackId] : []);
    notify('已清空播放队列');
  }, [currentTrackId, notify]);

  const ingestImported = useCallback(
    (imported: ImportedTrack[]) => {
      if (!imported.length) return;
      const newTracks: Track[] = imported.map((item) => ({
        id: item.id,
        title: item.title,
        artist: item.artist,
        album: item.album,
        duration: item.duration,
        cover: item.cover ?? '/covers/glass-afternoon.svg',
        src: item.src,
        path: item.path,
        lrcText: item.lrcText,
        source: 'local',
        addedAt: Date.now(),
        quality: 'LOCAL',
      }));
      const existing = new Set(tracks.map((t) => t.id));
      const unique = newTracks.filter((t) => !existing.has(t.id));
      if (!unique.length) {
        notify('所选文件已在曲库中');
        return;
      }
      setTracks((prev) => [...prev, ...unique]);
      setQueue((q) => [...q, ...unique.map((t) => t.id)]);
      notify(`已导入 ${unique.length} 首本地音乐`);
    },
    [tracks, notify],
  );

  const importFiles = useCallback(async () => {
    try {
      ingestImported(await pickLocalAudioFiles());
    } catch (err) {
      notify(`导入失败：${err instanceof Error ? err.message : String(err)}`);
    }
  }, [ingestImported, notify]);

  const importFolder = useCallback(async () => {
    try {
      ingestImported(await pickLocalMusicFolder());
    } catch (err) {
      notify(`导入失败：${err instanceof Error ? err.message : String(err)}`);
    }
  }, [ingestImported, notify]);

  const applyEqPreset = useCallback((preset: string) => {
    const bands = DEFAULT_EQ_PRESETS[preset];
    if (!bands) return;
    setEqPresetValue(preset);
    setEqBands([...bands]);
  }, []);

  return {
    tracks,
    trackMap,
    playlists,
    likedIds,
    queue,
    currentTrackId,
    currentTrack,
    isPlaying,
    currentTime,
    duration,
    volume,
    muted,
    repeatMode,
    historyIds,
    eqEnabled,
    eqPreset,
    eqBands,
    lyrics,
    activeLyricIndex,
    toast,
    ready,
    notify,
    seek,
    togglePlay,
    setVolume,
    toggleMute,
    setRepeatMode,
    playNext,
    playPrev,
    playTrack,
    playPlaylist,
    toggleLike,
    createPlaylist,
    deletePlaylist,
    addToPlaylist,
    removeFromPlaylist,
    renamePlaylist,
    addToQueue,
    removeFromQueue,
    moveQueueItem,
    clearQueue,
    importFiles,
    importFolder,
    setEqEnabled,
    setEqPreset: applyEqPreset,
    setEqBands,
  };
}
