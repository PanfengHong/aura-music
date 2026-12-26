import { useCallback, useEffect, useRef, useState } from 'react';
import { WebviewWindow } from '@tauri-apps/api/webviewWindow';
import DesktopLyricsApp from './DesktopLyricsApp';
import EqPopover from './components/EqPopover';
import PlayerBar from './components/PlayerBar';
import PlaylistDialog from './components/PlaylistDialog';
import QueueDrawer from './components/QueueDrawer';
import SearchPanel from './components/SearchPanel';
import Sidebar from './components/Sidebar';
import SkinDrawer from './components/SkinDrawer';
import TopBar from './components/TopBar';
import { WindowResizeHandles, useWindowMaximized } from './components/WindowControls';
import { usePlayer } from './hooks/usePlayer';
import { useSkin } from './hooks/useSkin';
import type { Track, ViewType } from './types/music';
import CollectionView from './views/CollectionView';
import DiscoverView from './views/DiscoverView';
import NowPlayingView from './views/NowPlayingView';
import PlaylistView from './views/PlaylistView';
import SettingsView from './views/SettingsView';

interface NavEntry {
  view: ViewType;
  playlistId: string | null;
}

const INITIAL_NAV: NavEntry = { view: 'discover', playlistId: null };

const SEARCH_HISTORY_KEY = 'aura-music-search-history';
const SEARCH_HISTORY_MAX = 10;

function loadSearchHistory(): string[] {
  try {
    const raw = window.localStorage.getItem(SEARCH_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === 'string' && item.trim().length > 0).slice(0, SEARCH_HISTORY_MAX);
  } catch {
    return [];
  }
}

function saveSearchHistory(list: string[]) {
  try {
    window.localStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(list));
  } catch {
    // 隐私模式等场景下写入失败，忽略即可
  }
}

