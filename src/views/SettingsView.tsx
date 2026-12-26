import {
  Info,
  Keyboard,
  Palette,
  Repeat,
  SlidersHorizontal,
  Volume2,
} from 'lucide-react';
import { DEFAULT_EQ_PRESETS } from '../data/library';
import { SKINS } from '../data/skins';
import type { PlayerApi } from '../hooks/usePlayer';
import type { RepeatMode } from '../types/music';
import { isTauri } from '../utils/bridge';

interface Props {
  player: PlayerApi;
  skinId: string;
  onOpenSkinDrawer: () => void;
}

const REPEAT_OPTIONS: { mode: RepeatMode; label: string }[] = [
  { mode: 'loop', label: '列表循环' },
  { mode: 'single', label: '单曲循环' },
  { mode: 'shuffle', label: '随机播放' },
  { mode: 'order', label: '顺序播放' },
];

const SHORTCUTS: { keys: string; desc: string }[] = [
  { keys: '空格', desc: '播放 / 暂停' },
  { keys: '← / →', desc: '快退 / 快进 5 秒' },
  { keys: '↑ / ↓', desc: '音量 ±5%' },
  { keys: 'M', desc: '静音 / 取消静音' },
  { keys: 'Q', desc: '打开 / 关闭播放队列' },
  { keys: 'L', desc: '喜欢 / 取消喜欢当前歌曲' },
];

export default function SettingsView({ player, skinId, onOpenSkinDrawer }: Props) {
  const skin = SKINS.find((s) => s.id === skinId) ?? SKINS[0];
  const volumePercent = Math.round((player.muted ? 0 : player.volume) * 100);

  return (
    <div className="settings-view">
      <div className="page-header">
        <div
          className="page-cover"
          style={{
            display: 'grid',
            placeItems: 'center',
            background: 'var(--cover-default)',
            color: 'var(--violet)',
          }}
        >
          <SlidersHorizontal size={48} strokeWidth={1.3} />
        </div>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div className="page-title">设置</div>
          <div className="page-desc">外观、播放与音效等软件相关设置，改动即时生效并自动保存。</div>
          <div className="page-meta">
            <span>Aura Music</span>
            <span>{isTauri() ? '桌面版' : '浏览器预览'}</span>
          </div>
        </div>
      </div>

      {/* 外观 */}
      <div className="section-title">
        外观 <small>主题配色</small>
      </div>
      <div className="settings-card">
        <div className="settings-row">
          <div className="settings-label">
            <Palette size={16} />
            <div>
              <div className="settings-name">皮肤</div>
              <div className="settings-desc">当前：{skin.name} · {skin.desc}</div>
            </div>
          </div>
          <div className="settings-control">
            <span className="skin-dot-group">
              {skin.swatches.map((color) => (
                <i key={color} style={{ background: color }} />
              ))}
            </span>
            <button className="pill-btn sm" onClick={onOpenSkinDrawer}>
              更换皮肤
            </button>
          </div>
        </div>
      </div>

      {/* 播放 */}
      <div className="section-title">
        播放 <small>循环方式与音量</small>
      </div>
      <div className="settings-card">
        <div className="settings-row">
          <div className="settings-label">
            <Repeat size={16} />
            <div>
              <div className="settings-name">循环方式</div>
              <div className="settings-desc">切到列表末尾后的行为</div>
            </div>
          </div>
          <div className="settings-control">
            <div className="seg-chips">
              {REPEAT_OPTIONS.map((opt) => (
                <button
                  key={opt.mode}
                  className={`preset-chip ${player.repeatMode === opt.mode ? 'active' : ''}`}
                  onClick={() => player.setRepeatMode(opt.mode)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="settings-row">
          <div className="settings-label">
            <Volume2 size={16} />
            <div>
              <div className="settings-name">音量</div>
              <div className="settings-desc">当前 {volumePercent}%{player.muted ? '（已静音）' : ''}</div>
            </div>
          </div>
          <div className="settings-control">
            <input
              className="range"
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={player.muted ? 0 : player.volume}
              style={{ '--fill': `${volumePercent}%` } as React.CSSProperties}
              onChange={(e) => player.setVolume(Number(e.target.value))}
              aria-label="音量"
            />
            <span className="settings-value">{volumePercent}%</span>
          </div>
        </div>
      </div>

      {/* 音效 */}
      <div className="section-title">
        音效 <small>均衡器</small>
      </div>
      <div className="settings-card">
        <div className="settings-row">
          <div className="settings-label">
            <SlidersHorizontal size={16} />
            <div>
              <div className="settings-name">均衡器</div>
              <div className="settings-desc">当前预设：{player.eqPreset}</div>
            </div>
          </div>
          <div className="settings-control">
            <button
              className={`preset-chip ${player.eqEnabled ? 'active' : ''}`}
              onClick={() => player.setEqEnabled(!player.eqEnabled)}
            >
              {player.eqEnabled ? '已开启' : '已关闭'}
            </button>
          </div>
        </div>

        <div className="settings-row">
          <div className="settings-label">
            <div>
              <div className="settings-name">预设</div>
              <div className="settings-desc">选择预设会自动开启均衡器</div>
            </div>
          </div>
          <div className="settings-control">
            <div className="seg-chips">
              {Object.keys(DEFAULT_EQ_PRESETS).map((name) => (
                <button
                  key={name}
                  className={`preset-chip ${player.eqPreset === name ? 'active' : ''}`}
                  onClick={() => {
                    player.setEqPreset(name);
                    player.setEqEnabled(true);
                  }}
                >
                  {name}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 快捷键 */}
      <div className="section-title">
        快捷键 <small>全局可用</small>
      </div>
      <div className="settings-card">
        <div className="shortcut-grid">
          {SHORTCUTS.map((item) => (
            <div className="shortcut-item" key={item.keys}>
              <Keyboard size={14} className="shortcut-icon" />
              <span className="shortcut-keys">{item.keys}</span>
              <span className="shortcut-desc">{item.desc}</span>
            </div>
          ))}
        </div>
      </div>

      {/* 关于 */}
      <div className="section-title">
        关于 <small>软件信息</small>
      </div>
      <div className="settings-card">
        <div className="settings-row">
          <div className="settings-label">
            <Info size={16} />
            <div>
              <div className="settings-name">Aura Music</div>
              <div className="settings-desc">轻玻璃拟态桌面音乐播放器</div>
            </div>
          </div>
          <div className="settings-control">
            <span className="settings-value">v1.0.0</span>
          </div>
        </div>
        <div className="settings-row">
          <div className="settings-label">
            <div>
              <div className="settings-name">运行环境</div>
              <div className="settings-desc">React 18 · TypeScript · Tauri v2</div>
            </div>
          </div>
          <div className="settings-control">
            <span className="settings-value">{isTauri() ? '桌面端' : '浏览器'}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
