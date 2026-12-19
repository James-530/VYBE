# AGENTS.md — VYBE Development Handbook

This file is the working guide for AI agents and developers contributing to VYBE. It describes the real, current implementation. When this file and the code disagree, verify against the source and update the code or this document — do not assume.

> Note: `CLAUDE.md`, `README.md`, and `.claude/skills/impeccable/DESIGN.md` contain older or template-era details. Treat `src/` and `src/index.css` as the source of truth.

---

## 1. Project Identity

**VYBE** is a personal, Android-first music player.

Core principles:

- Android-first application (portrait, touch-first, fullscreen immersive).
- Offline-first: the library, playlists, favorites, history, and playback all work with no internet.
- No advertisements, no accounts, no backend, no telemetry.
- Music is discovered from the device (Android MediaStore) and played locally.
- Prioritize reliability, usability, and visual consistency over feature count.

Design direction combines two ideas:

- **Vibe:** music, atmosphere, rhythm, immersive listening.
- **Vibe coding:** technical interfaces, computers, software tools, subtle developer-inspired details (monospace labels, frequency/timecode styling, signal grids, equalizer bars).

VYBE should feel like a polished music player with a distinctive technical identity — **not** a generic developer dashboard.

---

## 2. Technology Stack (verified)

### Web / UI

| Area | Technology | Version (`package.json`) |
| --- | --- | --- |
| UI library | React + React DOM | `^19.3.1` |
| Language | Plain JavaScript / JSX, ES modules (`"type": "module"`) | — |
| Build tool | Vite | `^8.4.0` |
| React plugin | `@vitejs/plugin-react` | `^6.3.0` |
| Styling | Tailwind CSS v4 via `@tailwindcss/vite` | `^4.3.5` |
| Icons | `lucide-react` (used in `MiniPlayer.jsx`, `NowPlayingPage.jsx`) plus inline SVG icons | `^1.91.0` |
| Metadata parsing | `music-metadata` (`parseBlob`) | `^13.2.2` |
| Linting | ESLint 10 flat config (`@eslint/js`, `react-hooks`, `react-refresh`, `globals`) | `^10.15.0` |

No TypeScript. No React Router. No state management library. No CSS framework other than Tailwind v4.

### Mobile / Native

| Area | Technology |
| --- | --- |
| Native wrapper | Capacitor (`@capacitor/core`, `@capacitor/android`, `@capacitor/cli`) `^9.1.1` |
| Filesystem plugin | `@capacitor/filesystem` `^9.0.0` (installed; native playback/scanning uses custom plugins) |
| Native plugins | Java: `AudioPickerPlugin`, `MediaSessionPlugin`, `SharePlugin` |
| Android SDK | `minSdkVersion 26`, `compileSdkVersion 37`, `targetSdkVersion 37` (`android/variables.gradle`) |
| Native media | `androidx.media:media:1.7.0` (`MediaSessionCompat`, `NotificationCompat.MediaStyle`, custom `RemoteViews`) |
| App ID / name | `com.james530.musicapp` / `VYBE` (`capacitor.config.json`) |

### Storage & Playback

- **IndexedDB** (`vybe-db`, version 3) for tracks, playlists, and history.
- **`localStorage`** for a few small settings (`vybe-shuffleDefault`, `vybe-repeatMode`, `vybe-fontSize`).
- **HTMLAudioElement** (`new Audio()` in `PlayerContext`) for all playback. Native code does not play audio; it only provides discovery, file reading, media session/notification, and sharing.
- No backend, no network calls for core features.

### Scripts

```bash
npm run dev      # Vite dev server
npm run build    # Production build into dist/
npm run lint     # ESLint
npm run preview  # Preview production build
```

There is currently **no test script** in `package.json`. Android Gradle builds live under `android/` and are not scripted in `package.json`. Do not run Gradle/build commands unless the task requires it.

---

## 3. Architecture

### 3.1 Entry point and shell

- `index.html` loads `src/main.jsx`; viewport uses `viewport-fit=cover` for safe areas.
- `src/main.jsx` renders `<App />` in `<StrictMode>` into `#root`.
- `src/App.jsx`:
  - Wraps the app in providers, outermost first: `PlayerProvider` → `PlaylistsProvider` → `FavoritesProvider` → `SelectionProvider`.
  - `PlayerProvider` sits above the page switch so playback survives navigation.
  - `AppShell` owns navigation state:
    - `activeTab`: `home | library | playlists | settings`
    - `selectedPlaylistId`: opens `PlaylistDetailPage` instead of the tab page
    - `settingsSection` + `activeTab === 'settings'`: opens one of `appearance | storage | playback | privacy`
    - `showNowPlaying`: renders `NowPlayingPage` fullscreen instead of the shell
    - `toastMessage`: renders `Toast`
  - There is **no router**. Pages are selected through the `PAGES` map and remounted using a `key` (`lastTab`) to replay CSS entrance animations.
  - `handleTabChange` resets playlist detail, settings section, Now Playing, and selection mode.
  - `MiniPlayer` and `BottomNav` are rendered outside `<main>`; `ScrollToTop` is hidden on Now Playing.
  - Layout pattern: outer `div` is `flex h-dvh flex-col bg-night`; page content scrolls inside `<main className="pb-shell min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto">`; inner wrapper uses `page-enter min-h-full` plus `pb-20` (mini-player visible) or `pb-12`.

