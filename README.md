# Aura v2.1 — Music & Video Player (PWA)

Developed by **Mohannad Gamal**.

A polished, Android-inspired Progressive Web App (PWA) for local music and video playback featuring a neon eighth-note identity, **6 curated modern themes**, 10-band equalizer, OPUS support, video player, playlists, Arabic RTL, and offline caching.

Built with **React 19**, **TypeScript**, **Tailwind CSS v4**, **Vite 6**, **Lucide Icons**, **IndexedDB**, **Web Audio API**, and **Media Session API**.

---

## Features

- **6 Curated Modern Themes + Appearance Studio**:
  - **Neon Pulse**, **Frosted Glass**, **Obsidian Gold**, **Aurora Mesh**, **Nordic Paper**, and **Cyber Sunset**
  - Base mode overrides: **Dark**, **Light**, **AMOLED (`#000000`)**, and **Auto**
  - Custom accent picker, dynamic album artwork colors, artwork shapes, animation intensity, 3 navigation layouts (`Pill`, `Docked`, `Compact`), font scale, and English / Arabic (`RTL`) language switch.
- **Modular Android Settings** (8 dedicated sections): Appearance & Themes, Audio & Equalizer, Video & Playback, Lyrics & Translation, Library/Folders & Storage, Online & Streaming, App & Install (PWA), and About & Developer (**Mohannad Gamal**).
- **Android Home & Libraries**: Xiaomi Music-inspired `Listen` home screen with 4×2 shortcut grid, underline library tabs, compact empty states, and persistent linked-folder auto-scan.
- **6 Full-Screen Music Player Styles**: **Aura Signature**, Minimalist, Large Artwork, Modern Gradient, Vinyl Record, and AMOLED Black.
- **Music Library & File Scanner**:
  - Import multiple audio/video files or whole folders via **File System Access API** (`showDirectoryPicker`) with `<input webkitdirectory>` Android fallback.
  - Zero-dependency binary metadata parser extracting title, artist, album, genre, year, track number, lyrics (`USLT` / `LYRICS`), duration, and embedded cover artwork (`ID3v2 APIC`, `FLAC PICTURE`, `OGG/OPUS METADATA_BLOCK_PICTURE`, `MP4/M4A covr`).
  - SHA-256 content-slice **duplicate detection** & one-tap cleanup.
  - Browse by **Songs, Albums, Artists, Folders, Genres, Duplicates** with multi-field sorting and instant filtering.
  - Manual metadata & lyrics editor.
  - Optional **IndexedDB offline copy caching** (<150 MB per file) with live storage quota meter.
- **6 Distinct Full-Screen Music Player Styles**:
  1. **Aura Signature** (Xiaomi-inspired frosted glow & pill controls)
  2. **Minimalist**
  3. **Large Artwork**
  4. **Modern Gradient** (dynamic mesh extracted from cover art)
  5. **Vinyl Record** (spinning grooved disc + animated tonearm)
  6. **AMOLED Black** (true `#000000` canvas + luminous progress ring)
- **Player Controls**: Play/Pause, Prev/Next, Seek bar with elapsed/remaining, Shuffle, Repeat (`Off` / `All` / `One`), Favorite, Queue manager, Playback speed (`0.75x–2x`), Sleep timer (`5–60m` or end of track), Audio output selector (`setSinkId` where supported), Lyrics tab, **Media Session API** lock-screen & Android notification controls.
- **10-Band Equalizer & Sound FX**: `31Hz`–`16kHz` bands, 8 presets (`Flat`, `Rock`, `Pop`, `Jazz`, `Classical`, `Electronic`, `Hip-Hop`, `Custom`), Bass Boost, Stereo Haas Virtualizer, Independent Volume, L/R Balance, and Dynamic Normalization (`DynamicsCompressorNode` approximation of ReplayGain), with clear toggle separating pure native playback from Web Audio API processing.
- **Video Library & Player**: MP4, WebM, MKV, MOV, AVI, 3GP, M4V, OGV support (browser-codec-dependent), real offscreen canvas thumbnails, **SRT/VTT subtitle import & styled overlay**, playback speed (`0.5x–2x`), audio track selection (where exposed by browser), vertical drag gestures (brightness filter overlay on left, volume on right), double-tap seek, screen lock, Picture-in-Picture, landscape orientation lock, resume playback, and hide/unhide videos.
- **Playlists & Organization**: 6 Smart Playlists (`Favorites`, `Most Played`, `Recently Added`, `Recently Played`, `OPUS & Lossless`, `Fresh Finds`), unlimited custom playlists, drag-and-drop track reordering, JSON export/import.
- **Global Search**: Instant search across songs, artists, albums, playlists, videos, filenames, and folders with filters, suggestions, and recent searches.
- **Real PWA**: `manifest.webmanifest`, custom SVG & PNG icons (192, 512, maskable 512), offline app-shell Service Worker (`sw.js`), standalone display mode, session restore, and JSON backup/restore.

---

## Honest Browser & Android Limitations

1. **Silent Storage Scanning**: Web browsers cannot silently scan the entire Android filesystem for privacy reasons. Use **Select Folder** (File System Access API or Android fallback) or **Select Audio/Video Files** to grant access.
2. **Codec Support**: Native playback depends on the browser's decoders. `MP3`, `OPUS` (Chrome/Android/Firefox), `OGG`, `FLAC`, `WAV`, `AAC`, `M4A`, `MP4`, and `WebM` work best. When native `<audio>` fails on `.opus`/`.ogg`, Aura automatically falls back to `AudioContext.decodeAudioData()`. Proprietary formats (`WMA`, `APE`, `AMR`, `MIDI`, some `AVI`/`MKV`) are honestly flagged in the live codec matrix inside Settings.
3. **Hardware Brightness & Background Audio**: Browser gesture brightness adjusts a smooth CSS filter overlay (web apps cannot change OS screen brightness). Background audio and lock-screen controls depend on the mobile browser honoring the Media Session API.
4. **Offline Copies**: Browsers do not retain persistent file handles across restarts on every Android browser. Enabling **Save Offline Copy in IndexedDB** stores copies of files under 150 MB so they keep playing offline after reopening the PWA.

---

## Run Locally

> **Environment Note**: If Node.js is not installed globally on your machine, install Node.js LTS from https://nodejs.org/ and run:

```bash
cd "auralis-player"
npm install
npm run dev      # development server on http://localhost:5173
npm run build    # type-check + production bundle in dist/
npm run preview  # serve production PWA build on http://localhost:4173
```

## Optional: Package as Native Android APK / AAB (Capacitor)

A ready-to-use `capacitor.config.ts` is included (`appId: com.mohannadgamal.aura`, `webDir: dist`). To wrap Aura in Android Studio:

```bash
npm install -D @capacitor/cli
npm install @capacitor/core @capacitor/android
npm run build
npx cap add android
npx cap sync android
npx cap open android
```

From Android Studio, choose **Build → Build Bundle(s) / APK(s) → Build APK(s)** (or **Signed Bundle / APK** for Play Store `.aab`).

To test on an Android phone over your local network, serve over HTTPS (required by browsers for Service Workers and install prompts outside `localhost`), or deploy the `dist/` folder to any static HTTPS host.
