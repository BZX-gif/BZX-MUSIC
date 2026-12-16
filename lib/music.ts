export interface ImageOption {
  quality?: string;
  url: string;
}

export interface DownloadOption {
  quality?: string;
  url: string;
}

export interface AlbumInfo {
  id?: string;
  name: string;
  url?: string;
}

export interface ArtistInfo {
  id?: string;
  name: string;
  image: ImageOption[];
  url?: string;
}

export interface Song {
  id: string;
  name: string;
  type?: string;
  year?: string;
  duration?: number;
  language?: string;
  playCount?: number;
  album: AlbumInfo | null;
  artists: ArtistInfo[];
  primaryArtists: string;
  image: ImageOption[];
  url?: string;
  downloadUrl: DownloadOption[];
  hasLyrics?: boolean;
}

export interface SearchResults {
  success: boolean;
  total: number;
  results: Song[];
}

export interface Playlist {
  id: string;
  name: string;
  songs: Song[];
  createdAt: number;
}

export interface SavedLibrary {
  favorites: Song[];
  playlists: Playlist[];
  history: Song[];
}

export interface StreamChoice {
  url: string;
  quality: string;
  exact: boolean;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const nonEmptyString = (value: unknown): string | undefined =>
  typeof value === "string" && value.trim() ? value.trim() : undefined;

function normalizeImageOptions(value: unknown): ImageOption[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    if (!isRecord(entry)) return [];
    const url = nonEmptyString(entry.url);
    if (!url) return [];
    const quality = nonEmptyString(entry.quality);
    return [{ url, ...(quality ? { quality } : {}) }];
  });
}

function normalizeArtists(value: unknown): ArtistInfo[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    if (!isRecord(entry)) return [];
    const name = nonEmptyString(entry.name);
    if (!name) return [];
    const id = nonEmptyString(entry.id);
    const url = nonEmptyString(entry.url);
    return [{
      name,
      image: normalizeImageOptions(entry.image),
      ...(id ? { id } : {}),
      ...(url ? { url } : {}),
    }];
  });
}

function normalizeAlbum(value: unknown): AlbumInfo | null {
  if (!isRecord(value)) return null;
  const name = nonEmptyString(value.name);
  if (!name) return null;
  const id = nonEmptyString(value.id);
  const url = nonEmptyString(value.url);
  return { name, ...(id ? { id } : {}), ...(url ? { url } : {}) };
}

function normalizeDownloads(value: unknown): DownloadOption[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    if (!isRecord(entry)) return [];
    const url = nonEmptyString(entry.url);
    if (!url) return [];
    const quality = nonEmptyString(entry.quality);
    return [{ url, ...(quality ? { quality } : {}) }];
  });
}

export function normalizeSong(value: unknown, index = 0): Song {
  const source = isRecord(value) ? value : {};
  const name = nonEmptyString(source.name) ?? "Untitled track";
  const id = nonEmptyString(source.id) ?? `unknown-${index}-${name}`;
  const durationValue = Number(source.duration);
  const playCountValue = Number(source.playCount);
  const language = nonEmptyString(source.language);
  const year = nonEmptyString(source.year);
  const primaryArtists = nonEmptyString(source.primaryArtists);
  const type = nonEmptyString(source.type);
  const url = nonEmptyString(source.url);

  return {
    id,
    name,
    ...(type ? { type } : {}),
    ...(year ? { year } : {}),
    ...(Number.isFinite(durationValue) && durationValue >= 0 ? { duration: durationValue } : {}),
    ...(language ? { language } : {}),
    ...(Number.isFinite(playCountValue) && playCountValue >= 0 ? { playCount: playCountValue } : {}),
    album: normalizeAlbum(source.album),
    artists: normalizeArtists(source.artists),
    primaryArtists: primaryArtists ?? "",
    image: normalizeImageOptions(source.image),
    ...(url ? { url } : {}),
    downloadUrl: normalizeDownloads(source.downloadUrl),
    ...(typeof source.hasLyrics === "boolean" ? { hasLyrics: source.hasLyrics } : {}),
  };
}

export function normalizeSearchResponse(value: unknown): SearchResults {
  if (!isRecord(value)) return { success: false, total: 0, results: [] };
  const data = isRecord(value.data) ? value.data : null;
  if (!data || !Array.isArray(data.results)) {
    return { success: false, total: 0, results: [] };
  }

  const results = data.results.map((song, index) => normalizeSong(song, index));
  const totalValue = Number(data.total);
  const total = Number.isFinite(totalValue) && totalValue >= 0 ? totalValue : results.length;
  return { success: value.success !== false, total, results };
}

