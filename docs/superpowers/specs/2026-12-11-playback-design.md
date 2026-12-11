# VYBE — Basic Local Playback (v1) — Implementation Plan

Date: 2026-12-11
Status: approved, implemented 2026-12-11

## Intent

Play the audio already stored as Blobs in IndexedDB. Tapping a track in Library starts it; a compact mini-player above the bottom nav shows what is playing and offers play/pause, next/previous, and a seekable progress bar. Playback keeps running while the user switches tabs. No background playback, no lock-screen controls, no full-screen player in this version.

## Approach

One `HTMLAudioElement` lives for the whole app session inside a React Context provider that sits **above the page switch in `App.jsx`**. Today every tab change unmounts the current page, so player state in `LibraryPage` would die on navigation. A provider outside `<main>` survives tab switches, and the same `<audio>` element keeps playing untouched.

Audio is played from a Blob URL: `URL.createObjectURL(track.blob)` → `audio.src`. Only one URL exists at a time; the previous URL is revoked the moment a new track starts, and the last one is revoked when the provider unmounts (app close). No audio data is duplicated — the Blob comes straight from the existing `tracks` store.

## New files

- `src/lib/PlayerContext.jsx` — the player provider and hook. Owns the `<audio>` element (created once in a ref), the queue (the array of track records Library already loads), the current index, and playback state. Exposes `playTracks(tracks, index)`, `togglePlay()`, `next()`, `previous()`, `seek(seconds)`, plus the current track, `isPlaying`, `currentTime`, `duration`, and an error message.
- `src/components/MiniPlayer.jsx` — fixed above `BottomNav`, visible only when a track is loaded. Shows: artwork placeholder, title, current time / duration, a thin seek bar (`input type="range"` styled with the existing `accent-glow` color), and prev / play-pause / next buttons in the VYBE icon style.

## Changed files

- `src/App.jsx` — wrap the existing tree in `PlayerProvider`; render `<MiniPlayer />` between `<main>` and `<BottomNav />`.
- `src/pages/LibraryPage.jsx` — each track row gets an `onClick` calling `playTracks(tracks, index)`; the row of the currently playing track is highlighted with `text-glow`. Nothing else in the import flow changes.
- `src/index.css` — only if the seek bar needs a style Tailwind utilities cannot express (kept minimal).

`db.js` and `metadata.js` are unchanged — `listTracks()` already returns the Blobs, and `formatDuration()` already renders `m:ss` / `—`.

## Player behavior

- **Play a track:** tap a Library row → revoke the old Blob URL, create one for the new track's Blob, set `audio.src`, call `audio.play()`.
- **Play/pause:** toggles the audio element; `isPlaying` follows the element's own `play`/`pause` events, so the icon can never disagree with reality.
- **Next:** moves to `(index + 1) % queue.length` (wraps around). **Previous:** restarts the current track if more than 3 seconds have played, otherwise goes to the previous track — standard mobile-player behavior, and cheap to implement.
- **Ended:** the `ended` event fires `next()`, so a queue plays through and loops.
- **Progress:** `timeupdate` (about 4×/second) updates `currentTime`; `loadedmetadata` sets the real duration. The seek bar's `onChange` sets `audio.currentTime`.
- **Duration display:** uses the audio element's duration while that track plays; falls back to the stored `track.duration`, then to `—`.

## Error handling

| Case | Behavior |
|------|----------|
| Empty library / tap guard | Mini-player hidden; rows only exist when tracks exist |
| `audio` `error` event | Playback stops, message in mini-player: "Couldn't play this track", next/prev still usable |
| Blob URL creation fails | Same error path as above |
| Tab switched mid-play | Nothing happens — provider is outside the page switch |
| App restarts | Playback starts stopped (browser autoplay rules); user taps a row to begin — the library itself persists as before |

## Out of scope (unchanged from before)

Background/lock-screen playback, lock-screen media controls, a full-screen now-playing view, deleting tracks, artwork display, playlists.

## Verification

Build, install on the Android device, tap through: play from Library, switch tabs mid-play, next/prev/seek, let a track end, re-import while playing, force-close and reopen. Watch that only one Blob URL is alive per track change (revoke on switch).
