import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("GET /api/search", () => {
  it("proxies the query, page, and limit to the verified Saaz songs search endpoint", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      Response.json({ success: true, data: { total: 1, results: [{ id: "s1", name: "Test" }] } }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const response = await GET(new Request("http://local.test/api/search?q=rock%20%26%20roll&page=3&limit=40"));
    const body = await response.json();
    const upstreamUrl = new URL(fetchMock.mock.calls[0][0] as URL);

    expect(response.status).toBe(200);
    expect(body.data.results[0].name).toBe("Test");
    expect(upstreamUrl.origin).toBe("https://saaz-next.vercel.app");
    expect(upstreamUrl.pathname).toBe("/api/search/songs");
    expect(upstreamUrl.searchParams.get("q")).toBe("rock & roll");
    expect(upstreamUrl.searchParams.get("page")).toBe("3");
    expect(upstreamUrl.searchParams.get("limit")).toBe("40");
  });

  it("rejects blank searches before calling the provider", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const response = await GET(new Request("http://local.test/api/search?q=%20%20"));
    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns a safe gateway error when Saaz is unavailable", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network down")));
    const response = await GET(new Request("http://local.test/api/search?q=ambient"));
    const body = await response.json();

    expect(response.status).toBe(502);
    expect(body.error).toContain("temporarily unavailable");
  });
});
