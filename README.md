# Morrow — personal music player

A responsive Next.js music player backed by Saaz song search. Search is proxied through a same-origin Next.js route, while audio and artwork are streamed directly from the URLs returned by Saaz. Favorites, playlists, and listening history stay in this browser's `localStorage`; audio files are never downloaded or stored by the app.

## Requirements

- Node.js 20.9 or newer
- npm

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Search for a song, artist, or album. The app calls the verified Saaz endpoint through `/api/search`; it does not call unverified album, artist, lyrics, or recommendation endpoints.

## Tests and production build

```bash
npm test
npm run build
npm start
```

The search route's exact upstream URL construction is tested against a mocked provider response, and the response/stream helpers have automated tests. This sandbox could not make live requests to Saaz or its audio CDN, so verify live search and seek/range behavior in the deployment environment. Provider availability and playback can vary by track, browser, and region; the player surfaces unavailable stream qualities and playback errors.

## Deploy to Vercel

1. Import this repository into Vercel (or run `npx vercel` from the project directory).
2. Keep the framework preset as **Next.js** and the build command as `npm run build` (the default is also fine).
3. No environment variables, API keys, or database are required for version one.
4. Deploy. The `/api/search` route runs server-side and proxies to `https://saaz-next.vercel.app/api/search/songs`; audio and artwork URLs are used directly in the browser.

If the provider changes its verified search contract or blocks a particular stream, update the integration only after inspecting the new provider behavior. User libraries are device-local and can be cleared by removing this site's local storage.