### 3.2 Directory map

```text
src/
  main.jsx                  React bootstrap
  App.jsx                   Providers, shell, manual navigation
  index.css                 Tailwind theme tokens, global CSS, animations
  components/
    Header.jsx              Logo + page title + subtitle
    BottomNav.jsx           Fixed bottom tab bar (Home, Library, Playlists, Settings)
    MiniPlayer.jsx          Fixed compact player above BottomNav
    TrackRow.jsx            Numbered row for Top tracks (Home)
    AlbumCard.jsx           Square cover + title/artist (+ track count)
    Skeleton.jsx            Shimmer/pulse skeleton primitives & layouts
    Toast.jsx               Auto-dismiss toast (2s)
    ScrollToTop.jsx         Floating scroll-to-top button
    FastScroller.jsx        A–Z index strip for title-sorted library lists
  pages/
    HomePage.jsx            Recently played + Top tracks
    LibraryPage.jsx         Songs / Favorites / Artists / Albums, discovery, search, sort, selection, menus
    ArtistListPage.jsx      Artist list → TrackListPage
    AlbumListPage.jsx       Album grid → TrackListPage
    TrackListPage.jsx       Track list for an artist/album, with selection & actions
    PlaylistsPage.jsx       Playlist list, create/rename/delete
    PlaylistDetailPage.jsx  Playlist tracks, play/remove/reorder? (play/remove/selection)
    NowPlayingPage.jsx      Fullscreen immersive player
    SettingsPage.jsx        Settings menu
    AppearanceSettingsPage.jsx
    StorageSettingsPage.jsx
    PlaybackSettingsPage.jsx
    PrivacySettingsPage.jsx
  lib/
    PlayerContext.jsx       Playback engine + queue + media session sync
    db.js                   IndexedDB `tracks` and `history` helpers
    playlists.js            IndexedDB `playlists` helpers
    library.js              Sorting, filtering, artist/album grouping
    metadata.js             Metadata extraction, corrections, format sniffing, MIME helpers
    usePlaylists.jsx        PlaylistsProvider + usePlaylistsContext
    useFavorites.jsx        FavoritesProvider + useFavoritesContext
    useSelection.jsx        SelectionProvider + useSelection (multi-select & bulk ops)
    library.test.js         Standalone Node assertions (see Known Pitfalls)
  plugins/
    AudioPicker.js          JS wrapper for native AudioPicker plugin (+ web fallbacks)
    MediaSession.js         JS wrapper for native MediaSession plugin
    Share.js                JS wrapper for native Share plugin (currently not imported)
  assets/                   logo.png (used by Header), hero.png, react.svg, vite.svg
android/                    Capacitor Android project (Java plugins, service, manifest)
docs/superpowers/           Historical design specs and implementation plans
public/                     favicon.svg, icons.svg
```

Path aliases are not used; imports are relative (`../lib/...`, `./components/...`). Keep this convention.

### 3.3 Music library and MediaStore discovery

- `LibraryPage.jsx` is the library owner.
  - On mount it calls `listTracks()` from `src/lib/db.js`.
  - It runs `correctTracks(loadedTracks)` from `metadata.js` to clean existing metadata (fixes missing artists from `"Artist - Title"` titles, strips promo suffixes, normalizes legacy fallbacks to `Unsorted` / `Singles`). Corrections are metadata-only and saved via `updateTracks`.
  - Device discovery runs on mount and whenever the document becomes visible again (`visibilitychange`):
    1. `discoverAudioFiles()` → native `AudioPickerPlugin.discoverAudioFiles()`.
    2. On Android it requests `READ_MEDIA_AUDIO` (API 33+) or `READ_EXTERNAL_STORAGE` and queries `MediaStore.Audio.Media` where `IS_MUSIC != 0`.
    3. Each returned item is converted with `trackFromMediaStore(item)` into a library track with `id: "mediastore-<id>"`, `sourceUri: "content://..."`, no `blob`, and `addedAt: Date.now()`.
    4. Duplicates are skipped using `isDuplicate(track, existing)` — matches `sourceName + size + sourceLastModified`.
    5. New tracks are persisted with `addTrack` and the UI refreshes with `listTracks()`.
  - Permission denied states set `needsPermission` / status messages; `openAppSettings()` opens Android app settings (see Known Pitfalls).
