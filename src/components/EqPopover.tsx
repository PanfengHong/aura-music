import { SlidersHorizontal } from 'lucide-react';
import type { CSSProperties } from 'react';
import { DEFAULT_EQ_PRESETS, EQ_FREQUENCIES } from '../data/library';
import type { PlayerApi } from '../hooks/usePlayer';

interface Props {
  player: PlayerApi;
  onClose: () => void;
  /** 由父组件量出的定位覆盖（默认贴容器右边缘） */
  style?: CSSProperties;
}

export default function EqPopover({ player, onClose, style }: Props) {
  return (
    <div className="popover" style={style} onClick={(e) => e.stopPropagation()}>
      <div className="popover-title">
        <SlidersHorizontal size={15} color="var(--accent)" />
        音效均衡器
        <button
          className={`preset-chip ${player.eqEnabled ? 'active' : ''}`}
          style={{ marginLeft: 'auto' }}
          onClick={() => player.setEqEnabled(!player.eqEnabled)}
        >
          {player.eqEnabled ? '已开启' : '已关闭'}
        </button>
      </div>

      <div className="preset-chips">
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

      {EQ_FREQUENCIES.map((freq, i) => (
        <div className="eq-band" key={freq}>
          <span className="eq-band-label">{freq >= 1000 ? `${freq / 1000}k` : freq}Hz</span>
          <input
            className="range"
            type="range"
            min={-12}
            max={12}
            step={1}
            value={player.eqBands[i] ?? 0}
            style={{ '--fill': `${(((player.eqBands[i] ?? 0) + 12) / 24) * 100}%` } as React.CSSProperties}
            onChange={(e) => {
              const next = [...player.eqBands];
              next[i] = Number(e.target.value);
              player.setEqBands(next);
              player.setEqEnabled(true);
            }}
          />
          <span className="eq-band-value">{player.eqBands[i] > 0 ? '+' : ''}{player.eqBands[i]}</span>
        </div>
      ))}

      <button className="pill-btn sm" style={{ width: '100%', marginTop: 4 }} onClick={onClose}>
        完成
      </button>
    </div>
  );
}
