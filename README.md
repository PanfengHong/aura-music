# Aura Music

Aura Music 是一款「轻玻璃拟态」风格的桌面音乐播放器，采用 **React + TypeScript + Vite + Tauri v2** 构建。界面以柔和的磨砂玻璃、渐变环境光球与黑胶唱机为核心视觉元素，内置演示曲库与本地音乐导入能力，既可作为原生桌面应用运行，也可直接在浏览器中预览。

## 功能特性

- **音乐播放**：播放 / 暂停、上一首 / 下一首、进度拖动、音量与静音、4 种循环模式（列表循环、单曲循环、随机播放、顺序播放）、播放队列管理（增删、拖拽排序、清空）、最近播放记录。
- **本地音乐**：通过原生文件对话框导入单个或多个音频文件，或扫描整个音乐文件夹（递归深度 ≤ 4 层、最多 500 首）；支持 `mp3 / wav / flac / ogg / m4a / aac / opus / webm / aiff`。浏览器预览模式下自动回退为 `<input type="file">`，并支持同名 `.lrc` 歌词文件一起导入。
- **歌单与收藏**：内置 3 个演示歌单，支持新建 / 重命名 / 删除自定义歌单、向歌单添加或移除歌曲、喜欢 / 取消喜欢。
- **歌词与频谱**：解析标准 LRC 同步歌词，逐行高亮并自动滚动，点击歌词可跳转到对应时间；播放页可切换「律动频谱」视图；支持独立的桌面歌词窗口（`/?window=lyrics`），通过 `BroadcastChannel` 与主窗口实时同步播放状态。
- **音效均衡器**：基于 Web Audio API 的 5 段 `BiquadFilterNode`（60 / 230 / 910 / 3600 / 14000 Hz），提供 7 种预设（默认、流行、人声、爵士、古典、低音增强、轻柔）及自定义调节。
- **外观主题**：6 款可切换皮肤（樱花、晴空、薄荷、暮紫、琥珀、石墨），通过覆盖 CSS 主题变量即时生效并持久化；设置页可集中调整外观、播放与音效。
- **搜索**：支持按歌曲、歌手、专辑、歌单实时联想搜索，带搜索历史（最多 10 条，可单条删除或清空）。
- **桌面端细节**：Windows 下自定义无边框窗口、原生圆角（Win11 使用 DWM，Win10 使用 `SetWindowRgn` 裁剪）、最大化对齐工作区避免遮挡任务栏、窗口拖拽与边缘缩放；浏览器预览模式下窗口按钮回退为失焦、全屏与提示不支持关闭。
- **状态持久化**：曲库、歌单、收藏、当前歌曲、音量、循环模式、均衡器与播放历史自动保存（节流 500 ms）。

## 技术栈

| 层次 | 技术 |
| --- | --- |
| 前端框架 | React 18、TypeScript 5.9（strict 模式） |
| 构建工具 | Vite 6、`@vitejs/plugin-react` |
| 图标 | `lucide-react` |
| 样式 | 原生 CSS + CSS 自定义属性主题变量（`src/styles/global.css`） |
| 音频与音效 | HTML5 `Audio`、Web Audio API（`AudioContext` / `BiquadFilterNode`） |
| 桌面壳 | Tauri v2（Rust、`tauri-plugin-dialog`、`tauri-plugin-fs`、`protocol-asset`） |
| 窗口通信 | `BroadcastChannel`（主窗口 ↔ 桌面歌词窗口） |
| 资源生成 | Python 3 标准库脚本（`scripts/generate_assets.py`，生成图标、演示音频、封面与 LRC 歌词，无第三方依赖） |

## 环境要求