- **Track record shapes**:
  - Picked/local blob track (legacy path via `readTrackFromFile`): `id` (UUID), `title`, `artist`, `album`, `duration` (seconds), `mimeType`, `size`, `sourceName`, `sourceLastModified`, `addedAt` (ISO string), `blob`.
  - MediaStore track: `id`, `title`, `artist`, `album`, `duration` (seconds), `mimeType`, `size`, `sourceName`, `sourceLastModified` (ms), `sourceUri`, `addedAt` (epoch number, no `blob`).
  - Favorites are stored as a boolean `favorite` field on the track record.
  - `library.js` sort code handles both ISO-string and epoch-number `addedAt`.
- **Library UI** (`LibraryPage.jsx`):
  - Sub-tabs: `songs`, `favorites`, `artists`, `albums` (`ArtistListPage`, `AlbumListPage` embedded with `showHeader={false}`).
  - Search filters title/artist/album (`filterTracks`), sort uses `SORT_OPTIONS`: `title-asc`, `title-desc`, `recent` (default `recent`).
  - `FastScroller` appears for title sorts.
  - Track context menu, long-press multi-select, bulk delete, bulk favorite, add to playlist, playlist picker modal.
  - Dropdown menus are rendered `fixed` and repositioned with `getBoundingClientRect()` against viewport bounds (see existing pattern in `LibraryPage.jsx`, `PlaylistsPage.jsx`, `TrackListPage.jsx`, `PlaylistDetailPage.jsx`).
  - Pages show a 300ms skeleton on open (`ready` timer) consistent with the rest of the app.

### 3.4 PlayerContext and playback lifecycle (`src/lib/PlayerContext.jsx`)

Single provider owning one `new Audio()` instance (created in a mount effect) and one Blob URL at a time (`urlRef`; previous revoked on every new track; revoked on unmount).

Context value (`usePlayer()`):

- State: `queue`, `currentIndex`, `isPlaying`, `currentTime`, `duration`, `playError`, `isShuffled`, `repeatMode`, `isMiniPlayerVisible`.
- Actions: `playTracks(tracks, startIndex)`, `togglePlay()`, `next()`, `previous()`, `seek(seconds)`, `toggleShuffle()`, `toggleRepeat()`, `setRepeatMode(value)`, `getNextTrackIndex()`.

Playback flow:

1. `playTracks(list, index)` replaces the queue, sets `currentIndex`, and calls `loadAndPlay(track)`.
2. `loadAndPlay(track)`:
   - Validates track has identifying info.
   - If `track.blob` exists → `playBlob(blob)`.
   - Otherwise uses `track.sourceUri || track.uri` → `readAudioUri(uri)` (native plugin reads the content URI and returns Base64; JS converts to Blob) → `playBlob(blob)`.
   - On failure sets `playError` (`"Couldn't play this track"` shown in MiniPlayer).
3. `playBlob(rawBlob)`:
   - `sniffAudioFormat(blob)` detects real container from magic bytes; relabels `audio/mp4` if needed and uses `video/webm` for WebM (Chrome/Android audio element reliability).
   - Pauses current audio (sets `pendingPlayRef` so `pause` event does not flip `isPlaying`), revokes old Blob URL, creates a new one, sets `audio.src`.
   - Waits for `loadeddata` or `error` (5s timeout fallback), then `await audio.play()`. `AbortError` is ignored as an expected track-switch race.
4. Audio element listeners (registered once): `play`, `pause`, `timeupdate`, `loadedmetadata`, `ended`, `error`.
   - `timeupdate` updates `currentTime` and increments play count once per track when `currentTime >= min(30s, 90% duration)`.
   - `ended` increments play count if not already done and calls `next()` unless `pendingPlayRef` is set.
   - `loadedmetadata` updates real `duration`.
5. `next()` / `previous()` / `seek()` are stored in refs (`nextRef`, `previousRef`, `seekRef`) so long-lived listener effects do not re-register. `positionRef` mirrors `{ queue, currentIndex }`.
   - `next()`: repeat `one` → same track; shuffle → random different index; repeat `all` → wraps; repeat `off` → stops (`-1`) at end.
   - `previous()`: restarts current track if `currentTime > 3s`, otherwise previous index with wrap.
6. History/play counts: on `currentIndex` change, `addTrackToHistory(track)` writes/updates the `history` store (max 50 unique entries, newest first). Play counts stored on history entries.
7. Shuffle/repeat persisted in `localStorage` (`vybe-shuffleDefault`, `vybe-repeatMode`) and synced on the `storage` event. Defaults: shuffle off, repeat `off`.

### 3.5 IndexedDB stores and operations

Database `vybe-db` (version 3), opened per operation via `openDb()` in `src/lib/db.js` (helpers close the DB in `finally`).

| Store | keyPath | Indexes | Fields |
| --- | --- | --- | --- |
| `tracks` | `id` | `addedAt` | Track metadata + `blob` or `sourceUri`, optional `favorite` |
| `playlists` | `id` | `createdAt` | `id`, `name`, `createdAt` (ISO), `trackIds` (ordered array) |
| `history` | `trackId` | — | `trackId`, `title`, `artist`, `lastPlayed`, `playCount`, `blob`, `duration`, `sourceUri`, `sourceName` |