export function getArtwork(song: Pick<Song, "image"> | null | undefined, preferred = "500x500"): string | null {
  if (!song || !Array.isArray(song.image) || song.image.length === 0) return null;
  const exact = song.image.find((entry) => entry.quality === preferred && entry.url);
  if (exact) return exact.url;
  const targetSize = Number(preferred.match(/\d+/)?.[0] ?? 500);
  const sorted = [...song.image].filter((entry) => entry.url).sort((a, b) => {
    const sizeA = Number(a.quality?.match(/\d+/)?.[0] ?? 0);
    const sizeB = Number(b.quality?.match(/\d+/)?.[0] ?? 0);
    return Math.abs(sizeA - targetSize) - Math.abs(sizeB - targetSize);
  });
  return sorted[0]?.url ?? null;
}

function qualityNumber(quality?: string): number | null {
  const match = quality?.match(/(\d+(?:\.\d+)?)/);
  if (!match) return null;
  const value = Number(match[1]);
  return Number.isFinite(value) ? value : null;
}

export function getStreamChoice(
  song: Pick<Song, "downloadUrl"> | null | undefined,
  preferred = "320kbps",
): StreamChoice | null {
  const options = song?.downloadUrl?.filter((option) => Boolean(option.url)) ?? [];
  if (options.length === 0) return null;

  const exact = options.find((option) => option.quality?.toLowerCase() === preferred.toLowerCase());
  if (exact) return { url: exact.url, quality: exact.quality ?? preferred, exact: true };

  const requestedNumber = qualityNumber(preferred);
  if (requestedNumber === null) {
    const fallback = options[0];
    return { url: fallback.url, quality: fallback.quality ?? "Unknown", exact: false };
  }

  const ranked = options
    .map((option, index) => ({ option, index, number: qualityNumber(option.quality) }))
    .filter((entry): entry is { option: DownloadOption; index: number; number: number } => entry.number !== null)
    .sort((a, b) => a.number - b.number || a.index - b.index);
  if (ranked.length === 0) {
    const fallback = options[0];
    return { url: fallback.url, quality: fallback.quality ?? "Unknown", exact: false };
  }

  const lowerOrEqual = ranked.filter((entry) => entry.number <= requestedNumber);
  const selected = lowerOrEqual[lowerOrEqual.length - 1] ?? ranked[0];
  return { url: selected.option.url, quality: selected.option.quality ?? "Unknown", exact: false };
}

export function getArtistLabel(song: Pick<Song, "primaryArtists" | "artists">): string {
  return song.primaryArtists || song.artists.map((artist) => artist.name).filter(Boolean).join(", ") || "Unknown artist";
}

export function formatDuration(seconds?: number): string {
  if (typeof seconds !== "number" || !Number.isFinite(seconds) || seconds < 0) return "—";
  const minutes = Math.floor(seconds / 60);
  const remaining = Math.floor(seconds % 60);
  return `${minutes}:${String(remaining).padStart(2, "0")}`;
}

export function formatPlayCount(count?: number): string | null {
  if (typeof count !== "number" || !Number.isFinite(count) || count < 0) return null;
  return new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(count);
}

export function emptyLibrary(): SavedLibrary {
  return { favorites: [], playlists: [], history: [] };
}

export function normalizeSavedLibrary(value: unknown): SavedLibrary {
  if (!isRecord(value)) return emptyLibrary();
  const normalizeSongList = (list: unknown, max: number) => {
    if (!Array.isArray(list)) return [];
    const seen = new Set<string>();
    const songs: Song[] = [];
    list.forEach((entry, index) => {
      const song = normalizeSong(entry, index);
      if (!seen.has(song.id)) {
        seen.add(song.id);
        songs.push(song);
      }
    });
    return songs.slice(0, max);
  };

  const playlists: Playlist[] = Array.isArray(value.playlists)
    ? value.playlists.flatMap((entry, index) => {
        if (!isRecord(entry)) return [];
        const name = nonEmptyString(entry.name);
        if (!name) return [];
        const id = nonEmptyString(entry.id) ?? `saved-playlist-${index}`;
        const createdAt = Number(entry.createdAt);
        return [{
          id,
          name,
          songs: normalizeSongList(entry.songs, 500),
          createdAt: Number.isFinite(createdAt) ? createdAt : 0,
        }];
      })
    : [];

  return {
    favorites: normalizeSongList(value.favorites, 500),
    playlists: playlists.slice(0, 100),
    history: normalizeSongList(value.history, 30),
  };
}
