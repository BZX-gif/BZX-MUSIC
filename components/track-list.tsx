"use client";

import { useState } from "react";
import { Heart, ListPlus, MoreHorizontal, Play, Plus, Trash2 } from "lucide-react";
import Artwork from "@/components/artwork";
import { formatDuration, getArtistLabel, getArtwork, type Playlist, type Song } from "@/lib/music";

interface TrackListProps {
  songs: Song[];
  currentSongId?: string;
  favoriteIds: Set<string>;
  playlists: Playlist[];
  activePlaylistId?: string;
  offset?: number;
  onPlay: (song: Song, songs: Song[], index: number) => void;
  onToggleFavorite: (song: Song) => void;
  onAddToQueue: (song: Song) => void;
  onAddToPlaylist: (song: Song, playlistId: string) => void;
  onRemoveFromPlaylist?: (song: Song, playlistId: string) => void;
  onCreatePlaylist: (song?: Song) => void;
  onSearchArtist: (artist: string) => void;
  onSearchAlbum: (album: string) => void;
}

export default function TrackList({
  songs,
  currentSongId,
  favoriteIds,
  playlists,
  activePlaylistId,
  offset = 0,
  onPlay,
  onToggleFavorite,
  onAddToQueue,
  onAddToPlaylist,
  onRemoveFromPlaylist,
  onCreatePlaylist,
  onSearchArtist,
  onSearchAlbum,
}: TrackListProps) {
  const [openMenu, setOpenMenu] = useState<string | null>(null);

  if (songs.length === 0) return null;

  return (
    <div className="track-list" role="table" aria-label="Songs">
      <div className="track-table-head" role="row">
        <span className="track-number-head" role="columnheader">#</span>
        <span role="columnheader">Track</span>
        <span className="track-album-head" role="columnheader">Album</span>
        <span className="track-time-head" role="columnheader">Time</span>
        <span aria-hidden="true" />
      </div>
      <div className="track-table-body">
        {songs.map((song, index) => {
          const isCurrent = song.id === currentSongId;
          const isFavorite = favoriteIds.has(song.id);
          const artist = getArtistLabel(song);
          const rowKey = `${song.id}-${offset + index}`;
          return (
            <div className={`track-row${isCurrent ? " is-current" : ""}`} role="row" key={rowKey}>
              <div className="track-row-number" role="cell">
                <span className="track-index-label">{String(offset + index + 1).padStart(2, "0")}</span>
                <button
                  type="button"
                  className="track-row-play"
                  aria-label={`Play ${song.name}`}
                  onClick={() => onPlay(song, songs, index)}
                >
                  <Play size={15} fill="currentColor" aria-hidden="true" />
                </button>
              </div>
              <div className="track-row-main" role="cell">
                <button
                  type="button"
                  className="track-art-button"
                  aria-label={`Play ${song.name}`}
                  onClick={() => onPlay(song, songs, index)}
                >
                  <Artwork src={getArtwork(song, "150x150")} alt={`${song.name} artwork`} className="track-art" iconOnly />
                  <span className="track-art-overlay"><Play size={16} fill="currentColor" aria-hidden="true" /></span>
                </button>
                <div className="track-copy">
                  <button type="button" className="track-title-button" title={song.name} onClick={() => onPlay(song, songs, index)}>
                    {song.name}
                  </button>
                  <div className="track-subtitle">
                    <button type="button" className="text-link" title={`Search ${artist}`} onClick={() => onSearchArtist(artist)}>
                      {artist}
                    </button>
                    {song.year ? <span className="track-year">· {song.year}</span> : null}
                    {song.language ? <span className="track-language">· {song.language}</span> : null}
                  </div>
                </div>
              </div>
              <div className="track-album-cell" role="cell">
                {song.album?.name ? (
                  <button type="button" className="text-link album-link" title={`Search album ${song.album.name}`} onClick={() => onSearchAlbum(song.album!.name)}>
                    {song.album.name}
                  </button>
                ) : <span className="muted-dash">—</span>}
              </div>
              <div className="track-duration-cell" role="cell">{formatDuration(song.duration)}</div>
              <div className="track-row-actions" role="cell">
                <button
                  type="button"
                  className={`icon-button track-favorite${isFavorite ? " is-favorite" : ""}`}
                  aria-label={isFavorite ? `Remove ${song.name} from favourites` : `Add ${song.name} to favourites`}
                  aria-pressed={isFavorite}
                  onClick={() => onToggleFavorite(song)}
                >
                  <Heart size={17} fill={isFavorite ? "currentColor" : "none"} aria-hidden="true" />
                </button>
                <div className="track-menu-wrap">
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={`More actions for ${song.name}`}
                    aria-expanded={openMenu === rowKey}
                    onClick={() => setOpenMenu((current) => current === rowKey ? null : rowKey)}
                  >
                    <MoreHorizontal size={19} aria-hidden="true" />
                  </button>
                  {openMenu === rowKey ? (
                    <>
                      <button type="button" className="menu-dismiss" aria-label="Close song actions" onClick={() => setOpenMenu(null)} />
                      <div className="track-actions-menu" role="menu">
                        <button type="button" role="menuitem" onClick={() => { onAddToQueue(song); setOpenMenu(null); }}>
                          <ListPlus size={16} /> Add to queue
                        </button>
                        {activePlaylistId && onRemoveFromPlaylist ? (
                          <button type="button" role="menuitem" onClick={() => { onRemoveFromPlaylist(song, activePlaylistId); setOpenMenu(null); }}>
                            <Trash2 size={15} /> Remove from playlist
                          </button>
                        ) : null}
                        <div className="menu-divider" />
                        <p className="menu-label">Add to playlist</p>
                        {playlists.length > 0 ? playlists.map((playlist) => (
                          <button type="button" role="menuitem" key={playlist.id} onClick={() => { onAddToPlaylist(song, playlist.id); setOpenMenu(null); }}>
                            <Plus size={15} /> <span className="menu-playlist-name">{playlist.name}</span>
                          </button>
                        )) : <p className="menu-empty">No playlists yet</p>}
                        <button type="button" role="menuitem" onClick={() => { onCreatePlaylist(song); setOpenMenu(null); }}>
                          <Plus size={15} /> Create playlist
                        </button>
                      </div>
                    </>
                  ) : null}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