`db.js` functions: `openDb`, `addTrack`, `listTracks` (all tracks, newest first by `addedAt`), `updateTracks`, `deleteTrack`, `listHistory`, `clearHistory`, `isDuplicate`, `findDuplicateTrackIds`, `removeDuplicateTracks`, `incrementPlayCount`, `addTrackToHistory`.

`playlists.js` functions: `createPlaylist`, `listPlaylists`, `getPlaylist`, `renamePlaylist`, `deletePlaylist`, `addTrackToPlaylist`, `removeTrackFromPlaylist`, `deleteAllPlaylists`.

Important: `listTracks()` returns full records including audio blobs. Do not call it in hot render loops; pages load it once on mount.

### 3.6 Playlists and favorites

- `PlaylistsProvider` (`src/lib/usePlaylists.jsx`) loads playlists once on mount and exposes `{ playlists, loaded, create, rename, delete, addTrack, removeTrack, getById, refresh }` via `usePlaylistsContext()`. UI updates local context state after successful DB writes.
- `FavoritesProvider` (`src/lib/useFavorites.jsx`) loads all tracks on mount, derives `favoriteIds` (a `Set`), and exposes `{ favoriteIds, isFavorite(id), toggleFavorite(track) }` via `useFavoritesContext()`. `toggleFavorite` is optimistic and reverts on DB failure; persistence writes `{ ...track, favorite: boolean }` through `updateTracks`.
- Playlists store only `trackIds`. `PlaylistDetailPage` resolves IDs against `listTracks()`.

### 3.7 Recently Played and Top Tracks (`src/pages/HomePage.jsx`)

- `loadRecentlyPlayed()` reads `listHistory()` (already newest first), keeps top 50, joins with current tracks from `listTracks()`, falling back to the history snapshot if the track was deleted.
- `loadTopTracks()` sorts history by `playCount` descending then `lastPlayed` descending, takes top 10, joins with current tracks, and filters out entries without `blob` or `sourceUri`.
- "Recently played" renders horizontal `AlbumCard` row (`w-36` items); "Top tracks" renders numbered `TrackRow` list.
- A "Clear" button calls `clearHistory()` (which shows a `window.confirm`) and clears both lists.

### 3.8 Multi-selection (`src/lib/useSelection.jsx`)

- `SelectionProvider` wraps `AppShell`; state: `selectedIds` (`Set`), `isSelectionMode`, `selectedCount`.
- API: `isSelected`, `toggleSelect`, `selectAll`, `clearSelection`, `enterSelectionMode(initialId?)`, `exitSelectionMode`, `bulkAddToPlaylist(playlistId, tracks)`, `bulkToggleFavorite(tracks)`, `bulkSetFavorite(tracks, favorite)`, `bulkDelete()`, `bulkAddToQueue(tracks)` (plays selected tracks via `playTracks`).
- UI convention: long-press (500ms timer) enters selection mode and selects the pressed row; a short timestamp guard (~400ms) suppresses the click that follows a long-press. Switching tabs or leaving playlist detail calls `exitSelectionMode()`.
- Selection state is global across pages, so switching tabs/pages must clear it.

### 3.9 Android native integration

All three plugins are registered in `android/app/src/main/java/com/james530/musicapp/MainActivity.java` and wrapped in `src/plugins/`.

**AudioPickerPlugin** (`plugins/AudioPickerPlugin.java`, wrapper `src/plugins/AudioPicker.js`):

- `discoverAudioFiles`: checks/requests audio permission (`READ_MEDIA_AUDIO` on API 33+, `READ_EXTERNAL_STORAGE` older) and queries `MediaStore.Audio.Media.EXTERNAL_CONTENT_URI` for music with columns `_ID, TITLE, ARTIST, ALBUM, DURATION, DISPLAY_NAME, SIZE, DATE_MODIFIED`, returning `{ granted, files: [...] }`. Reports `needsRationale` when permanently denied.
- `readAudioUri({ uri })`: opens the content URI, reads the whole stream, Base64-encodes it, and returns `{ data, mimeType }`. JS converts Base64 to a Blob (`base64ToBlob`).
- `pickAudioFiles`: SAF `ACTION_OPEN_DOCUMENT` picker for `audio/*` (legacy path; not used by current library screen).
- `openAppSettings`: opens `ACTION_APPLICATION_DETAILS_SETTINGS` for the app.
- JS wrapper also has web fallbacks (empty results, file input, `fetch`) and checks `window.Capacitor?.Plugins?.AudioPicker` for native availability.

**MediaSessionPlugin + MediaPlaybackService + MediaButtonReceiver**:

