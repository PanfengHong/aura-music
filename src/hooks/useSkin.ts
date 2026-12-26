import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_SKIN_ID, isSkinId } from '../data/skins';

const SKIN_STORAGE_KEY = 'aura-music-skin';

/** 读取本地保存的皮肤 id；无效或未保存时回落到默认皮肤。 */
export function readSkinId(): string {
  try {
    const saved = window.localStorage.getItem(SKIN_STORAGE_KEY);
    if (saved && isSkinId(saved)) return saved;
  } catch {
    // 隐私模式等场景下读取失败，使用默认皮肤
  }
  return DEFAULT_SKIN_ID;
}

/** 把皮肤写到 html[data-skin]，由 global.css 里的变量覆盖生效。 */
export function applySkinId(id: string) {
  document.documentElement.dataset.skin = id;
}

/** 皮肤状态：切换时立即应用到页面并持久化到 localStorage。 */
export function useSkin() {
  const [skinId, setSkinIdState] = useState<string>(() => readSkinId());

  useEffect(() => {
    applySkinId(skinId);
    try {
      window.localStorage.setItem(SKIN_STORAGE_KEY, skinId);
    } catch {
      // 写入失败不影响本次会话内的换肤
    }
  }, [skinId]);

  const setSkinId = useCallback((id: string) => {
    if (!isSkinId(id)) return;
    setSkinIdState(id);
  }, []);

  return { skinId, setSkinId };
}
