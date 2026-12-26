import { ChevronLeft, ChevronRight, Palette, Search, Settings, X } from 'lucide-react';
import { useRef } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent } from 'react';
import { WindowControls, useWindowDrag } from './WindowControls';

interface Props {
  query: string;
  onQueryChange: (value: string) => void;
  /** 聚焦 / 点击搜索框：展开搜索悬浮框（不再直接跳转视图） */
  onSearchOpen: () => void;
  /** 回车：直接以当前输入提交搜索 */
  onSearchSubmit: () => void;
  /** Esc：收起悬浮框 */
  onSearchClose: () => void;
  searchOpen?: boolean;
  /** 预留：桌面歌词与均衡器入口（由播放条按钮触发，顶栏不再渲染对应按钮） */
  onOpenDesktopLyrics?: () => void;
  onToggleEq?: () => void;
  eqOpen?: boolean;
  canBack: boolean;
  canForward: boolean;
  onBack: () => void;
  onForward: () => void;
  maximized?: boolean;
  onCloseFallback?: (message: string) => void;
  /** 播放页沉浸模式：收起搜索框，只保留导航箭头与窗口控制 */
  immersive?: boolean;
  /** 点击设置：在内容区域展示软件设置 */
  onOpenSettings?: () => void;
  /** 当前是否处于设置页（用于按钮高亮） */
  settingsActive?: boolean;
  /** 点击换肤：从右侧滑出皮肤选择框 */
  onOpenSkin?: () => void;
  /** 换肤侧滑框是否已打开 */
  skinOpen?: boolean;
}

export default function TopBar({
  query,
  onQueryChange,
  onSearchOpen,
  onSearchSubmit,
  onSearchClose,
  searchOpen = false,
  canBack,
  canForward,
  onBack,
  onForward,
  maximized = false,
  onCloseFallback,
  immersive = false,
  onOpenSettings,
  settingsActive = false,
  onOpenSkin,
  skinOpen = false,
}: Props) {
  const onPointerDown = useWindowDrag();
  const inputRef = useRef<HTMLInputElement | null>(null);

  const onKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      onSearchSubmit();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      inputRef.current?.blur();
      onSearchClose();
    }
  };

  return (
    <header className={`topbar ${immersive ? 'immersive' : ''}`} onPointerDown={onPointerDown}>
      <div className="nav-arrows">
        <button className="icon-btn" title="后退" disabled={!canBack} onClick={onBack} style={{ opacity: canBack ? 1 : 0.35 }}>
          <ChevronLeft size={18} />
        </button>
        <button className="icon-btn" title="前进" disabled={!canForward} onClick={onForward} style={{ opacity: canForward ? 1 : 0.35 }}>
          <ChevronRight size={18} />
        </button>
      </div>

      <div className={`search-box ${searchOpen ? 'open' : ''}`}>
        <Search size={15} color="var(--text-muted)" />
        <input
          ref={inputRef}
          value={query}
          placeholder="搜索歌曲、歌手、专辑或歌单"
          onChange={(e) => {
            onQueryChange(e.target.value);
            // 提交搜索后悬浮框会收起，继续输入时重新展开以显示新的建议
            onSearchOpen();
          }}
          onFocus={onSearchOpen}
          onClick={onSearchOpen}
          onKeyDown={onKeyDown}
        />
        {query && (
          <button
            className="icon-btn sm"
            onClick={() => {
              onQueryChange('');
              inputRef.current?.focus();
            }}
            title="清除"
          >
            <X size={14} />
          </button>
        )}
      </div>

      <div className="topbar-actions">
        <div className="avatar" title="Aura 用户">A</div>
        <button
          className={`icon-btn ${settingsActive ? 'active' : ''}`}
          onClick={onOpenSettings}
          title="设置"
          aria-label="设置"
        >
          <Settings size={17} />
        </button>
        <button
          className={`icon-btn ${skinOpen ? 'active' : ''}`}
          onClick={onOpenSkin}
          title="换肤"
          aria-label="换肤"
        >
          <Palette size={17} />
        </button>
        <div className="window-divider" />
        <WindowControls maximized={maximized} onFallback={onCloseFallback} />
      </div>
    </header>
  );
}