- `MediaSessionPlugin.java` (name `MediaSession`): `start` starts `MediaPlaybackService` as a foreground service via `ContextCompat.startForegroundService`; `stop` sends `ACTION_STOP`; `updateState` forwards `title, artist, playing, position (seconds), duration (seconds), shuffled, repeat` to the running service; `updatePlayerState` updates shuffle/repeat. Static `sendControl(action)` and `sendSeek(positionSeconds)` notify JS listeners `"mediaControl"` / `"mediaSeek"`.
- `MediaPlaybackService.java`: foreground service (`foregroundServiceType="mediaPlayback"`, channel `vybe_playback`, notification ID 1). It does **not** play audio. It owns a `MediaSessionCompat` and a custom `RemoteViews` notification (`res/layout/notification_media_player.xml`: title, progress bar + elapsed/total time, shuffle / previous / play-pause / next / repeat buttons using 48dp/64dp targets). It calls `NotificationManager.notify` on every state update.
- `MediaButtonReceiver.java`: registered dynamically by the service; receives explicit pending-intent broadcasts from notification buttons and forwards actions via `MediaSessionPlugin.sendControl`.
- JS side (`src/plugins/MediaSession.js`) exposes `startMediaSession`, `stopMediaSession`, `updateMediaSessionState(state)`, `updatePlayerState(isShuffled, repeatMode)`, `addMediaSessionListener(eventName, cb)`. Web implementation is a no-op.
- `PlayerContext` sync effects (Android only):
  - Start service when `isPlaying && currentTrack`; stop only when `!isPlaying && !currentTrack`.
  - Push metadata/state when track/state/`currentTime`/`duration` changes.
  - A 500ms interval also pushes state.
  - Subscribe once to `mediaControl` (play/pause/next/previous/shuffle/repeat) and `mediaSeek`; next taps are guarded by `isTransitioningRef`.
  - Sync shuffle/repeat via `updatePlayerState`.

**SharePlugin** (`plugins/SharePlugin.java`, wrapper `src/plugins/Share.js`): `share` opens the Android text share sheet; `shareLibraryExport` writes JSON to a cache temp file, exposes it through `FileProvider` (`${applicationId}.fileprovider`, `res/xml/file_paths`), and opens the share sheet. Currently `src/plugins/Share.js` is **not imported anywhere**; Storage export uses a browser blob download instead.

**Android manifest** (`android/app/src/main/AndroidManifest.xml`): permissions `INTERNET`, `READ_MEDIA_AUDIO`, `READ_EXTERNAL_STORAGE` (maxSdk 32), `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_MEDIA_PLAYBACK`, `POST_NOTIFICATIONS`; service `.MediaPlaybackService` (`exported=false`, `foregroundServiceType="mediaPlayback"`); receiver `.MediaButtonReceiver` (`exported=false`).

**MainActivity**: registers the three plugins before `super.onCreate`, enables edge-to-edge, and hides system bars (immersive fullscreen, transient bars on swipe; re-hides on focus change). Layout relies on `safe-top` / `safe-bottom` CSS for insets. There is no custom Capacitor back-button handling (`@capacitor/app` is not installed); in-app back buttons call props like `onBack`.

### 3.10 Settings and appearance

- `SettingsPage` lists `Appearance`, `Storage`, `Playback`, `Privacy` and calls `onNavigate(section)` (`setSettingsSection`). `App.jsx` renders the matching detail page with `onBack` (clears `settingsSection`) inside the standard scroll layout with MiniPlayer and BottomNav.
- **Appearance** (`AppearanceSettingsPage.jsx`): dark mode only (informational); font size selector (`small`, `medium`, `large`; code also maps `xlarge`) saved as `localStorage['vybe-fontSize']` and applied by setting `document.documentElement.style.fontSize` (`14/16/18/20px`).
- **Storage** (`StorageSettingsPage.jsx`): counts of tracks/playlists/history and estimated size, "Music Access" open-settings button, "Clear Cache" (confirms then deletes all tracks, playlists, history), "Export Library" (downloads JSON of tracks metadata, playlists, history), "Remove Duplicates" (`removeDuplicateTracks`).
- **Playback** (`PlaybackSettingsPage.jsx`): shuffle default toggle and repeat mode selector; writes localStorage keys above and updates `PlayerContext`.
- **Privacy** (`PrivacySettingsPage.jsx`): data counts, "Clear History" (confirm), informational offline/privacy cards.
- Dialog confirmations use `window.confirm` in several places (consistent existing behavior).

### 3.11 Design tokens and CSS utilities (`src/index.css`)

Tailwind v4 `@theme` tokens — **this file is the actual source of truth**:

| Token | Value | Usage |
| --- | --- | --- |
| `--color-night` | `#060810` | Page background |
| `--color-panel` | `#0c111e` | Cards, nav bar |
| `--color-panel2` | `#121a2b` | Raised surfaces / placeholders |
| `--color-edge` | `#1f2740` | Borders |
| `--color-mute` | `#8b93a7` | Secondary text |
| `--color-bright` | `#eef2fa` | Primary text |
| `--color-glow` | `#c8fa3d` | Primary accent (electric lime) |
| `--color-pulse` | `#3ee6ff` | Secondary accent (cool cyan) |
| `--font-tech` | JetBrains Mono fallback stack | Monospace technical labels (no font file is bundled; system fallback applies) |
| `--animate-eq` | `eq-bounce` keyframes | Equalizer bars |

