import type { PlayerApi } from '../hooks/usePlayer';
import LyricsPanel from '../components/LyricsPanel';
import Turntable from '../components/Turntable';

interface Props {
  player: PlayerApi;
  onAddToPlaylist: (trackIds: string[]) => void;
}

export default function NowPlayingView({ player, onAddToPlaylist }: Props) {
  const track = player.currentTrack;
  return (
    <div className="now-playing-view">
      <Turntable
        track={track}
        isPlaying={player.isPlaying}
        liked={track ? player.likedIds.includes(track.id) : false}
        onTogglePlay={player.togglePlay}
        onToggleLike={() => track && player.toggleLike(track.id)}
        onAddToPlaylist={() => track && onAddToPlaylist([track.id])}
      />
      <LyricsPanel
        lyrics={player.lyrics}
        activeIndex={player.activeLyricIndex}
        isPlaying={player.isPlaying}
        currentTime={player.currentTime}
        onSeek={player.seek}
      />
    </div>
  );
}
