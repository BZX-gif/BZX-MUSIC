import { describe, expect, it } from "vitest";
import {
  formatDuration,
  getArtwork,
  getStreamChoice,
  normalizeSavedLibrary,
  normalizeSearchResponse,
} from "./music";

const sampleSong = {
  id: "track-1",
  name: "Moonlight",
  image: [
    { quality: "50x50", url: "https://img.example/50.jpg" },
    { quality: "500x500", url: "https://img.example/500.jpg" },
  ],
  downloadUrl: [
    { quality: "96kbps", url: "https://audio.example/96.mp4" },
    { quality: "160kbps", url: "https://audio.example/160.mp4" },
  ],
};

describe("search response normalization", () => {
  it("reads results and tolerates optional provider fields", () => {
    const response = normalizeSearchResponse({
      success: true,
      data: { total: 1, results: [sampleSong, { name: "No metadata" }] },
    });

    expect(response.success).toBe(true);
    expect(response.total).toBe(1);
    expect(response.results[0]).toMatchObject({
      id: "track-1",
      name: "Moonlight",
      album: null,
      primaryArtists: "",
      artists: [],
    });
    expect(response.results[1].downloadUrl).toEqual([]);
    expect(normalizeSearchResponse({ data: {} })).toEqual({ success: false, total: 0, results: [] });
  });

  it("uses the requested artwork size and nearest available fallback", () => {
    expect(getArtwork({ image: sampleSong.image }, "500x500")).toBe("https://img.example/500.jpg");
    expect(getArtwork({ image: sampleSong.image }, "150x150")).toBe("https://img.example/50.jpg");
    expect(getArtwork({ image: [] })).toBeNull();
  });

  it("chooses the exact stream quality or the nearest safe fallback", () => {
    expect(getStreamChoice({ downloadUrl: sampleSong.downloadUrl }, "160kbps")).toEqual({
      url: "https://audio.example/160.mp4",
      quality: "160kbps",
      exact: true,
    });
    expect(getStreamChoice({ downloadUrl: sampleSong.downloadUrl }, "320kbps")).toEqual({
      url: "https://audio.example/160.mp4",
      quality: "160kbps",
      exact: false,
    });
    expect(getStreamChoice({ downloadUrl: [] }, "320kbps")).toBeNull();
  });

  it("keeps saved collections safe and formats track length", () => {
    const library = normalizeSavedLibrary({ favorites: [sampleSong], playlists: [{ name: "Night drive", songs: [sampleSong] }] });
    expect(library.favorites).toHaveLength(1);
    expect(library.playlists[0].name).toBe("Night drive");
    expect(library.history).toEqual([]);
    expect(formatDuration(315)).toBe("5:15");
    expect(formatDuration(undefined)).toBe("—");
  });
});