Global helpers: `.safe-top`, `.safe-bottom`, `.pb-shell`, `.scrollbar-cyan`, `.font-tech`, `.text-glow-neon`, `.glow-neon`, `.glow-pulse`, `.grid-texture`, `.animate-eq`, `.skeleton-animate`, `.skeleton-pulse`, `.page-enter`, `.menu-enter`, `.stagger`, `.push-up-enter`.

Global behaviors intentionally set in CSS:

- `-webkit-tap-highlight-color: transparent` everywhere.
- Text selection disabled globally except `input`/`textarea` (prevents Android copy popups on long-press).
- `touch-action: manipulation` on interactive elements.
- Coarse-pointer focus-visible ring suppressed via `--tw-ring-shadow` reset so Android taps do not leave rings lit; keyboard/mouse devices keep focus indicators. Do not remove this media query.
- Custom cyan scrollbars (global and `.scrollbar-cyan`).

---

## 4. Design Rules

VYBE's visual identity is "Digital Frequency": dark surfaces, lime primary accent, cyan secondary accent, monospace technical labels, subtle signal-grid texture, equalizer and waveform motifs.

- Keep a consistent design language across every page: `bg-night` page, `bg-panel` / `bg-panel2` surfaces, `border-edge`, `text-bright` primary, `text-mute` secondary, lime for active/primary, cyan for technical/secondary metadata.
- Reuse existing components (`Header`, `AlbumCard`, `TrackRow`, `Skeleton*`, `Toast`, `MiniPlayer`, `BottomNav`, `ScrollToTop`, `FastScroller`) and tokens/utilities. Do not invent new colors, spacing scales, radii, or component patterns without a clear reason.
- Icons: use `lucide-react` or inline semantic SVG icons matching the existing stroke style (`fill="none" stroke="currentColor" strokeWidth="2"`, `strokeLinecap="round"`, `strokeLinejoin="round"`) or filled variants for active states. **Never use emoji as interface icons.**
- Icon-only buttons require `aria-label`; decorative icons use `aria-hidden="true"`.
- Keep spacing, typography, sizing, borders, radii, and hover/active/disabled/focus states consistent. Pages use `px-5` (or `px-4`) content padding, `rounded-xl` cards, `font-tech uppercase tracking-wider` for technical labels.
- Scrollbars should keep VYBE's intentional cyan styling (via existing global CSS / `.scrollbar-cyan`); do not add default platform scrollbars or hide them accidentally.
- Album artwork and Recently Played covers must keep `aspect-square` (square) dimensions; Recently Played cards use fixed `w-36 shrink-0` wrappers. Do not collapse or stretch artwork boxes.
- Prevent horizontal overflow (`min-w-0`, `overflow-x-hidden`, `truncate`), clipped dropdowns (position fixed menus with viewport-bound calculation and open upward when near bottom), and broken mobile layouts.
- All interactive elements must remain comfortable on Android touchscreens (44–48dp targets, `touch-action: manipulation`, long-press where established).
- Avoid persistent tap outlines or unwanted focus borders on Android. Keep `focus-visible:ring-*` for accessibility and preserve the existing coarse-pointer CSS suppression; never add `outline: none` without a visible alternative for keyboard users.
- Preserve the immersive fullscreen player experience (`NowPlayingPage` fullscreen overlay, hidden system bars in `MainActivity`, safe-area padding).
- Respect mobile safe areas: top-level headers use `safe-top`, BottomNav uses `pb-safe`/`safe-bottom`, spacing uses `pb-shell` and dynamic `pb-20` / `pb-12` based on MiniPlayer visibility.
- Animations are CSS keyframe based (`page-enter`, `menu-enter`, `stagger`, `push-up-enter`) and intentionally triggered by React `key` remounts — APK WebView dropped CSS transitions in the past, so prefer keyframes + remount for entrance effects. Keep overlays inside `.stagger` containers marked `.menu-enter` so they do not inherit stagger delays.
- Do not redesign unrelated screens when fixing one component.

Before introducing a new visual pattern, inspect the closest existing implementation and reuse its conventions.

---

## 5. Coding Rules