function MainApp() {
  const player = usePlayer();
  const [history, setHistory] = useState<NavEntry[]>([INITIAL_NAV]);
  const [historyIndex, setHistoryIndex] = useState(0);
  /** 输入框中的实时内容（只影响悬浮框里的搜索建议） */
  const [query, setQuery] = useState('');
  /** 已提交到内容区域的搜索词（点击列表项 / 回车后才更新） */
  const [appliedQuery, setAppliedQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchHistory, setSearchHistory] = useState<string[]>(() => loadSearchHistory());
  const [queueOpen, setQueueOpen] = useState(false);
  const [eqOpen, setEqOpen] = useState(false);
  /** 均衡器浮层相对播放条容器的右偏移：与均衡器按钮右对齐 */
  const [eqOffset, setEqOffset] = useState(0);
  const [skinOpen, setSkinOpen] = useState(false);
  const { skinId, setSkinId } = useSkin();
  const [dialog, setDialog] = useState<{ mode: 'create' | 'add'; trackIds: string[] } | null>(null);
  const toolsRef = useRef<HTMLDivElement | null>(null);
  const maximized = useWindowMaximized();

  const currentNav = history[historyIndex] ?? INITIAL_NAV;
  const { view, playlistId } = currentNav;
  /** 播放页沉浸模式：收起侧边栏与顶部搜索框 */
  const immersive = view === 'now-playing';

  const navigate = useCallback(
    (nextView: ViewType, nextPlaylistId?: string) => {
      const entry: NavEntry = { view: nextView, playlistId: nextPlaylistId ?? null };
      const sliced = history.slice(0, historyIndex + 1);
      const last = sliced[sliced.length - 1];
      setQueueOpen(false);
      setSearchOpen(false);
      setSkinOpen(false);
      // 已经在目标视图：不再追加历史（否则索引会越过数组末尾，后退/前进会错位）
      if (last && last.view === entry.view && last.playlistId === entry.playlistId) return;
      setHistory([...sliced, entry]);
      setHistoryIndex(sliced.length);
    },
    [history, historyIndex],
  );

  const goBack = () => setHistoryIndex((i) => Math.max(0, i - 1));
  const goForward = () => setHistoryIndex((i) => Math.min(history.length - 1, i + 1));

  /** 侧边栏导航：清掉搜索词，回到该视图的默认内容 */
  const handleSidebarNavigate = useCallback(
    (nextView: ViewType, nextPlaylistId?: string) => {
      setQuery('');
      setAppliedQuery('');
      navigate(nextView, nextPlaylistId);
    },
    [navigate],
  );

  const rememberKeyword = useCallback((keyword: string) => {
    setSearchHistory((prev) => {
      const next = [keyword, ...prev.filter((item) => item.toLowerCase() !== keyword.toLowerCase())].slice(0, SEARCH_HISTORY_MAX);
      saveSearchHistory(next);
      return next;
    });
  }, []);

  /** 提交搜索：内容区域展示搜索结果，悬浮框收起 */
  const submitSearch = useCallback(
    (keyword: string) => {
      const trimmed = keyword.trim();
      if (!trimmed) return;
      setQuery(trimmed);
      setAppliedQuery(trimmed);
      rememberKeyword(trimmed);
      navigate('search');
    },
    [navigate, rememberKeyword],
  );

  const removeHistory = useCallback((keyword: string) => {
    setSearchHistory((prev) => {
      const next = prev.filter((item) => item !== keyword);
      saveSearchHistory(next);
      return next;
    });
  }, []);

  const clearHistory = useCallback(() => {
    setSearchHistory([]);
    saveSearchHistory([]);
  }, []);

  const playTrackFromPanel = useCallback(
    (track: Track) => {
      player.playTrack(track.id, player.tracks.map((t) => t.id));
    },
    [player],
  );

  const openDesktopLyrics = useCallback(async () => {
    const isTauri = '__TAURI_INTERNALS__' in window;
    if (isTauri) {
      try {
        const existing = await WebviewWindow.getByLabel('lyrics');
        if (existing) {
          await existing.setFocus();
          return;
        }
        new WebviewWindow('lyrics', {
          url: '/?window=lyrics',
          title: 'Aura 桌面歌词',
          width: 480,
          height: 280,
          minWidth: 320,
          minHeight: 180,
          transparent: false,
          decorations: false,
          shadow: false,
          alwaysOnTop: true,
          resizable: true,
          center: true,
        });
        return;
      } catch {
        // 桌面窗口创建失败时回退到浏览器窗口
      }
    }
    window.open('/?window=lyrics', 'aura-desktop-lyrics', 'width=480,height=280');
  }, []);

  // 全局快捷键
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        player.togglePlay();
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        player.seek(player.currentTime + 5);
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        player.seek(player.currentTime - 5);
      } else if (e.code === 'ArrowUp') {
        e.preventDefault();
        player.setVolume(player.volume + 0.05);
      } else if (e.code === 'ArrowDown') {
        e.preventDefault();
        player.setVolume(player.volume - 0.05);
      } else if (e.key.toLowerCase() === 'm') {
        player.toggleMute();
      } else if (e.key.toLowerCase() === 'q') {
        setQueueOpen((v) => !v);
      } else if (e.key.toLowerCase() === 'l' && player.currentTrack) {
        player.toggleLike(player.currentTrack.id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [player]);

  // 点击空白处关闭均衡器浮层
  useEffect(() => {
    if (!eqOpen) return;
    const onClick = (e: MouseEvent) => {
      if (toolsRef.current && !toolsRef.current.contains(e.target as Node)) {
        const target = e.target as HTMLElement;
        if (!target.closest('.topbar')) setEqOpen(false);
      }
    };
    window.addEventListener('mousedown', onClick);
    return () => window.removeEventListener('mousedown', onClick);
  }, [eqOpen]);

  // 均衡器浮层与均衡器按钮右对齐：量出按钮相对播放条容器右边缘的距离
  useEffect(() => {
    if (!eqOpen) return;
    const measure = () => {
      const trigger = document.querySelector<HTMLElement>('[data-eq-trigger]');
      const wrap = toolsRef.current;
      if (!trigger || !wrap) return;
      const t = trigger.getBoundingClientRect();
      const w = wrap.getBoundingClientRect();
      setEqOffset(Math.max(0, Math.round(w.right - t.right)));
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [eqOpen]);

  // Esc 关闭换肤侧滑框
  useEffect(() => {
    if (!skinOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSkinOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [skinOpen]);

  // 点击搜索框与悬浮框之外的位置时收起悬浮框
  useEffect(() => {
    if (!searchOpen) return;
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (target.closest('.search-box') || target.closest('.search-panel')) return;
      setSearchOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSearchOpen(false);
    };
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [searchOpen]);

  const renderContent = () => {
    if (view === 'settings') {
      return (
        <SettingsView
          player={player}
          skinId={skinId}
          onOpenSkinDrawer={() => {
            setQueueOpen(false);
            setSkinOpen(true);
          }}
        />
      );
    }
    if (view === 'now-playing') {
      return (
        <NowPlayingView
          player={player}
          onAddToPlaylist={(trackIds) => setDialog({ mode: 'add', trackIds })}
        />
      );
    }
    if (view === 'discover') {
      return (
        <DiscoverView
          player={player}
          onOpenPlaylist={(id) => navigate('playlist', id)}
          onAddToPlaylist={(trackIds) => setDialog({ mode: 'add', trackIds })}
        />
      );
    }
    if (view === 'playlist') {
      const pl = player.playlists.find((p) => p.id === playlistId);
      if (!pl) {
        return <DiscoverView player={player} onOpenPlaylist={(id) => navigate('playlist', id)} onAddToPlaylist={(ids) => setDialog({ mode: 'add', trackIds: ids })} />;
      }
      return (
        <PlaylistView
          player={player}
          playlist={pl}
          onAddToPlaylist={(trackIds) => setDialog({ mode: 'add', trackIds })}
          onNotify={player.notify}
        />
      );
    }
    return (
      <CollectionView
        player={player}
        view={view}
        query={appliedQuery}
        onOpenPlaylist={(id) => navigate('playlist', id)}
        onAddToPlaylist={(trackIds) => setDialog({ mode: 'add', trackIds })}
      />
    );
  };

  return (
    <div className="ambient-bg">
      <span className="orb orb-1" />
      <span className="orb orb-2" />
      <span className="orb orb-3" />
      <span className="orb orb-4" />
      <WindowResizeHandles disabled={maximized} />

      <div className="app-shell">
        <div className={`app-body ${immersive ? 'immersive' : ''}`}>
          <Sidebar
            player={player}
            view={view}
            selectedPlaylistId={playlistId}
            recentActive={view === 'search' && !appliedQuery}
            onNavigate={handleSidebarNavigate}
            onCreatePlaylist={() => setDialog({ mode: 'create', trackIds: [] })}
          />

          <main className="main-panel glass">
            <TopBar
              query={query}
              onQueryChange={setQuery}
              onSearchOpen={() => setSearchOpen(true)}
              onSearchSubmit={() => submitSearch(query)}
              onSearchClose={() => setSearchOpen(false)}
              searchOpen={searchOpen}
              onOpenDesktopLyrics={openDesktopLyrics}
              onToggleEq={() => setEqOpen((v) => !v)}
              eqOpen={eqOpen}
              canBack={historyIndex > 0}
              canForward={historyIndex < history.length - 1}
              onBack={goBack}
              onForward={goForward}
              maximized={maximized}
              onCloseFallback={player.notify}
              immersive={immersive}
              onOpenSettings={() => navigate('settings')}
              settingsActive={view === 'settings'}
              onOpenSkin={() => {
                setQueueOpen(false);
                setSkinOpen((v) => !v);
              }}
              skinOpen={skinOpen}
            />
            <div className="content-area">
              <div className={`content-scroll ${view === 'now-playing' ? 'now-playing' : ''}`}>
                {renderContent()}
              </div>
              {searchOpen && !immersive && (
                <SearchPanel
                  player={player}
                  query={query}
                  history={searchHistory}
                  onSelect={submitSearch}
                  onPlayTrack={playTrackFromPanel}
                  onRemoveHistory={removeHistory}
                  onClearHistory={clearHistory}
                  onClose={() => setSearchOpen(false)}
                />
              )}
              {/* 换肤侧滑框只覆盖内容区，顶栏与窗口控制按钮保持可操作 */}
              {skinOpen && (
                <>
                  <div className="drawer-backdrop" onMouseDown={() => setSkinOpen(false)} />
                  <SkinDrawer
                    skinId={skinId}
                    onSelect={setSkinId}
                    onClose={() => setSkinOpen(false)}
                  />
                </>
              )}
            </div>
          </main>

          {queueOpen && <QueueDrawer player={player} onClose={() => setQueueOpen(false)} />}
        </div>

        <div ref={toolsRef} style={{ position: 'relative' }}>
          {eqOpen && (
            <EqPopover
              player={player}
              onClose={() => setEqOpen(false)}
              style={{ right: eqOffset }}
            />
          )}
          <PlayerBar
            player={player}
            onOpenNowPlaying={() => {
              // 已在播放页时再点一次封面即返回上一页，避免侧边栏收起后无路可退
              if (immersive) goBack();
              else navigate('now-playing');
            }}
            onToggleQueue={() => setQueueOpen((v) => !v)}
            onToggleEq={() => setEqOpen((v) => !v)}
            queueOpen={queueOpen}
            eqOpen={eqOpen}
          />
        </div>
      </div>

      {dialog && (
        <PlaylistDialog
          mode={dialog.mode}
          player={player}
          trackIds={dialog.trackIds}
          onClose={() => setDialog(null)}
          onCreated={(id) => navigate('playlist', id)}
        />
      )}

      {player.toast && <div className="toast">{player.toast}</div>}
    </div>
  );
}

export default function App() {
  const isLyricsWindow =
    typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('window') === 'lyrics';
  return isLyricsWindow ? <DesktopLyricsApp /> : <MainApp />;
}
