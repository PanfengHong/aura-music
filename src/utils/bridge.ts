import { convertFileSrc, invoke } from '@tauri-apps/api/core';

interface LocalTrackInfo {
  path: string;
  title: string;
  fileName: string;
  size: number;
  extension: string;
}

export function isTauri(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export function resolveSrc(path: string): string {
  return isTauri() ? convertFileSrc(path) : path;
}

export function probeDuration(src: string): Promise<number> {
  return new Promise((resolve) => {
    const audio = new Audio();
    let done = false;
    const finish = (value: number) => {
      if (done) return;
      done = true;
      audio.src = '';
      resolve(value);
    };
    audio.preload = 'metadata';
    audio.onloadedmetadata = () =>
      finish(Number.isFinite(audio.duration) ? audio.duration : 0);
    audio.onerror = () => finish(0);
    setTimeout(() => finish(0), 8000);
    audio.src = src;
  });
}

export interface ImportedTrack {
  id: string;
  title: string;
  artist: string;
  album: string;
  src: string;
  path?: string;
  size: number;
  duration: number;
  cover?: string;
  lrcText?: string;
}

/** 在 Tauri 桌面端通过原生对话框选择音频文件；浏览器端回退到 input[type=file]。 */
export async function pickLocalAudioFiles(): Promise<ImportedTrack[]> {
  if (isTauri()) {
    const files = await invoke<LocalTrackInfo[]>('select_audio_files');
    const tracks = await Promise.all(
      files.map(async (f) => {
        const src = convertFileSrc(f.path);
        const duration = await probeDuration(src);
        return {
          id: `local-${f.path}`,
          title: f.title,
          artist: '本地音乐',
          album: '导入的音频',
          src,
          path: f.path,
          size: f.size,
          duration,
        } satisfies ImportedTrack;
      }),
    );
    return tracks;
  }

  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.multiple = true;
    input.accept = 'audio/*,.lrc';
    input.onchange = async () => {
      const files = Array.from(input.files ?? []);
      const lrcFiles = files.filter((f) => f.name.toLowerCase().endsWith('.lrc'));
      const lrcMap = new Map<string, string>();
      for (const lrc of lrcFiles) {
        lrcMap.set(lrc.name.replace(/\.lrc$/i, '').toLowerCase(), await lrc.text());
      }
      const audioFiles = files.filter((f) => f.type.startsWith('audio/') || /\.(mp3|wav|flac|ogg|m4a|aac|opus|webm)$/i.test(f.name));
      const tracks = await Promise.all(
        audioFiles.map(async (f): Promise<ImportedTrack> => {
          const src = URL.createObjectURL(f);
          const stem = f.name.replace(/\.[^.]+$/, '');
          return {
            id: `local-browser-${stem}-${f.size}-${f.lastModified}`,
            title: stem,
            artist: '本地音乐',
            album: '导入的音频',
            src,
            size: f.size,
            duration: await probeDuration(src),
            lrcText: lrcMap.get(stem.toLowerCase()),
          };
        }),
      );
      resolve(tracks);
    };
    input.click();
  });
}

export async function pickLocalMusicFolder(): Promise<ImportedTrack[]> {
  if (!isTauri()) {
    return pickLocalAudioFiles();
  }
  const files = await invoke<LocalTrackInfo[]>('select_music_folder');
  return Promise.all(
    files.map(async (f) => {
      const src = convertFileSrc(f.path);
      return {
        id: `local-${f.path}`,
        title: f.title,
        artist: '本地音乐',
        album: '导入的音频',
        src,
        path: f.path,
        size: f.size,
        duration: await probeDuration(src),
      } satisfies ImportedTrack;
    }),
  );
}

export async function loadPersistedState(): Promise<string | null> {
  if (isTauri()) {
    return invoke<string | null>('load_library_state');
  }
  return localStorage.getItem('aura-music-state');
}

export async function savePersistedState(json: string): Promise<void> {
  if (isTauri()) {
    await invoke('save_library_state', { json });
    return;
  }
  localStorage.setItem('aura-music-state', json);
}
