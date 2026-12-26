import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { applySkinId, readSkinId } from './hooks/useSkin';
import './styles/global.css';

// 首帧前先应用已保存的皮肤，避免启动时闪一下默认配色
applySkinId(readSkinId());

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
