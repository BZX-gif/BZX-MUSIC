import { NextResponse } from "next/server";

const SEARCH_ORIGIN = "https://saaz-next.vercel.app";
const DEFAULT_LIMIT = 40;
const MAX_LIMIT = 40;
const MAX_QUERY_LENGTH = 180;

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(request: Request) {
  const incomingUrl = new URL(request.url);
  const query = (incomingUrl.searchParams.get("q") ?? "").trim();
  const pageValue = Number(incomingUrl.searchParams.get("page") ?? 1);
  const limitValue = Number(incomingUrl.searchParams.get("limit") ?? DEFAULT_LIMIT);

  if (!query) {
    return NextResponse.json({ error: "Enter a song, artist, or album to search." }, { status: 400 });
  }
  if (query.length > MAX_QUERY_LENGTH) {
    return NextResponse.json({ error: `Search terms must be ${MAX_QUERY_LENGTH} characters or fewer.` }, { status: 400 });
  }

  const page = Number.isFinite(pageValue) && pageValue >= 1 ? Math.floor(pageValue) : 1;
  const limit = Number.isFinite(limitValue) && limitValue >= 1
    ? Math.min(Math.floor(limitValue), MAX_LIMIT)
    : DEFAULT_LIMIT;
  const upstreamUrl = new URL("/api/search/songs", SEARCH_ORIGIN);
  upstreamUrl.searchParams.set("q", query);
  upstreamUrl.searchParams.set("page", String(page));
  upstreamUrl.searchParams.set("limit", String(limit));

  try {
    const upstream = await fetch(upstreamUrl, {
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });

    if (!upstream.ok) {
      return NextResponse.json(
        { error: "The music search service could not complete your request. Please try again." },
        { status: 502, headers: { "Cache-Control": "no-store" } },
      );
    }

    const payload: unknown = await upstream.json();
    if (!payload || typeof payload !== "object") {
      return NextResponse.json(
        { error: "The music search service returned an unexpected response." },
        { status: 502, headers: { "Cache-Control": "no-store" } },
      );
    }

    return NextResponse.json(payload, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json(
      { error: "Search is temporarily unavailable. Check your connection and try again." },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