- Use JavaScript and JSX. Do not convert files to TypeScript.
- Write beginner-friendly, readable functional components and hooks. Use meaningful names and small helpers where they genuinely improve clarity.
- Follow the existing architecture and folder layout: UI pages in `src/pages`, reusable UI in `src/components`, state/data in `src/lib`, Capacitor wrappers in `src/plugins`, native code in `android/app/src/main/java/com/james530/musicapp`.
- Keep changes minimal and focused on the requested task. Do not modify unrelated files.
- Avoid unnecessary dependencies, abstractions, and over-engineering. Do not add a library for something small.
- Do not duplicate existing functionality; reuse existing helpers (`db.js`, `library.js`, `metadata.js`, context hooks, skeleton components).
- Do not create new components when an existing component can reasonably be reused; do not create empty placeholder files.
- Preserve existing behavior and naming conventions. Do not silently change behavior or remove working functionality to simplify an implementation.
- Keep comments meaningful and sparse (only for non-obvious logic or Android WebView quirks). Do not add noise comments.
- Do not change IndexedDB schemas or `localStorage` key names without migration consideration and explicit permission. Existing user data (tracks, blobs, playlists, history, favorites, settings) must remain readable.
- Handle async failures (try/catch with `console.error` prefixed `VYBE:` or user-facing toast), and guard invalid input as the existing code does.
- New/modified UI must support the Android-first portrait layout and safe areas; there is no desktop navigation to maintain.
- Accessibility: semantic HTML, labels tied to inputs, keyboard-accessible controls, visible focus states, `aria-*` attributes on icon buttons, sufficient contrast, no color-only status.

---

## 6. Bug-Fixing Protocol

When fixing a bug, follow these steps:

1. **Reproduce or understand** the reported behavior from the code and, where possible, by inspecting the running app.
2. **Locate the relevant code**: components, context/state, event handlers, effects and dependency arrays, storage operations, and native plugin methods.
3. **Trace the issue to its actual root cause.** Do not guess; verify each link in the chain.
4. **Check scope**: decide whether the bug is isolated to one screen or shared (e.g., via `PlayerContext`, `SelectionProvider`, shared components, or `index.css`).
5. **Explain the cause and proposed fix** clearly before changing code when the cause is non-trivial.
6. **Implement the smallest reliable correction** that addresses the root cause without unrelated refactoring.
7. **Inspect related functionality for regressions** (other pages using the same component/context, playback state, selection mode, storage writes).
8. **Run appropriate checks** (see Verification) and, for Android-only paths, test on device/emulator where possible.
9. **Report exactly what changed and what was tested**, including any checks that could not be run.

Do not immediately rewrite components just because something looks incorrect.

### Frontend bug checklist

Inspect:

