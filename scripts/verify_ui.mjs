import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PORT = 9229;
const OUT = path.resolve('D:/Project/Music');
// 每次使用独立临时配置，避免残留 Edge 进程锁定旧 profile 导致页面加载失败；
// 放在系统临时目录，避免被 Vite 监听触发整页刷新
const userData = path.join(os.tmpdir(), `aura-verify-profile-${Date.now()}`);

const child = spawn(EDGE, [
  '--headless=new',
  '--disable-gpu',
  '--no-first-run',
  '--no-default-browser-check',
  '--autoplay-policy=no-user-gesture-required',
  `--remote-debugging-port=${PORT}`,
  `--user-data-dir=${userData}`,
  '--window-size=1280,820',
  'http://127.0.0.1:1420/',
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws;

async function connect() {
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json`);
      const targets = await res.json();
      const page = targets.find((t) => t.type === 'page' && t.url.includes('1420'));
      if (page?.webSocketDebuggerUrl) return page.webSocketDebuggerUrl;
    } catch {}
    await sleep(250);
  }
  throw new Error('Edge CDP not ready');
}

let id = 0;
const pending = new Map();
async function send(method, params = {}) {
  const msgId = ++id;
  ws.send(JSON.stringify({ id: msgId, method, params }));
  return new Promise((resolve, reject) => {
    pending.set(msgId, { resolve, reject });
    setTimeout(() => reject(new Error(`timeout: ${method}`)), 10000);
  });
}
async function evalJs(expression) {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails));
  return r.result?.value;
}
async function shot(name) {
  const r = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(OUT, name), Buffer.from(r.data, 'base64'));
}

try {
  const url = await connect();
  ws = new WebSocket(url);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
    }
  };
  await send('Runtime.enable');
  await send('Page.enable');
  await sleep(1200);

  // 点击播放，验证唱臂落下、黑胶旋转、歌词高亮
  await evalJs(`document.querySelector('.play-main').click()`);
  await sleep(1500);
  await evalJs(`document.querySelectorAll('.lyric-line')[3]?.click()`);
  await sleep(900);
  const playing = await evalJs(`({
    spinning: !!document.querySelector('.vinyl.spinning'),
    engaged: !!document.querySelector('.tonearm.engaged'),
    activeLyric: document.querySelector('.lyric-line.active')?.textContent,
    time: document.querySelector('.time-label')?.textContent
  })`);
  await shot('shot-playing.png');

  // 切换到发现音乐
  await evalJs(`[...document.querySelectorAll('.nav-item')].find(el => el.textContent.includes('发现音乐')).click()`);
  await sleep(500);
  await shot('shot-discover.png');

  // 打开播放队列与均衡器
  await evalJs(`[...document.querySelectorAll('.player-tools .icon-btn')].find(el => el.title === '播放队列').click()`);
  await sleep(400);
  await shot('shot-queue.png');

  console.log('PLAYING_STATE:', JSON.stringify(playing));
} finally {
  ws?.close();
  child.kill('SIGKILL');
  // 清理本次临时 profile（Edge 刚退出时可能仍占用，失败忽略）
  setTimeout(() => {
    try { fs.rmSync(userData, { recursive: true, force: true }); } catch {}
  }, 800);
}
