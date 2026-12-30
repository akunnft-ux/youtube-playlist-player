# YouTube Playlist Player

A purely static **HTML + CSS + JavaScript** web app for creating and playing YouTube video playlists. No backend, no API key, no build step. Ideal for **GitHub Pages** hosting.

## Features

- Create, rename, and delete multiple playlists
- Add videos by pasting YouTube URLs (multiple URLs per line supported)
- Supports `youtube.com/watch?v=`, `youtu.be/`, `/embed/`, `/shorts/`
- Detects duplicate `videoId` within a playlist
- Titles & thumbnails fetched automatically via YouTube oEmbed (no API key), with fallback
- Auto-play next video; play/pause, next/prev, shuffle, repeat (off/all/one) controls
- Reorder videos with ▲/▼ buttons
- Edit video title & notes; search videos
- Auto-save to `localStorage` + JSON export/import
- Responsive desktop/tablet/mobile, dark theme, accessible

## How to Run

### Local development

```bash
cd youtube-playlist-player
python3 -m http.server 8080
```

Open `http://localhost:8080`.

> Opening `index.html` via `file://` still works for managing playlists, but YouTube may reject
> embeds with **error 153** because the `Referer` header is not sent. Use a local server or
> GitHub Pages for playback.

### Deploy to GitHub Pages

1. Push this folder to a GitHub repository (e.g. `youtube-playlist-player`).
2. Open **Settings → Pages → Build and deployment**.
3. Source: **Deploy from a branch** → select `main` and `/ (root)` → Save.
4. Open `https://<username>.github.io/<repo-name>/`.

Make sure asset URLs in `index.html` are **relative** (`./styles/...`, `./js/...`) — they already are.
A `.nojekyll` file is included so GitHub Pages does not process files with special prefixes.

## Structure

```
youtube-playlist-player/
├── index.html
├── .nojekyll
├── styles/
│   ├── base.css          # design tokens & reset
│   ├── layout.css        # 3-breakpoint grid
│   └── components.css    # buttons, rows, toasts, dialogs, states
├── js/
│   ├── store.js          # AppState, validation, localStorage, import/export, event bus
│   ├── youtube-url.js    # parse & normalize URL → videoId
│   ├── playlists.js      # playlist/video CRUD, dedup, ordering
│   ├── metadata.js       # oEmbed adapter + cache + fallback
│   ├── player.js         # IFrame API adapter + playback state machine
│   ├── ui.js             # DOM rendering & event binding (visual only)
│   └── main.js           # composition root
└── docs/
    ├── discovery.md
    ├── prd.md
    ├── architecture.md
    └── ui-design.md
```

## Architecture Overview

- Single source of truth: `YTPP.store` (`AppState` in localStorage under key `ytpp.state.v1`).
- All mutations go through `playlists` → `store.commit()` → debounced save (300 ms).
- `ui.js` never writes state/localStorage; `player.js` never modifies playlists.
- Modules load as **ordered classic scripts** (IIFE namespace `YTPP`), not ES modules, to avoid `file://` CORS issues.
- The player is created once; switching videos uses `loadVideoById` (IFrame API docs verified via context7).

## Key Decisions

See `docs/architecture.md` ADR-001…ADR-009. In short: vanilla stack as requested, `localStorage` as the "database", keyless oEmbed, `youtube-nocookie.com` embed host, GitHub Pages for production.

## Storage & Privacy

- Data is stored on the GitHub Pages origin (`<username>.github.io`). Keys are prefixed `ytpp.*` to avoid collisions with other project sites on the same account.
- No accounts, telemetry, cookies, or API keys.
- To move between devices: **Download JSON** → transfer the file → **Load JSON**.

## Manual Smoke Test

1. Create a playlist; refresh the page → playlist persists.
2. Paste 3 valid URLs + 1 invalid URL → 3 videos added, 1 error shown.
3. Paste one of the URLs again → duplicate skipped.
4. Play a video → click another video link → switches; wait for end → auto-next.
5. Enable shuffle & repeat → indicators change and persist after refresh.
6. Export JSON → clear all data → import file → data restored.
7. Test widths 360 px, 768 px, 1440 px → no horizontal scrolling.

## Limitations

- Metadata unavailable for private/deleted videos (fallback: `videoId`).
- Videos that disallow embedding (errors 101/150) cannot be played in the app; an "Open on YouTube" button is provided.
- No import from a YouTube playlist URL (future feature).
- `localStorage` ~5 MB; export JSON periodically.