- Actual rendered dimensions (fixed widths/heights, flex/grid `min-width` defaults, `min-w-0` missing).
- Parent and child layout constraints, `h-dvh` vs `min-h-0`, scroll container ownership (`<main>` vs Library's own scroll container marked `data-library-scroll="true"`).
- Flexbox and grid behavior, wrapping, truncation.
- Overflow (`overflow-x-hidden`, horizontal scroll containers with `-mx-5 px-5`) and positioning (fixed menus, safe areas).
- Stacking contexts and z-index: BottomNav `z-20`, MiniPlayer `z-20`, ScrollToTop `z-50`, Toast `z-50`, menus/modals use their own fixed layers; be careful when adding new overlays.
- Pointer events and touch handling (long-press timers, click suppression after long-press, `e.stopPropagation()` on MiniPlayer buttons).
- State updates and React effect dependencies (stale closures, refs synced via effects, keys causing remounts, missing cleanup of timers/listeners).
- Responsive behavior across small/large Android portrait screens; avoid horizontal overflow and clipped content.
- CSS animation vs transition behavior in Android WebView.

### Android-specific bug checklist

Compare browser/desktop behavior with the **actual Android WebView behavior on a device or emulator** — it often differs (MIME handling in `<audio>`, focus-visible rings on tap, CSS transition drops, background timer throttling, media notification quirks, permission prompts).

- Confirm whether the code path is native (`window.Capacitor` / `Capacitor.getPlatform() === 'android'`) or web fallback in `src/plugins/*.js`.
- Verify plugin registration in `MainActivity.java` and `capacitor.config.json` classpath/names.
- Verify permissions in `AndroidManifest.xml` and runtime permission requests in `AudioPickerPlugin`.
- For media notification/lock-screen bugs, trace the full loop: `PlayerContext` effect → `MediaSession.js` → `MediaSessionPlugin.java` → `MediaPlaybackService.java` / `MediaButtonReceiver.java` → `mediaControl`/`mediaSeek` event → `PlayerContext` handler. Remember the service only mirrors state; the WebView `<audio>` element is the actual player.
- For MediaStore/URI bugs, check `AudioPickerPlugin.queryMediaStore` / `readAudioUri` and the blob-vs-`sourceUri` branches in `loadAndPlay`.
- Check `dvh`/safe-area/immersive fullscreen interactions in `MainActivity` + `index.css`.
- When modifying native code, rebuild/sync the Android app only if the task requires it; do not run Gradle unless necessary.

---

## 7. Verification and Reporting

- After JS/JSX changes: run `npm run lint` and `npm run build` (targeted to the task; avoid unnecessary full runs if unrelated). Fix new errors/warnings you introduce.
- There is no configured test runner. `src/lib/library.test.js` is a standalone assertion script and is currently **stale** (see Known Pitfalls); do not treat it as authoritative, and do not "fix" it unless the task involves library sorting.
- For Android native changes (`android/`), verify registration, imports, manifest entries, and resource IDs (`R.layout.notification_media_player`, drawables, strings) statically; actual device testing requires a Gradle/Android Studio build.
- Final report should include: root cause (if bug fix), summary of changes, files modified, checks run/results, and any remaining issues or untested device behavior.
- Do not claim something works without evidence.

---

## 8. Known Pitfalls and Current Gaps (as of this inspection)

These are verified facts about the current codebase. Keep them in mind so you do not duplicate bugs or trust stale docs.

- **Stale docs**: `CLAUDE.md` and `README.md` still describe the create-vite counter template. `.claude/skills/impeccable/DESIGN.md` lists an older palette; `src/index.css` is authoritative for tokens. `CLAUDE.md` references a root `DESIGN.md` that does not exist.
- **Stale library test**: `src/lib/library.test.js` expects `SORT_OPTIONS` to contain `artist-asc`, `artist-desc`, and `duration`, but `src/lib/library.js` only implements `title-asc`, `title-desc`, `recent` (and `durationComparator` is unused). No test script exists in `package.json`.
- **Undefined token**: Several hover classes use `hover:bg-panel3/50`, but no `--color-panel3` token is defined in `index.css`, so those hovers currently have no styling effect. Do not rely on `panel3`; use defined tokens unless intentionally adding a token.
- **Theming**: Only dark mode exists. `AppearanceSettingsPage` sets root font size; keep new layouts compatible with the 14–20px root sizes.
- **Native media session**:
  - `POST_NOTIFICATIONS` is declared in the manifest but never requested at runtime (Android 13+ needs runtime permission for notifications to appear).
  - The foreground service is started on every playing/track change and is effectively never stopped because there is no API to clear the current track (`stopMediaSession` requires `!isPlaying && !currentTrack`).
  - `MediaPlaybackService.onStartCommand` resets `lastTitle`, `lastArtist`, and `playing`, so a service (re)start briefly shows empty/incorrect state until JS pushes the next `updateState`.
  - `PlayerContext` pushes `updateMediaSessionState` from an effect that depends on `currentTime` (~4×/s via `timeupdate`), and also has a 500ms interval whose dependencies include `currentTime`, so the interval resets on every timeupdate. Each push calls `setMetadata`, `setPlaybackState`, and `NotificationManager.notify` natively. Background WebView timer throttling can make notification progress freeze.
  - `pendingPlayRef` is set before pausing during a track transition and is intentionally not cleared on `AbortError`; if `audio.play()` aborts, it can remain `true`, suppressing later `pause` updates and auto-next on `ended`.
  - `MediaPlaybackService.stop()` uses `startService` from the plugin, which can fail in background on Android 8+.
- **AudioPicker**:
  - `readAudioUri` reads the entire audio file into memory and Base64-encodes it across the Capacitor bridge; JS decodes with `atob` into a Blob. This is memory-heavy and main-thread expensive for large files (FLAC, long MP3s). Prefer streaming/partial reads if touching this path.
  - `openAppSettings` never resolves its native `PluginCall`; `await openAppSettings()` in JS hangs. Native settings result only resumes `pendingPermissionCall` (not set by `openAppSettings`); library rediscovery relies on the `visibilitychange` listener.
  - `pendingCall` / `pendingPermissionCall` are single slots; overlapping calls overwrite each other.
  - Legacy picked-file flow (`pickAudioFiles`, `pickAudioFilesWeb`, `readTrackFromFile`, `uriToFile`) is currently unused by the UI.
- **Storage settings**: "Open settings" checks `window.Android.openAppSettings`, which is not provided by Capacitor (the real wrapper is `src/plugins/AudioPicker.js`), so on device it typically falls back to a toast.
- **Share plugin**: `src/plugins/Share.js` and `SharePlugin.java` are implemented but unused; Storage export builds a `<a download>` blob link in WebView.
- **Data layer**:
  - `listTracks()` loads every track including audio blobs; pages call it independently and keep local copies, so deletions/imports do not automatically sync across mounted pages.
  - `addTrackToHistory` stores a copy of the track `blob` inside the `history` entry, duplicating audio storage for picked files (up to 50 entries).
  - Deleting a track does not clean up playlist `trackIds` or history entries.
  - DB operations open/close a connection per call; several resolve before transaction completion. Bulk operations are sequential loops, not atomic.
- **Player API**: there is no append/remove/reorder queue API (`playTracks` replaces the queue; `bulkAddToQueue` starts playback of the selection); shuffle picks a random other index each time (can repeat); there is no stop/clear-track action; queue/position are not persisted across app restarts.
- **Navigation**: no URL router; no Capacitor hardware back-button interception. Only in-app back buttons inside detail pages/Now Playing work.
