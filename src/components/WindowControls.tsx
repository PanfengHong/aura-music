import { Copy, Minus, Square, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { isTauri } from '../utils/bridge';

type ResizeDirection = 'East' | 'North' | 'NorthEast' | 'NorthWest' | 'South' | 'SouthEast' | 'SouthWest' | 'West';

const RESIZE_HANDLES: { direction: ResizeDirection; className: string }[] = [
  { direction: 'North', className: 'resize-n' },
  { direction: 'South', className: 'resize-s' },
  { direction: 'East', className: 'resize-e' },
  { direction: 'West', className: 'resize-w' },
  { direction: 'NorthEast', className: 'resize-ne' },
  { direction: 'NorthWest', className: 'resize-nw' },
  { direction: 'SouthEast', className: 'resize-se' },
  { direction: 'SouthWest', className: 'resize-sw' },
];

/** 同步原生窗口最大化状态到 html.window-maximized，用于拖拽最大化时收起圆角。 */
export function useWindowMaximized(): boolean {
  const tauri = isTauri();
  const [maximized, setMaximized] = useState(false);

  useEffect(() => {
    let disposed = false;
    let unlisten: (() => void) | undefined;

    if (tauri) {
      const appWindow = getCurrentWindow();
      appWindow.isMaximized().then((value) => {
        if (!disposed) setMaximized(value);
      }).catch(() => undefined);
      appWindow.onResized(() => {
        appWindow.isMaximized().then((value) => {
          if (!disposed) setMaximized(value);
        }).catch(() => undefined);
      }).then((fn) => {
        if (disposed) fn();
        else unlisten = fn;
      }).catch(() => undefined);
    } else {
      const onFullscreen = () => setMaximized(Boolean(document.fullscreenElement));
      document.addEventListener('fullscreenchange', onFullscreen);
      return () => document.removeEventListener('fullscreenchange', onFullscreen);
    }

    return () => {
      disposed = true;
      unlisten?.();
    };
  }, [tauri]);

  useEffect(() => {
    document.documentElement.classList.toggle('window-maximized', maximized);
  }, [maximized]);

  return maximized;
}

/** 给任意顶栏/容器绑定无边框窗口拖拽（自动跳过按钮与输入控件）。 */
export function useWindowDrag() {
  const tauri = isTauri();
  return useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      if (!tauri || event.button !== 0) return;
      if ((event.target as HTMLElement).closest('button, input, textarea, [data-no-drag]')) return;
      getCurrentWindow().startDragging().catch(() => undefined);
    },
    [tauri],
  );
}

interface ControlsProps {
  compact?: boolean;
  maximized?: boolean;
  onFallback?: (message: string) => void;
}

/** 最小化 / 最大化 / 关闭三个按钮，直接嵌入 topbar-actions 等容器。 */
export function WindowControls({ compact = false, maximized = false, onFallback }: ControlsProps) {
  const tauri = isTauri();

  const minimize = async () => {
    if (!tauri) {
      window.blur();
      return;
    }
    await getCurrentWindow().minimize().catch(() => undefined);
  };

  const toggleMaximize = async () => {
    if (!tauri) {
      if (document.fullscreenElement) {
        await document.exitFullscreen().catch(() => undefined);
      } else {
        await document.documentElement.requestFullscreen().catch(() => undefined);
      }
      return;
    }
    const appWindow = getCurrentWindow();
    const isMax = await appWindow.isMaximized().catch(() => false);
    if (isMax) await appWindow.unmaximize().catch(() => undefined);
    else await appWindow.maximize().catch(() => undefined);
  };

  const close = async () => {
    if (!tauri) {
      onFallback?.('浏览器预览模式不支持关闭窗口');
      return;
    }
    await getCurrentWindow().close().catch(() => undefined);
  };

  const iconSize = compact ? 13 : 15;

  return (
    <div className={`window-controls ${compact ? 'compact' : ''}`}>
      <button className="window-control" onClick={minimize} aria-label="最小化" title="最小化">
        <Minus size={iconSize} strokeWidth={1.8} />
      </button>
      <button
        className="window-control"
        onClick={toggleMaximize}
        aria-label={maximized ? '还原' : '最大化'}
        title={maximized ? '还原' : '最大化'}
      >
        {maximized ? <Copy size={compact ? 11 : 13} strokeWidth={1.8} /> : <Square size={compact ? 11 : 13} strokeWidth={1.8} />}
      </button>
      <button className="window-control close" onClick={close} aria-label="关闭" title="关闭">
        <X size={compact ? 14 : 16} strokeWidth={1.8} />
      </button>
    </div>
  );
}

/** 无边框窗口的 8 个边缘缩放手柄。 */
export function WindowResizeHandles({ disabled = false }: { disabled?: boolean }) {
  const tauri = isTauri();
  if (!tauri || disabled) return null;

  return (
    <div className="window-resize-handles" aria-hidden="true">
      {RESIZE_HANDLES.map((handle) => (
        <div
          key={handle.direction}
          className={`window-resize-handle ${handle.className}`}
          onPointerDown={(event) => {
            if (event.button !== 0) return;
            event.preventDefault();
            event.stopPropagation();
            getCurrentWindow().startResizeDragging(handle.direction).catch(() => undefined);
          }}
        />
      ))}
    </div>
  );
}
