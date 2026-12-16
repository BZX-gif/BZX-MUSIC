"use client";

import { ListMusic, Play, Trash2, X } from "lucide-react";
import Artwork from "@/components/artwork";
import { getArtwork, getArtistLabel, type Song } from "@/lib/music";

interface QueueDrawerProps {
  songs: Song[];
  activeIndex: number;
  currentSong: Song | null;
  onClose: () => void;
  onPlay: (song: Song, index: number) => void;
  onRemove: (index: number) => void;
  onClear: () => void;
}

export default function QueueDrawer({ songs, activeIndex, currentSong, onClose, onPlay, onRemove, onClear }: QueueDrawerProps) {
  return (
    <div className="queue-backdrop" onClick={onClose}>
      <aside className="queue-drawer" aria-label="Play queue" onClick={(event) => event.stopPropagation()}>
        <div className="queue-drawer-head">
          <div>
            <div className="eyebrow">UP NEXT</div>
            <h2>Your queue <span>{songs.length}</span></h2>
          </div>
          <button type="button" className="icon-button queue-close" aria-label="Close queue" onClick={onClose}><X size={20} /></button>
        </div>

        <div className="queue-now-playing">
          <div className="queue-now-icon"><ListMusic size={18} /></div>
          <div className="queue-now-copy">
            <span>NOW PLAYING</span>
            <strong>{currentSong?.name ?? "Nothing playing"}</strong>
            <small>{currentSong ? getArtistLabel(currentSong) : "Choose a track to begin"}</small>
          </div>
        </div>

        <div className="queue-list-heading">
          <span>In this queue</span>
          <button type="button" className="text-button" onClick={onClear} disabled={songs.length === 0}>Clear all</button>
        </div>

        {songs.length > 0 ? (
          <div className="queue-list">
            {songs.map((song, index) => {
              const isActive = index === activeIndex;
              return (
                <div className={`queue-row${isActive ? " queue-row-active" : ""}`} key={`${song.id}-${index}`}>
                  <button type="button" className="queue-row-play" aria-label={`Play ${song.name}`} onClick={() => onPlay(song, index)}>
                    {isActive ? <span className="queue-playing-mark"><i /><i /><i /></span> : <Play size={14} fill="currentColor" />}
                  </button>
                  <Artwork src={getArtwork(song, "150x150")} alt={`${song.name} artwork`} className="queue-row-art" iconOnly />
                  <button type="button" className="queue-row-copy" onClick={() => onPlay(song, index)}>
                    <strong>{song.name}</strong>
                    <small>{getArtistLabel(song)}</small>
                  </button>
                  <button type="button" className="icon-button queue-remove" aria-label={`Remove ${song.name} from queue`} disabled={isActive} title={isActive ? "The playing track stays in the queue" : "Remove from queue"} onClick={() => onRemove(index)}>
                    <Trash2 size={15} />
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="queue-empty">
            <div className="empty-icon"><ListMusic size={22} /></div>
            <strong>Nothing queued yet</strong>
            <p>Use the song menu to add tracks here, or start playback from a search.</p>
          </div>
        )}
      </aside>
    </div>
  );
}