- **浏览器预览**：Node.js 18+ 与 npm。
- **桌面开发 / 打包**：除 Node.js 与 npm 外，还需 Tauri v2 的 Rust 环境：
  - Rust 稳定版（通过 [rustup](https://rustup.rs/) 安装）；
  - Windows 上需 Microsoft C++ Build Tools（MSVC）与 WebView2 运行时（缺失时安装程序会通过 `downloadBootstrapper` 自动下载）。
- **重新生成演示资源**（可选）：Python 3。仓库已包含生成的资源，通常无需执行。

## 安装与运行

```bash
# 1. 安装前端依赖
npm install
```

### 浏览器开发预览

```bash
npm run dev
```

打开 `http://127.0.0.1:1420`（Vite 配置固定端口 1420，`strictPort: true`）。此模式使用 `localStorage` 保存状态，本地文件导入走浏览器文件选择器。

### 桌面端开发（Tauri）

```bash
npm run tauri:dev
```

该命令会先启动 Vite（`beforeDevCommand: npm run dev`），再编译并启动 Rust 桌面窗口，支持前端热更新。

### 生产构建

```bash
# 仅构建前端静态资源到 dist/
npm run build

# 本地预览构建产物
npm run preview

# 构建桌面安装包（输出到 src-tauri/target/release/bundle/）
npm run tauri:build
```

`npm run build` 会先执行 `tsc --noEmit` 做类型检查，再进行 Vite 打包。桌面打包的 `beforeBuildCommand` 同样为 `npm run build`，前端产物目录为 `dist`。

### 重新生成演示资源

```bash
npm run gen:assets
```

调用 `scripts/generate_assets.py`，重新生成 `src-tauri/icons/` 下的应用图标，以及 `public/audio/`、`public/covers/`、`public/lyrics/` 下的 6 首演示曲目配套资源（音频、SVG 封面、LRC 歌词）。

## 目录结构

```text
.
├── index.html                     # HTML 入口
├── package.json / vite.config.ts / tsconfig.json
├── public/                        # 演示资源：audio / covers / lyrics
├── scripts/
│   ├── generate_assets.py         # 图标与演示音乐资源生成脚本
│   └── verify_ui.mjs              # 基于 Edge CDP 的 UI 自检脚本
├── src/
│   ├── main.tsx                   # 应用入口，首帧前应用已保存皮肤
│   ├── App.tsx                    # 主应用：导航历史、快捷键、浮层与窗口分派
│   ├── DesktopLyricsApp.tsx       # 独立桌面歌词窗口
│   ├── components/                # PlayerBar / Sidebar / TopBar / LyricsPanel / Turntable 等
│   ├── views/                     # Discover / NowPlaying / Playlist / Collection / Settings 页面
│   ├── hooks/
│   │   ├── usePlayer.ts           # 播放核心：状态、持久化、均衡器、歌词广播
│   │   └── useSkin.ts             # 皮肤读取、应用与持久化
│   ├── data/
│   │   ├── library.ts             # 演示曲目、演示歌单、均衡器预设
│   │   └── skins.ts               # 6 款皮肤定义
│   ├── utils/
│   │   ├── bridge.ts              # Tauri 命令与浏览器回退的统一桥接层
│   │   ├── lrc.ts                 # LRC 解析与当前行定位
│   │   └── format.ts              # 时间格式化
│   ├── types/music.ts             # Track / Playlist / PersistedState 等类型
│   └── styles/global.css          # 全局样式与皮肤主题变量
└── src-tauri/                     # Rust 后端
    ├── Cargo.toml / build.rs / tauri.conf.json
    ├── capabilities/default.json  # 窗口与权限声明
    ├── icons/                     # 应用图标
    └── src/
        ├── main.rs                # 入口
        └── lib.rs                 # Tauri 命令、本地文件扫描、持久化、Windows 圆角处理
```

## 主要 Tauri 命令

前端通过 `src/utils/bridge.ts` 统一调用，并在浏览器预览时自动降级：

| 命令 | 作用 |
| --- | --- |
| `select_audio_files` | 打开原生对话框选择音频文件 |
| `select_music_folder` | 选择文件夹并递归扫描音频文件 |
| `load_library_state` / `save_library_state` | 读写应用数据目录下的 `aura-music/library.json` |
| `apply_window_round_corners` | 刷新 Windows 窗口的无边框与圆角样式 |

## 数据存储

- **桌面版**：曲库状态保存在系统应用数据目录的 `aura-music/library.json`（由 `tauri-plugin-fs` 读写）；皮肤保存在 `localStorage`（键 `aura-music-skin`）；搜索历史保存在 `localStorage`（键 `aura-music-search-history`）。
- **浏览器预览**：曲库状态保存在 `localStorage`（键 `aura-music-state`）。
- 持久化的是曲库元数据与本地文件**路径**，再次启动时按路径重新加载音频；浏览器 `blob:` 临时链接不会跨会话保留，需重新导入对应本地文件。

## 快捷键

| 按键 | 功能 |
| --- | --- |
| `Space` | 播放 / 暂停 |
| `←` / `→` | 快退 / 快进 5 秒 |
| `↑` / `↓` | 音量 ±5% |
| `M` | 静音 / 取消静音 |
| `Q` | 打开 / 关闭播放队列 |
| `L` | 喜欢 / 取消喜欢当前歌曲 |
| `Esc` | 收起搜索悬浮框 / 换肤侧滑框 |

输入框聚焦时全局快捷键自动禁用，避免影响文字输入。

## 说明

- 演示曲目由 `scripts/generate_assets.py` 合成，无需额外版权音频即可体验完整播放、歌词与频谱效果；导入自己的音频后可获得相同的播放体验。
- `scripts/verify_ui.mjs` 是开发期使用的 UI 自检脚本，通过本地 Edge 的 CDP 截图验证播放态、唱臂与歌词高亮等，包含本机绝对路径，仅作参考，不作为常规启动入口。
