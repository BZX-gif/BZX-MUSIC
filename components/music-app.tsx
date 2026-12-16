"use client";

import {
  ArrowRight,
  AudioLines,
  Check,
  Clock3,
  Disc3,
  Heart,
  House,
  ListMusic,
  LoaderCircle,
  Music2,
  Plus,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import {
  type FormEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import PlayerBar, { type RepeatMode } from "@/components/player-bar";
import QueueDrawer from "@/components/queue-drawer";
import TrackList from "@/components/track-list";
import {
  emptyLibrary,
  getStreamChoice,
  normalizeSavedLibrary,
  normalizeSearchResponse,
  type Playlist,
  type SavedLibrary,
  type Song,
} from "@/lib/music";

const STORAGE_KEY = "morrow-personal-library-v1";
const PAGE_LIMIT = 40;

type View = "home" | "search" | "liked" | "recent" | "playlist";

type Mood = {
  title: string;
  hint: string;
  query: string;
  color: string;
  icon: "sparkles" | "music" | "disc" | "clock";
};

const moods: Mood[] = [
  { title: "Hindi pop", hint: "Fresh hooks & favourites", query: "hindi pop", color: "mood-citrus", icon: "sparkles" },
  { title: "Indie voices", hint: "A little left of centre", query: "indie music", color: "mood-blue", icon: "music" },
  { title: "Film classics", hint: "Songs made for the big screen", query: "classic film songs", color: "mood-rose", icon: "disc" },
  { title: "Soft & slow", hint: "Take the long way home", query: "soft acoustic", color: "mood-violet", icon: "clock" },
];

function makeId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return `playlist-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function NavItem({
  active,
  children,
  icon: Icon,
  onClick,
}: {
  active: boolean;
  children: ReactNode;
  icon: typeof House;
  onClick: () => void;
}) {
  return (
    <button type="button" className={`nav-item${active ? " nav-item-active" : ""}`} onClick={onClick} aria-current={active ? "page" : undefined}>
      <Icon size={18} strokeWidth={active ? 2.1 : 1.8} aria-hidden="true" />
      <span>{children}</span>
    </button>
  );
}

function MoodGrid({ onSelect }: { onSelect: (query: string) => void }) {
  return (
    <div className="mood-grid">
      {moods.map((mood, index) => {
        const Icon = mood.icon === "sparkles" ? Sparkles : mood.icon === "music" ? Music2 : mood.icon === "disc" ? Disc3 : Clock3;
        return (
          <button type="button" className={`mood-card ${mood.color}`} key={mood.title} onClick={() => onSelect(mood.query)}>
            <span className="mood-index">0{index + 1}</span>
            <span className="mood-card-icon"><Icon size={20} aria-hidden="true" /></span>
            <span className="mood-card-copy"><strong>{mood.title}</strong><small>{mood.hint}</small></span>
            <ArrowRight size={18} className="mood-arrow" aria-hidden="true" />
          </button>
        );
      })}
    </div>
  );
}

function EmptyCollection({ title, description, action, onAction }: { title: string; description: string; action: string; onAction: () => void }) {
  return (
    <div className="empty-collection">
      <div className="empty-collection-icon"><ListMusic size={24} aria-hidden="true" /></div>
      <h2>{title}</h2>
      <p>{description}</p>
      <button type="button" className="button-secondary" onClick={onAction}><Search size={16} /> {action}</button>
    </div>
  );
}

export default function MusicApp() {
  const [view, setView] = useState<View>("home");
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string | null>(null);
  const [library, setLibrary] = useState<SavedLibrary>(() => emptyLibrary());
  const [libraryLoaded, setLibraryLoaded] = useState(false);
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<Song[]>([]);
  const [searchTotal, setSearchTotal] = useState(0);
  const [searchPage, setSearchPage] = useState(1);
  const [isSearching, setIsSearching] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [currentSong, setCurrentSong] = useState<Song | null>(null);
  const [queue, setQueue] = useState<Song[]>([]);
  const [queueIndex, setQueueIndex] = useState(-1);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState<RepeatMode>("off");
  const [qualityPreference, setQualityPreference] = useState("320kbps");
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [audioDuration, setAudioDuration] = useState(0);
  const [volume, setVolume] = useState(0.78);
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const [queueOpen, setQueueOpen] = useState(false);
  const [playlistModalOpen, setPlaylistModalOpen] = useState(false);
  const [playlistName, setPlaylistName] = useState("");
  const [playlistNameError, setPlaylistNameError] = useState("");
  const [playlistSeedSong, setPlaylistSeedSong] = useState<Song | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const searchRequestRef = useRef(0);
  const searchAbortRef = useRef<AbortController | null>(null);
  const shouldPlayRef = useRef(false);
  const pendingSeekRef = useRef<number | null>(0);
  const sourceTrackIdRef = useRef<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const favoriteIds = useMemo(() => new Set(library.favorites.map((song) => song.id)), [library.favorites]);
  const selectedPlaylist = useMemo(
    () => library.playlists.find((playlist) => playlist.id === selectedPlaylistId) ?? null,
    [library.playlists, selectedPlaylistId],
  );
  const streamChoice = useMemo(() => getStreamChoice(currentSong, qualityPreference), [currentSong, qualityPreference]);
  const displayCollection = useMemo(() => {
    if (view === "liked") return library.favorites;
    if (view === "recent") return library.history;
    if (view === "playlist") return selectedPlaylist?.songs ?? [];
    return [];
  }, [library.favorites, library.history, selectedPlaylist, view]);
  const hasMoreResults = searchResults.length < searchTotal;

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) setLibrary(normalizeSavedLibrary(JSON.parse(saved) as unknown));
    } catch {
      setLibrary(emptyLibrary());
    }
    setLibraryLoaded(true);
  }, []);

  useEffect(() => {
    if (!libraryLoaded) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(library));
    } catch {
      // Keep the player usable when storage is blocked or full.
    }
  }, [library, libraryLoaded]);

  useEffect(() => {
    const audio = audioRef.current;
    if (audio) audio.volume = volume;
  }, [volume]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (!currentSong) {
      audio.pause();
      return;
    }

    const trackChanged = sourceTrackIdRef.current !== currentSong.id;
    if (trackChanged) pendingSeekRef.current = 0;
    sourceTrackIdRef.current = currentSong.id;

    if (!streamChoice) {
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      shouldPlayRef.current = false;
      setIsPlaying(false);
      setIsBuffering(false);
      setPlaybackError("No playable stream was included for this track.");
      return;
    }

    setPlaybackError(null);
    setIsBuffering(shouldPlayRef.current);
    const seekTo = pendingSeekRef.current;
    pendingSeekRef.current = null;
    const targetSource = new URL(streamChoice.url, window.location.href).href;
    const currentSource = audio.currentSrc || audio.src;
    if (currentSource !== targetSource) {
      audio.src = streamChoice.url;
      audio.load();
    }

    const ready = () => {
      if (seekTo !== null && Number.isFinite(audio.duration)) {
        audio.currentTime = Math.min(Math.max(seekTo, 0), Math.max(audio.duration - 0.05, 0));
      }
      setIsBuffering(false);
      if (shouldPlayRef.current) {
        audio.play().catch(() => {
          shouldPlayRef.current = false;
          setIsPlaying(false);
          setIsBuffering(false);
          setPlaybackError("This stream could not be played in your browser. Try another quality or track.");
        });
      }
    };

    if (audio.readyState >= HTMLMediaElement.HAVE_METADATA) ready();
    else audio.addEventListener("loadedmetadata", ready, { once: true });

    const fail = () => {
      shouldPlayRef.current = false;
      setIsPlaying(false);
      setIsBuffering(false);
      setPlaybackError("This stream could not be played. It may be unavailable in your region or browser.");
    };
    audio.addEventListener("error", fail, { once: true });
    return () => {
      audio.removeEventListener("loadedmetadata", ready);
      audio.removeEventListener("error", fail);
    };
  }, [currentSong?.id, streamChoice?.url]);

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setView("search");
        window.setTimeout(() => searchInputRef.current?.focus(), 0);
      }
      if (event.key === "Escape") {
        setQueueOpen(false);
        setPlaylistModalOpen(false);
      }
    };
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, []);

  useEffect(() => () => {
    searchAbortRef.current?.abort();
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
  }, []);

  const notify = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 2600);
  }, []);

  const performSearch = useCallback(async (rawQuery: string, page = 1, append = false) => {
    const query = rawQuery.trim();
    if (!query) {
      searchAbortRef.current?.abort();
      searchRequestRef.current += 1;
      setIsSearching(false);
      setIsLoadingMore(false);
      setView("search");
      setSearchQuery("");
      setSearchError("Add a song, artist, or album to start your search.");
      setSearchResults([]);
      setSearchTotal(0);
      return;
    }

    searchAbortRef.current?.abort();
    const controller = new AbortController();
    searchAbortRef.current = controller;
    const requestId = ++searchRequestRef.current;
    setView("search");
    setSearchInput(query);
    setSearchQuery(query);
    setSearchError(null);
    if (append) setIsLoadingMore(true);
    else {
      setSearchResults([]);
      setSearchTotal(0);
      setSearchPage(1);
      setIsSearching(true);
      setIsLoadingMore(false);
    }

    try {
      const params = new URLSearchParams({ q: query, page: String(page), limit: String(PAGE_LIMIT) });
      const response = await fetch(`/api/search?${params.toString()}`, {
        method: "GET",
        headers: { Accept: "application/json" },
        signal: controller.signal,
        cache: "no-store",
      });
      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const message = typeof payload === "object" && payload !== null && "error" in payload && typeof payload.error === "string"
          ? payload.error
          : "Search could not be completed. Please try again.";
        throw new Error(message);
      }
      const parsed = normalizeSearchResponse(payload);
      if (!parsed.success) throw new Error("The search service returned an unexpected response. Please try again.");
      if (requestId !== searchRequestRef.current) return;

      setSearchResults((previous) => {
        if (!append) return parsed.results;
        const existing = new Set(previous.map((song) => song.id));
        return [...previous, ...parsed.results.filter((song) => !existing.has(song.id))];
      });
      setSearchTotal(parsed.total);
      setSearchPage(page);
    } catch (error) {
      if (controller.signal.aborted || requestId !== searchRequestRef.current) return;
      setSearchError(error instanceof Error ? error.message : "Something went wrong while searching.");
    } finally {
      if (requestId === searchRequestRef.current) {
        setIsSearching(false);
        setIsLoadingMore(false);
      }
    }
  }, []);

  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void performSearch(searchInput);
  };

  const focusSearch = () => {
    setView("search");
    window.setTimeout(() => searchInputRef.current?.focus(), 0);
  };

  const recordPlayback = (song: Song) => {
    setLibrary((current) => ({
      ...current,
      history: [song, ...current.history.filter((item) => item.id !== song.id)].slice(0, 30),
    }));
  };

  const startPlayback = (song: Song, songs: Song[], index: number) => {
    const safeSongs = songs.length ? songs : [song];
    const requestedIndex = safeSongs[index]?.id === song.id ? index : Math.max(0, safeSongs.findIndex((item) => item.id === song.id));
    pendingSeekRef.current = 0;
    shouldPlayRef.current = true;
    setPlaybackError(null);
    setIsBuffering(true);
    setCurrentTime(0);
    setAudioDuration(song.duration ?? 0);
    setQueue(safeSongs);
    setQueueIndex(requestedIndex);
    setCurrentSong(song);
    setIsPlaying(true);
    recordPlayback(song);

    const choice = getStreamChoice(song, qualityPreference);
    if (!choice) {
      shouldPlayRef.current = false;
      setIsPlaying(false);
      setIsBuffering(false);
      setPlaybackError("No playable audio stream was returned for this track.");
      notify("This track does not have an available audio stream.");
      return;
    }

    const audio = audioRef.current;
    if (audio) {
      const targetSource = new URL(choice.url, window.location.href).href;
      const currentSource = audio.currentSrc || audio.src;
      if (currentSource !== targetSource) {
        audio.src = choice.url;
        audio.load();
      }
      if ((audio.currentSrc || audio.src) === targetSource && audio.readyState >= HTMLMediaElement.HAVE_METADATA) {
        audio.currentTime = 0;
      }
      audio.play().catch(() => {
        shouldPlayRef.current = false;
        setIsPlaying(false);
        setIsBuffering(false);
        setPlaybackError("This stream could not be played in your browser. Try another quality or track.");
      });
    }
  };

  const playQueueAt = (index: number) => {
    const song = queue[index];
    if (song) startPlayback(song, queue, index);
  };

  const findNextQueueIndex = () => {
    if (queue.length === 0) return -1;
    if (shuffle && queue.length > 1) {
      const options = queue.map((_, index) => index).filter((index) => index !== queueIndex);
      return options[Math.floor(Math.random() * options.length)] ?? 0;
    }
    if (queueIndex < 0) return 0;
    if (queueIndex + 1 < queue.length) return queueIndex + 1;
    return repeat === "all" ? 0 : -1;
  };

  const handleNext = () => {
    const nextIndex = findNextQueueIndex();
    if (nextIndex < 0) {
      if (queue.length > 0) notify("You are at the end of this queue.");
      return;
    }
    playQueueAt(nextIndex);
  };

  const handlePrevious = () => {
    const audio = audioRef.current;
    if (audio && audio.currentTime > 3) {
      audio.currentTime = 0;
      setCurrentTime(0);
      return;
    }
    if (queueIndex > 0) {
      playQueueAt(queueIndex - 1);
      return;
    }
    if (repeat === "all" && queue.length > 0) {
      playQueueAt(queue.length - 1);
      return;
    }
    if (audio) {
      audio.currentTime = 0;
      setCurrentTime(0);
    }
  };

  const handleEnded = () => {
    const audio = audioRef.current;
    if (repeat === "one" && audio) {
      audio.currentTime = 0;
      shouldPlayRef.current = true;
      audio.play().catch(() => {
        shouldPlayRef.current = false;
        setIsPlaying(false);
        setPlaybackError("Playback stopped because this stream could not be restarted.");
      });
      return;
    }
    const nextIndex = findNextQueueIndex();
    if (nextIndex < 0) {
      shouldPlayRef.current = false;
      setIsPlaying(false);
      setIsBuffering(false);
      return;
    }
    playQueueAt(nextIndex);
  };

  const togglePlayback = () => {
    if (!currentSong) {
      if (queue.length > 0) playQueueAt(queueIndex >= 0 ? queueIndex : 0);
      else focusSearch();
      return;
    }
    const audio = audioRef.current;
    if (isPlaying) {
      shouldPlayRef.current = false;
      audio?.pause();
      setIsPlaying(false);
      setIsBuffering(false);
      return;
    }
    if (!streamChoice || !audio) {
      setPlaybackError("No playable audio stream is available for this track.");
      return;
    }
    shouldPlayRef.current = true;
    setIsPlaying(true);
    setPlaybackError(null);
    audio.play().catch(() => {
      shouldPlayRef.current = false;
      setIsPlaying(false);
      setPlaybackError("This stream could not be played in your browser. Try another quality or track.");
    });
  };

  const retryPlayback = () => {
    const audio = audioRef.current;
    if (!audio || !streamChoice) {
      setPlaybackError("No playable audio stream is available for this track.");
      return;
    }
    const seekTo = Number.isFinite(audio.currentTime) ? audio.currentTime : currentTime;
    shouldPlayRef.current = true;
    setIsPlaying(true);
    setIsBuffering(true);
    setPlaybackError(null);
    audio.pause();
    audio.load();
    const resume = () => {
      if (Number.isFinite(audio.duration)) audio.currentTime = Math.min(seekTo, Math.max(audio.duration - 0.05, 0));
      audio.play().catch(() => {
        shouldPlayRef.current = false;
        setIsPlaying(false);
        setIsBuffering(false);
        setPlaybackError("This stream is still unavailable. Try a different quality or track.");
      });
    };
    if (audio.readyState >= HTMLMediaElement.HAVE_METADATA) resume();
    else audio.addEventListener("loadedmetadata", resume, { once: true });
  };

  const changeQuality = (quality: string) => {
    const audio = audioRef.current;
    pendingSeekRef.current = audio && Number.isFinite(audio.currentTime) ? audio.currentTime : currentTime;
    setQualityPreference(quality);
  };

  const seekTo = (time: number) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(time)) return;
    audio.currentTime = time;
    setCurrentTime(time);
  };

  const addToQueue = (song: Song) => {
    if (queue.some((item) => item.id === song.id)) {
      notify("That track is already in your queue.");
      return;
    }
    if (queue.length === 0 || queueIndex < 0) {
      setQueue((current) => [...current, song]);
      if (queueIndex < 0) setQueueIndex(-1);
    } else {
      const nextQueue = [...queue];
      nextQueue.splice(queueIndex + 1, 0, song);
      setQueue(nextQueue);
    }
    notify(`Added “${song.name}” to the queue.`);
  };

  const removeFromQueue = (index: number) => {
    if (index === queueIndex) return;
    setQueue((current) => current.filter((_, itemIndex) => itemIndex !== index));
    if (index < queueIndex) setQueueIndex((current) => current - 1);
  };

  const clearQueue = () => {
    setQueue([]);
    setQueueIndex(-1);
    notify("Queue cleared.");
  };

  const toggleFavorite = (song: Song) => {
    const isSaved = favoriteIds.has(song.id);
    setLibrary((current) => ({
      ...current,
      favorites: isSaved
        ? current.favorites.filter((item) => item.id !== song.id)
        : [song, ...current.favorites],
    }));
    notify(isSaved ? "Removed from your favourites." : "Saved to your favourites.");
  };

  const openPlaylistModal = (song?: Song) => {
    setPlaylistSeedSong(song ?? null);
    setPlaylistName("");
    setPlaylistNameError("");
    setPlaylistModalOpen(true);
  };

  const createPlaylist = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = playlistName.trim();
    if (!name) {
      setPlaylistNameError("Give your playlist a name first.");
      return;
    }
    if (library.playlists.some((playlist) => playlist.name.toLowerCase() === name.toLowerCase())) {
      setPlaylistNameError("You already have a playlist with that name.");
      return;
    }
    const playlist: Playlist = {
      id: makeId(),
      name,
      songs: playlistSeedSong ? [playlistSeedSong] : [],
      createdAt: Date.now(),
    };
    setLibrary((current) => ({ ...current, playlists: [playlist, ...current.playlists] }));
    setSelectedPlaylistId(playlist.id);
    setView("playlist");
    setPlaylistModalOpen(false);
    setPlaylistName("");
    setPlaylistSeedSong(null);
    notify(playlist.songs.length ? "Playlist created with your track." : "Your playlist is ready.");
  };

  const addToPlaylist = (song: Song, playlistId: string) => {
    const playlistName = library.playlists.find((playlist) => playlist.id === playlistId)?.name ?? "playlist";
    setLibrary((current) => ({
      ...current,
      playlists: current.playlists.map((playlist) => playlist.id !== playlistId || playlist.songs.some((item) => item.id === song.id)
        ? playlist
        : { ...playlist, songs: [...playlist.songs, song] }),
    }));
    notify(`Added “${song.name}” to ${playlistName}.`);
  };

  const removeFromPlaylist = (song: Song, playlistId: string) => {
    setLibrary((current) => ({
      ...current,
      playlists: current.playlists.map((playlist) => playlist.id === playlistId
        ? { ...playlist, songs: playlist.songs.filter((item) => item.id !== song.id) }
        : playlist),
    }));
    notify("Removed from playlist.");
  };

  const clearHistory = () => {
    setLibrary((current) => ({ ...current, history: [] }));
    notify("Recently played history cleared.");
  };

  const toggleRepeat = () => {
    setRepeat((current) => current === "off" ? "all" : current === "all" ? "one" : "off");
  };

  const playAll = (songs: Song[], shouldShuffle = false) => {
    if (songs.length === 0) return;
    if (shouldShuffle) {
      setShuffle(true);
      const first = Math.floor(Math.random() * songs.length);
      startPlayback(songs[first], songs, first);
    } else {
      startPlayback(songs[0], songs, 0);
    }
  };

  const sharedTrackListProps = {
    currentSongId: currentSong?.id,
    favoriteIds,
    playlists: library.playlists,
    onPlay: startPlayback,
    onToggleFavorite: toggleFavorite,
    onAddToQueue: addToQueue,
    onAddToPlaylist: addToPlaylist,
    onRemoveFromPlaylist: removeFromPlaylist,
    onCreatePlaylist: openPlaylistModal,
    onSearchArtist: (artist: string) => void performSearch(artist),
    onSearchAlbum: (album: string) => void performSearch(album),
  };

  const collectionMeta = view === "liked"
    ? { title: "Liked songs", eyebrow: "YOUR COLLECTION", description: "The tracks you want to keep close.", icon: Heart }
    : view === "recent"
      ? { title: "Recently played", eyebrow: "YOUR LISTENING HISTORY", description: "Pick up right where your last listening session left off.", icon: Clock3 }
      : { title: selectedPlaylist?.name ?? "Playlist", eyebrow: "YOUR PLAYLIST", description: `${selectedPlaylist?.songs.length ?? 0} saved tracks, kept right here in your browser.`, icon: ListMusic };
  const CollectionIcon = collectionMeta.icon;
  const activeStreamIsExact = streamChoice?.exact ?? false;

  return (
    <div className="app-shell">
      <header className="topbar">
        <button type="button" className="brand-lockup" onClick={() => setView("home")} aria-label="Morrow home">
          <span className="brand-mark"><AudioLines size={20} strokeWidth={2.2} aria-hidden="true" /></span>
          <span className="brand-name">morrow<span>.</span></span>
        </button>
        <form className="top-search" onSubmit={submitSearch} role="search">
          <button type="submit" className="top-search-submit" aria-label="Search"><Search size={18} aria-hidden="true" /></button>
          <input
            ref={searchInputRef}
            type="search"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            onFocus={() => { if (view === "home") setView("search"); }}
            placeholder="Search songs, artists or albums"
            aria-label="Search songs, artists, or albums"
            maxLength={180}
          />
          {searchInput ? <button type="button" className="search-clear" aria-label="Clear search" onClick={() => { setSearchInput(""); setSearchError(null); searchInputRef.current?.focus(); }}><X size={15} /></button> : null}
          <kbd>⌘ K</kbd>
        </form>
        <div className="topbar-status"><span className="status-dot" /> PERSONAL SPACE</div>
      </header>

      <div className="app-layout">
        <aside className="sidebar">
          <div className="sidebar-top-label">YOUR SPACE</div>
          <nav className="primary-nav" aria-label="Main navigation">
            <NavItem active={view === "home"} icon={House} onClick={() => setView("home")}>Home</NavItem>
            <NavItem active={view === "search"} icon={Search} onClick={focusSearch}>Search</NavItem>
            <NavItem active={view === "liked"} icon={Heart} onClick={() => setView("liked")}>Liked songs<span className="nav-count">{library.favorites.length || ""}</span></NavItem>
            <NavItem active={view === "recent"} icon={Clock3} onClick={() => setView("recent")}>Recently played</NavItem>
          </nav>

          <div className="sidebar-library-head">
            <span>YOUR PLAYLISTS</span>
            <button type="button" className="icon-button sidebar-add" onClick={() => openPlaylistModal()} aria-label="Create a playlist" title="Create a playlist"><Plus size={17} /></button>
          </div>
          <div className="sidebar-playlists">
            {library.playlists.length > 0 ? library.playlists.map((playlist) => (
              <button
                type="button"
                className={`sidebar-playlist${view === "playlist" && selectedPlaylistId === playlist.id ? " sidebar-playlist-active" : ""}`}
                key={playlist.id}
                onClick={() => { setSelectedPlaylistId(playlist.id); setView("playlist"); }}
                title={playlist.name}
              >
                <span className="sidebar-playlist-icon"><ListMusic size={15} /></span>
                <span className="sidebar-playlist-name">{playlist.name}</span>
                <span className="sidebar-playlist-count">{playlist.songs.length}</span>
              </button>
            )) : (
              <button type="button" className="sidebar-empty-playlists" onClick={() => openPlaylistModal()}>
                <span className="sidebar-playlist-icon"><Plus size={15} /></span>
                <span>Create your first playlist</span>
              </button>
            )}
          </div>

          <div className="sidebar-footnote">
            <div className="local-badge"><span className="status-dot" /> SAVED ON THIS DEVICE</div>
            <p>Your favourites, playlists and history stay private in this browser.</p>
          </div>
        </aside>

        <main className="main-content">
          {view === "home" ? (
            <div className="home-view">
              <section className="hero-panel">
                <div className="hero-content">
                  <div className="eyebrow hero-eyebrow"><span className="eyebrow-dot" /> YOUR PERSONAL LISTENING ROOM</div>
                  <h1>Find the sound<br />that <em>stays.</em></h1>
                  <p>One search away from the songs, voices and albums you love.</p>
                  <button type="button" className="hero-search-button" onClick={focusSearch}>
                    <Search size={17} aria-hidden="true" /><span>Search your sound</span><kbd>⌘ K</kbd>
                  </button>
                </div>
                <div className="hero-record" aria-hidden="true">
                  <div className="record-grooves"><div className="record-label"><AudioLines size={25} /></div></div>
                </div>
                <div className="hero-glow" aria-hidden="true" />
                <div className="hero-foot"><span>MADE FOR YOUR MOMENTS</span><span>01 — LISTEN CLOSELY</span></div>
              </section>

              <section className="home-explore">
                <div className="section-heading">
                  <div><div className="eyebrow">A PLACE TO START</div><h2>Follow a feeling<span>.</span></h2></div>
                  <span className="section-aside">Tap a mood to search</span>
                </div>
                <MoodGrid onSelect={(query) => void performSearch(query)} />
              </section>

              {library.history.length > 0 ? (
                <section className="home-recent">
                  <div className="section-heading compact-heading">
                    <div><div className="eyebrow">PICK UP THE THREAD</div><h2>Recently played<span>.</span></h2></div>
                    <button type="button" className="text-button" onClick={() => setView("recent")}>See all <ArrowRight size={14} /></button>
                  </div>
                  <TrackList songs={library.history.slice(0, 5)} {...sharedTrackListProps} />
                </section>
              ) : (
                <section className="home-note">
                  <div className="home-note-icon"><Heart size={18} /></div>
                  <div><strong>Make this space yours.</strong><span>Like a song or make a playlist and your collection will be waiting here next time.</span></div>
                  <div className="home-note-counts"><span><strong>{library.favorites.length}</strong> liked</span><span><strong>{library.playlists.length}</strong> playlists</span></div>
                </section>
              )}
            </div>
          ) : view === "search" ? (
            <div className="search-view">
              {!searchQuery ? (
                <>
                  <section className="page-intro search-intro">
                    <div className="eyebrow">SEARCH THE SAAZ CATALOG</div>
                    <h1>What are we<br />listening to<span>?</span></h1>
                    <p>Find a track, artist or album. Your search stays inside this listening room.</p>
                  </section>
                  {searchError ? (
                    <div className="search-message search-error" role="alert">
                      <div className="search-message-icon"><X size={18} /></div>
                      <div><strong>Start with a search.</strong><p>{searchError}</p></div>
                    </div>
                  ) : null}
                  <section className="search-start-section">
                    <div className="section-heading"><div><div className="eyebrow">NEED A FIRST NOTE?</div><h2>Try a direction<span>.</span></h2></div></div>
                    <MoodGrid onSelect={(query) => void performSearch(query)} />
                  </section>
                </>
              ) : (
                <>
                  <section className="page-intro result-intro">
                    <div className="eyebrow">SEARCH RESULTS</div>
                    <div className="result-title-line"><h1>{searchQuery}<span>.</span></h1>{searchResults.length > 0 ? <span className="result-count">{searchTotal.toLocaleString()} tracks found</span> : null}</div>
                    <p>Search results for songs, artists and albums.</p>
                    {searchResults.length > 0 ? (
                      <div className="result-actions">
                        <button type="button" className="button-primary" onClick={() => playAll(searchResults)}><span className="button-play-dot"><span /></span> Play results</button>
                        <button type="button" className="button-secondary" onClick={() => playAll(searchResults, true)}><Sparkles size={16} /> Shuffle</button>
                      </div>
                    ) : null}
                  </section>

                  {isSearching && searchResults.length === 0 ? (
                    <div className="search-loading" aria-live="polite">
                      <LoaderCircle size={22} className="spin" />
                      <span>Finding your next favourite…</span>
                      <div className="skeleton-lines"><i /><i /><i /></div>
                    </div>
                  ) : null}

                  {searchError ? (
                    <div className="search-message search-error" role="alert">
                      <div className="search-message-icon"><X size={18} /></div>
                      <div><strong>We couldn't find that just now.</strong><p>{searchError}</p></div>
                      <button type="button" className="button-secondary" onClick={() => void performSearch(searchQuery)}>Try again</button>
                    </div>
                  ) : null}

                  {!isSearching && !searchError && searchResults.length === 0 ? (
                    <div className="search-message search-empty">
                      <div className="search-message-icon"><Search size={18} /></div>
                      <div><strong>No tracks found for “{searchQuery}”</strong><p>Try a shorter title, a different spelling, or an artist name.</p></div>
                    </div>
                  ) : null}

                  {searchResults.length > 0 ? (
                    <>
                      <TrackList songs={searchResults} {...sharedTrackListProps} />
                      {searchError && searchResults.length > 0 ? (
                        <div className="load-more-error" role="alert"><span>{searchError}</span><button type="button" className="text-button" onClick={() => void performSearch(searchQuery, searchPage + 1, true)}>Retry</button></div>
                      ) : null}
                      {hasMoreResults ? (
                        <div className="load-more-wrap">
                          <button type="button" className="button-secondary load-more-button" disabled={isLoadingMore} onClick={() => void performSearch(searchQuery, searchPage + 1, true)}>
                            {isLoadingMore ? <><LoaderCircle size={16} className="spin" /> Loading more</> : <>Load more tracks <ArrowRight size={15} /></>}
                          </button>
                        </div>
                      ) : null}
                    </>
                  ) : null}
                </>
              )}
            </div>
          ) : (
            <div className="collection-view">
              <section className="page-intro collection-intro">
                <div className="eyebrow">{collectionMeta.eyebrow}</div>
                <div className="collection-title-line">
                  <div className="collection-title-wrap"><div className="collection-symbol"><CollectionIcon size={22} /></div><h1>{collectionMeta.title}<span>.</span></h1></div>
                  {displayCollection.length > 0 ? (
                    <div className="collection-actions">
                      <button type="button" className="button-primary" onClick={() => playAll(displayCollection)}><span className="button-play-dot"><span /></span> Play all</button>
                      <button type="button" className="button-secondary" onClick={() => playAll(displayCollection, true)}><Sparkles size={16} /> Shuffle</button>
                      {view === "recent" ? <button type="button" className="text-button clear-history" onClick={clearHistory}>Clear history</button> : null}
                    </div>
                  ) : null}
                </div>
                <p>{collectionMeta.description}</p>
              </section>
              {displayCollection.length > 0 ? (
                <TrackList
                  songs={displayCollection}
                  activePlaylistId={view === "playlist" ? selectedPlaylist?.id : undefined}
                  {...sharedTrackListProps}
                />
              ) : (
                <EmptyCollection
                  title={view === "liked" ? "A little room for the favourites." : view === "recent" ? "Your story starts here." : "A playlist with room to grow."}
                  description={view === "liked" ? "Tap the heart beside any track and it will find a home here." : view === "recent" ? "Play something you love and your listening history will appear here." : "Add songs from search results, or create a playlist from a track menu."}
                  action={view === "playlist" ? "Find songs" : "Explore music"}
                  onAction={focusSearch}
                />
              )}
            </div>
          )}
        </main>
      </div>

      <audio
        ref={audioRef}
        className="audio-engine"
        src={streamChoice?.url ?? undefined}
        preload="metadata"
        onTimeUpdate={(event) => setCurrentTime(event.currentTarget.currentTime || 0)}
        onLoadedMetadata={(event) => {
          const audio = event.currentTarget;
          if (Number.isFinite(audio.duration)) setAudioDuration(audio.duration);
        }}
        onDurationChange={(event) => {
          const audio = event.currentTarget;
          if (Number.isFinite(audio.duration)) setAudioDuration(audio.duration);
        }}
        onPlay={() => { shouldPlayRef.current = true; setIsPlaying(true); setIsBuffering(false); }}
        onPause={() => { if (!shouldPlayRef.current) setIsPlaying(false); }}
        onWaiting={() => setIsBuffering(true)}
        onCanPlay={() => setIsBuffering(false)}
        onEnded={handleEnded}
        onError={() => {
          if (!currentSong || !streamChoice) return;
          shouldPlayRef.current = false;
          setIsPlaying(false);
          setIsBuffering(false);
          setPlaybackError("This stream could not be played. It may be unavailable in your region or browser.");
        }}
      />

      <PlayerBar
        song={currentSong}
        isPlaying={isPlaying}
        isBuffering={isBuffering}
        playbackError={playbackError}
        currentTime={currentTime}
        duration={audioDuration}
        volume={volume}
        qualityPreference={qualityPreference}
        activeQuality={streamChoice?.quality}
        isExactQuality={activeStreamIsExact}
        isFavorite={currentSong ? favoriteIds.has(currentSong.id) : false}
        queueCount={queue.length}
        shuffle={shuffle}
        repeat={repeat}
        canPlay={Boolean(currentSong || queue.length)}
        onTogglePlay={togglePlayback}
        onPrevious={handlePrevious}
        onNext={handleNext}
        onSeek={seekTo}
        onVolume={setVolume}
        onQuality={changeQuality}
        onToggleFavorite={() => { if (currentSong) toggleFavorite(currentSong); }}
        onToggleShuffle={() => setShuffle((current) => !current)}
        onCycleRepeat={toggleRepeat}
        onOpenQueue={() => setQueueOpen(true)}
        onRetry={retryPlayback}
      />

      {queueOpen ? (
        <QueueDrawer
          songs={queue}
          activeIndex={queueIndex}
          currentSong={currentSong}
          onClose={() => setQueueOpen(false)}
          onPlay={(song, index) => startPlayback(song, queue, index)}
          onRemove={removeFromQueue}
          onClear={clearQueue}
        />
      ) : null}

      {playlistModalOpen ? (
        <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setPlaylistModalOpen(false); }}>
          <form className="playlist-modal" onSubmit={createPlaylist}>
            <button type="button" className="icon-button modal-close" aria-label="Close create playlist dialog" onClick={() => setPlaylistModalOpen(false)}><X size={19} /></button>
            <div className="modal-icon"><ListMusic size={22} /></div>
            <div className="eyebrow">A NEW COLLECTION</div>
            <h2>Name your playlist<span>.</span></h2>
            <p>{playlistSeedSong ? `“${playlistSeedSong.name}” will be added as the first track.` : "Give this little collection a name you will remember."}</p>
            <label htmlFor="playlist-name">Playlist name</label>
            <input
              id="playlist-name"
              type="text"
              value={playlistName}
              onChange={(event) => { setPlaylistName(event.target.value); setPlaylistNameError(""); }}
              placeholder="e.g. Sunday slowdowns"
              maxLength={48}
              autoFocus
            />
            {playlistNameError ? <span className="form-error" role="alert">{playlistNameError}</span> : null}
            <button type="submit" className="button-primary modal-submit"><Check size={16} /> Create playlist</button>
          </form>
        </div>
      ) : null}

      {toast ? <div className="toast-message" role="status"><span className="toast-check"><Check size={14} /></span>{toast}</div> : null}
    </div>
  );
}
