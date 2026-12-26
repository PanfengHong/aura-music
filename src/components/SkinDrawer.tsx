import { Check, Palette, X } from 'lucide-react';
import { SKINS } from '../data/skins';

interface Props {
  skinId: string;
  onSelect: (id: string) => void;
  onClose: () => void;
}

/** 换肤侧滑框：从右侧滑出，点击色卡即时切换皮肤。 */
export default function SkinDrawer({ skinId, onSelect, onClose }: Props) {
  return (
    <aside className="skin-drawer" role="dialog" aria-label="换肤">
      <div className="drawer-header">
        <div>
          <div className="drawer-title">
            <Palette size={15} color="var(--accent)" style={{ verticalAlign: -2, marginRight: 6 }} />
            换肤
          </div>
          <div className="drawer-sub">点击色卡立即生效，自动记住你的选择</div>
        </div>
        <button className="icon-btn sm" onClick={onClose} title="关闭">
          <X size={16} />
        </button>
      </div>

      <div className="drawer-list">
        <div className="skin-grid">
          {SKINS.map((skin) => {
            const active = skin.id === skinId;
            return (
              <button
                key={skin.id}
                className={`skin-card ${active ? 'active' : ''}`}
                onClick={() => onSelect(skin.id)}
                title={skin.desc}
              >
                <span
                  className="skin-preview"
                  style={{
                    background: `linear-gradient(135deg, ${skin.swatches[2]} 0%, ${skin.swatches[2]} 100%)`,
                  }}
                >
                  <i style={{ background: skin.swatches[0] }} />
                  <i style={{ background: skin.swatches[1] }} />
                  <i style={{ background: skin.swatches[2] }} />
                  {active && (
                    <span className="skin-check">
                      <Check size={13} strokeWidth={3} />
                    </span>
                  )}
                </span>
                <span className="skin-name">{skin.name}</span>
                <span className="skin-desc">{skin.desc}</span>
              </button>
            );
          })}
        </div>
      </div>
    </aside>
  );
}
