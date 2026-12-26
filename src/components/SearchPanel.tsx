import { useMemo } from 'react';
import { Clock, Disc3, ListMusic, Mic2, Play, Search, Trash2, X } from 'lucide-react';
import type { PlayerApi } from '../hooks/usePlayer';
import type { Track } from '../types/music';

interface Props {
  player: PlayerApi;
  query: string;
  history: string[];
  /** 点击任意列表项：把关键词交给内容区域展示搜索结果 */
  onSelect: (keyword: string) => void;
  /** 悬浮框内直接播放某首歌（不改变内容区域） */
  onPlayTrack: (track: Track) => void;
  onRemoveHistory: (keyword: string) => void;
  onClearHistory: () => void;
  onClose: () => void;
}

/** 把命中的关键词高亮出来 */
function Highlight({ text, keyword }: { text: string; keyword: string }) {
  if (!keyword) return <>{text}</>;
  const lower = text.toLowerCase();
  const idx = lower.indexOf(keyword.toLowerCase());
  if (idx < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="search-hit">{text.slice(idx, idx + keyword.length)}</mark>
      {text.slice(idx + keyword.length)}
    </>
  );
}

function unique(values: string[]): string[] {
  return [...new Set(values.filter(Boolean))];
}

export default function SearchPanel({
  player,
  query,
  history,
  onSelect,
  onPlayTrack,
  onRemoveHistory,
  onClearHistory,
  onClose,
}: Props) {
  const q = query.trim().toLowerCase();

  const suggestions = useMemo(() => {
    if (!q) return { tracks: [], artists: [], albums: [], playlists: [] };
    const match = (value: string) => value.toLowerCase().includes(q);
    return {
      tracks: player.tracks
        .filter((t) => [t.title, t.artist, t.album].some(match))
        .slice(0, 6),
      artists: unique(player.tracks.map((t) => t.artist)).filter(match).slice(0, 4),
      albums: unique(player.tracks.map((t) => t.album)).filter(match).slice(0, 4),
      playlists: player.playlists
        .filter((p) => match(p.name) || match(p.description ?? ''))
        .slice(0, 4),
    };
  }, [player.tracks, player.playlists, q]);

  /** 空输入时的热门搜索：从曲库里取歌手 / 专辑 / 歌名，避免写死数据 */
  const hotKeywords = useMemo(() => {
    const artists = unique(player.tracks.map((t) => t.artist)).slice(0, 4);
    const albums = unique(player.tracks.map((t) => t.album)).slice(0, 3);
    const titles = player.tracks.slice(0, 3).map((t) => t.title);
    return unique([...artists, ...albums, ...titles]).slice(0, 10);
  }, [player.tracks]);

  const total =
    suggestions.tracks.length +
    suggestions.artists.length +
    suggestions.albums.length +
    suggestions.playlists.length;

  return (
    <div className="search-panel" role="dialog" aria-label="搜索">
      <div className="search-panel-head">
        <Search size={15} color="var(--text-muted)" />
        <span className="search-panel-title">
          {q ? `「${query.trim()}」的搜索建议` : '搜索歌曲、歌手、专辑或歌单'}
        </span>
        <button className="icon-btn sm" onClick={onClose} title="关闭（Esc）">
          <X size={15} />
        </button>
      </div>

      <div className="search-panel-body">
        {!q && (
          <>
            {history.length > 0 && (
              <section className="search-group">
                <div className="search-group-title">
                  <span>搜索历史</span>
                  <button className="search-link" onClick={onClearHistory}>
                    <Trash2 size={12} /> 清空
                  </button>
                </div>
                <div className="search-list">
                  {history.map((item) => (
                    <div
                      key={item}
                      className="search-item"
                      onClick={() => onSelect(item)}
                      title={`搜索「${item}」`}
                    >
                      <Clock size={15} className="search-item-icon" />
                      <span className="search-item-text">{item}</span>
                      <button
                        className="search-item-remove"
                        title="删除这条记录"
                        onClick={(e) => {
                          e.stopPropagation();
                          onRemoveHistory(item);
                        }}
                      >
                        <X size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {hotKeywords.length > 0 && (
              <section className="search-group">
                <div className="search-group-title">
                  <span>热门搜索</span>
                </div>
                <div className="search-chips">
                  {hotKeywords.map((word) => (
                    <button key={word} className="search-chip" onClick={() => onSelect(word)}>
                      {word}
                    </button>
                  ))}
                </div>
              </section>
            )}

            {history.length === 0 && hotKeywords.length === 0 && (
              <div className="search-empty">曲库还是空的，先导入一些音乐吧</div>
            )}
          </>
        )}

        {q && total === 0 && (
          <div className="search-empty">
            没有找到与「{query.trim()}」相关的内容
            <button className="search-link" onClick={() => onSelect(query.trim())}>
              仍然查看全部结果
            </button>
          </div>
        )}

        {q && suggestions.tracks.length > 0 && (
          <section className="search-group">
            <div className="search-group-title">
              <span>歌曲</span>
            </div>
            <div className="search-list">
              {suggestions.tracks.map((track) => (
                <div
                  key={track.id}
                  className="search-item"
                  onClick={() => onSelect(track.title)}
                  title={`在内容区查看「${track.title}」的搜索结果`}
                >
                  {track.cover ? (
                    <img className="search-item-cover" src={track.cover} alt="" />
                  ) : (
                    <Disc3 size={16} className="search-item-icon" />
                  )}
                  <span className="search-item-text">
                    <Highlight text={track.title} keyword={query.trim()} />
                  </span>
                  <span className="search-item-sub">
                    <Highlight text={`${track.artist} · ${track.album}`} keyword={query.trim()} />
                  </span>
                  <button
                    className="search-item-play"
                    title="直接播放"
                    onClick={(e) => {
                      e.stopPropagation();
                      onPlayTrack(track);
                    }}
                  >
                    <Play size={13} fill="currentColor" />
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {q && suggestions.artists.length > 0 && (
          <section className="search-group">
            <div className="search-group-title">
              <span>歌手</span>
            </div>
            <div className="search-list">
              {suggestions.artists.map((artist) => (
                <div key={artist} className="search-item" onClick={() => onSelect(artist)}>
                  <Mic2 size={15} className="search-item-icon" />
                  <span className="search-item-text">
                    <Highlight text={artist} keyword={query.trim()} />
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}

        {q && suggestions.albums.length > 0 && (
          <section className="search-group">
            <div className="search-group-title">
              <span>专辑</span>
            </div>
            <div className="search-list">
              {suggestions.albums.map((album) => (
                <div key={album} className="search-item" onClick={() => onSelect(album)}>
                  <Disc3 size={15} className="search-item-icon" />
                  <span className="search-item-text">
                    <Highlight text={album} keyword={query.trim()} />
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}

        {q && suggestions.playlists.length > 0 && (
          <section className="search-group">
            <div className="search-group-title">
              <span>歌单</span>
            </div>
            <div className="search-list">
              {suggestions.playlists.map((pl) => (
                <div key={pl.id} className="search-item" onClick={() => onSelect(pl.name)}>
                  <ListMusic size={15} className="search-item-icon" />
                  <span className="search-item-text">
                    <Highlight text={pl.name} keyword={query.trim()} />
                  </span>
                  <span className="search-item-sub">{pl.trackIds.length} 首</span>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      {q && (
        <button className="search-panel-foot" onClick={() => onSelect(query.trim())}>
          <Search size={14} />
          查看「{query.trim()}」的全部搜索结果
        </button>
      )}
    </div>
  );
}
