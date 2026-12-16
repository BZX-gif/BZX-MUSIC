"use client";

import {
  Heart,
  ListMusic,
  LoaderCircle,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume1,
  Volume2,
  VolumeX,
} from "lucide-react";
import Artwork from "@/components/artwork";
import { formatDuration, getArtwork, getArtistLabel, type Song } from "@/lib/music";

export type RepeatMode = "off" | "all" | "one";

interface PlayerBarProps {
  song: Song | null;
  isPlaying: boolean;
  isBuffering: boolean;
  playbackError: string | null;
  currentTime: number;
  duration: number;
  volume: number;
  qualityPreference: string;
  activeQuality?: string;
  isExactQuality: boolean;
  isFavorite: boolean;
  queueCount: number;
  shuffle: boolean;
  repeat: RepeatMode;
  canPlay: boolean;
  onTogglePlay: () => void;
  onPrevious: () => void;
  onNext: () => void;
  onSeek: (time: number) => void;
  onVolume: (volume: number) => void;
  onQuality: (quality: string) => void;
  onToggleFavorite: () => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onOpenQueue: () => void;
  onRetry: () => void;
}

const qualities = ["12kbps", "48kbps", "96kbps", "160kbps", "320kbps"];

export default function PlayerBar({
  song,
  isPlaying,
  isBuffering,
  playbackError,
  currentTime,
  duration,
  volume,
  qualityPreference,
  activeQuality,
  isExactQuality,
  isFavorite,
  queueCount,
  shuffle,
  repeat,
  canPlay,
  onTogglePlay,
  onPrevious,
  onNext,
  onSeek,
  onVolume,
  onQuality,
  onToggleFavorite,
  onToggleShuffle,
  onCycleRepeat,
  onOpenQueue,
  onRetry,
}: PlayerBarProps) {
  const elapsed = duration > 0 ? Math.min(currentTime, duration) : 0;
  const VolumeIcon = volume === 0 ? VolumeX : volume < 0.45 ? Volume1 : Volume2;

  return (
    <footer className="player-bar" aria-label="Audio player">
      <div className="player-track">
        {song ? <Artwork src={getArtwork(song, "150x150")} alt={`${song.name} artwork`} className="player-art" iconOnly /> : (
          <div className="player-art player-art-empty"><ListMusic size={20} aria-hidden="true" /></div>
        )}
        <div className="player-track-copy">
          <div className="player-track-title" title={song?.name ?? "Choose a track"}>{song?.name ?? "Choose a track"}</div>
          <div className="player-track-artist" title={song ? getArtistLabel(song) : "Search to start listening"}>
            {song ? getArtistLabel(song) : "Your listening room is ready"}
          </div>
          {playbackError ? (
            <button type="button" className="player-error-link" onClick={onRetry} title="Retry playback">
              {playbackError} <span>Retry</span>
            </button>
          ) : null}
        </div>
        {song ? (
          <button
            type="button"
            className={`icon-button player-like${isFavorite ? " is-favorite" : ""}`}
            aria-label={isFavorite ? "Remove from favourites" : "Add to favourites"}
            aria-pressed={isFavorite}
            onClick={onToggleFavorite}
          >
            <Heart size={17} fill={isFavorite ? "currentColor" : "none"} aria-hidden="true" />
          </button>
        ) : null}
      </div>

      <div className="player-center">
        <div className="player-controls">
          <button type="button" className={`player-control secondary-control${shuffle ? " control-active" : ""}`} aria-label={shuffle ? "Turn shuffle off" : "Turn shuffle on"} aria-pressed={shuffle} onClick={onToggleShuffle}>
            <Shuffle size={16} aria-hidden="true" />
          </button>
          <button type="button" className="player-control" aria-label="Previous track" onClick={onPrevious} disabled={!canPlay}>
            <SkipBack size={19} fill="currentColor" aria-hidden="true" />
          </button>
          <button type="button" className="play-toggle" aria-label={isPlaying ? "Pause" : "Play"} onClick={onTogglePlay} disabled={!canPlay}>
            {isBuffering ? <LoaderCircle size={20} className="spin" aria-hidden="true" /> : isPlaying ? <Pause size={19} fill="currentColor" aria-hidden="true" /> : <Play size={19} fill="currentColor" aria-hidden="true" />}
          </button>
          <button type="button" className="player-control" aria-label="Next track" onClick={onNext} disabled={!canPlay}>
            <SkipForward size={19} fill="currentColor" aria-hidden="true" />
          </button>
          <button type="button" className={`player-control secondary-control${repeat !== "off" ? " control-active" : ""}`} aria-label={`Repeat ${repeat}`} aria-pressed={repeat !== "off"} onClick={onCycleRepeat}>
            {repeat === "one" ? <Repeat1 size={17} aria-hidden="true" /> : <Repeat size={17} aria-hidden="true" />}
          </button>
        </div>
        <div className="player-progress">
          <span className="player-time">{formatDuration(elapsed)}</span>
          <input
            className="range-input progress-range"
            type="range"
            min="0"
            max={Math.max(duration, 1)}
            step="0.1"
            value={elapsed}
            aria-label="Playback position"
            disabled={!song || duration <= 0}
            onChange={(event) => onSeek(Number(event.target.value))}
            style={{ "--range-progress": `${duration > 0 ? (elapsed / duration) * 100 : 0}%` } as React.CSSProperties}
          />
          <span className="player-time">{formatDuration(duration || song?.duration)}</span>
        </div>
      </div>

      <div className="player-extras">
        <div className="quality-wrap">
          <label className="visually-hidden" htmlFor="stream-quality">Audio quality</label>
          <select id="stream-quality" className="quality-select" value={qualityPreference} disabled={!song} onChange={(event) => onQuality(event.target.value)}>
            {qualities.map((quality) => <option key={quality} value={quality}>{quality.replace("kbps", " kbps")}</option>)}
          </select>
          {song && activeQuality ? (
            <span className={`quality-caption${isExactQuality ? "" : " quality-fallback"}`} title={isExactQuality ? `Streaming at ${activeQuality}` : `${qualityPreference} is unavailable; streaming at ${activeQuality}`}>
              {isExactQuality ? activeQuality.replace("kbps", "k") : `Using ${activeQuality.replace("kbps", "k")}`}
            </span>
          ) : null}
        </div>
        <div className="volume-control">
          <VolumeIcon size={17} aria-hidden="true" />
          <input
            className="range-input volume-range"
            type="range"
            min="0"
            max="1"
            step="0.01"
            value={volume}
            aria-label="Volume"
            onChange={(event) => onVolume(Number(event.target.value))}
            style={{ "--range-progress": `${volume * 100}%` } as React.CSSProperties}
          />
        </div>
        <button type="button" className={`queue-toggle${queueCount ? " has-queue" : ""}`} onClick={onOpenQueue} aria-label={`Open play queue${queueCount ? `, ${queueCount} tracks` : ""}`}>
          <ListMusic size={19} aria-hidden="true" />
          {queueCount > 0 ? <span className="queue-count">{queueCount}</span> : null}
        </button>
      </div>
    </footer>
  );
}
