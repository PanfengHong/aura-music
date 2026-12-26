export interface Track {
  id: string;
  title: string;
  artist: string;
  album: string;
  duration: number;
  cover: string;
  src: string;
  lyricsUrl?: string;
  lrcText?: string;
  source: 'demo' | 'local';
  path?: string;
  addedAt?: number;
  playCount?: number;
  quality?: string;
}

export interface Playlist {
  id: string;
  name: string;
  description?: string;
  cover?: string;
  trackIds: string[];
  createdAt: number;
  builtin?: boolean;
}

export type RepeatMode = 'loop' | 'single' | 'shuffle' | 'order';

export type ViewType =
  | 'discover'
  | 'now-playing'
  | 'playlist'
  | 'liked'
  | 'local'
  | 'search'
  | 'settings';

export interface LyricLine {
  time: number;
  text: string;
}

export interface PersistedState {
  trackIds: string[];
  playlists: Playlist[];
  likedIds: string[];
  currentTrackId: string | null;
  volume: number;
  repeatMode: RepeatMode;
  eqEnabled: boolean;
  eqPreset: string;
  eqBands: number[];
  historyIds: string[];
}
