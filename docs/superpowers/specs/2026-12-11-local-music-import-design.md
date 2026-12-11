# VYBE — Local Music Import (v1) — Design

Date: 2026-12-11
Status: approved, implemented 2026-12-11

## Intent

Let the user import audio files already on their Android device and see them listed in Library. Because Android's file picker grants only temporary access to picked files, each picked file is copied into the app's own storage at import time. No playback in this version.

## Goals and non-goals

**Goals**

- Import multiple audio files through the Android system picker (SAF)
- Support MP3, M4A, WAV, FLAC, OGG
- Read title, artist, album, and duration from file tags
- Library persists across app restarts
- Clear empty-library state with an Import Music button
- Graceful handling of missing tags, duplicate imports, unsupported files, and storage errors

**Non-goals (not in v1)**

- Audio playback, playlists, deleting or editing tracks
- Desktop browser support (the code runs there, but Android is the target)
- Broad storage permissions, accounts, backend

## Approach (approved as Option A)

At pick time, each file's bytes are stored as a Blob in IndexedDB, together with its metadata, inside the app's WebView. This survives restarts, needs no storage permission, and needs no Capacitor storage plugin. The alternative (copying to disk via `@capacitor/filesystem`) was rejected for v1: it adds a slower base64 conversion per file and gains nothing until native-audio playback exists.

The picker is a plain hidden `<input type="file" accept="audio/*" multiple>`. Inside the Android WebView this opens the system document picker with multi-select and read access to the picked files. No new Capacitor plugin, and the app never asks for storage permissions.

## Import flow

1. Library page shows an **Import Music** button — large, centered, in the empty state; smaller in the header once songs exist.
2. Tapping it opens the hidden file input; Android shows the system document picker; the user selects one or more audio files.
3. Each picked file is processed **one at a time** (sequential keeps memory low on big imports):
   - Extension check against the supported list → not supported: skip and count.
   - Duplicate check (below) → duplicate: skip and count.
   - Read tags and build the track record (fallbacks below).
   - Write the record, Blob included, to IndexedDB.
4. A status line on the Library page reports the result, for example: `3 added · 1 already in library · 1 file not supported`.
5. The list re-renders from the updated store.

Cancelling the picker changes nothing and shows no error.

## IndexedDB structure

- Database: `vybe-db`, version 1.
- One object store: `tracks`, key path `id` (a `crypto.randomUUID()`), with an index on `addedAt` for newest-first listing.
- Record shape — metadata and Blob live in the same record, so only one store is needed:

```js
{
  id: 'b1c2…',                 // UUID
  title: 'Midnight Drive',
  artist: 'Nova Waves',
  album: 'Neon Rain',
  duration: 214,               // seconds, or null if unknown
  mimeType: 'audio/mpeg',
  size: 5242880,               // bytes
  sourceName: 'Nova Waves - Midnight Drive.mp3',
  sourceLastModified: 1733000000000,
  addedAt: '2026-12-11T10:00:00.000Z',
  blob: Blob                   // the audio file itself
}
```

New code files:

- `src/lib/db.js` — small promise-wrapped helpers: open the database, add tracks, list tracks.
- `src/lib/metadata.js` — tag reading plus the filename fallback.

`LibraryPage.jsx` is rewritten to use them. Navigation, bottom tabs, and the VYBE styling are untouched.

## Library UI changes

- **Empty state:** "No music yet" message plus the primary Import Music button.
- **With tracks:** newest first. Each row shows an artwork placeholder square, title, artist · album, and duration on the right (or "—" when unknown). Rows are display-only in v1 — no playback yet.
- The static category buttons (Songs / Albums / Artists / Genres / Downloads) are removed — they were placeholders, and Library now does its real job.

## Metadata extraction and missing-tag fallbacks

`music-metadata`'s `parseBlob()` reads ID3v2 (MP3), MP4 (M4A), FLAC, Vorbis (OGG), and RIFF (WAV) tags. Duration comes from `format.duration` when the parser can determine it.

When tags are missing or unreadable, the filename is used: `Artist - Title.mp3` is split on the first ` - `; otherwise the title is the filename without its extension, with:

- artist → `Unknown Artist`
- album → `Unknown Album`
- duration → `null` (shown as "—")

A file whose tags fail to parse is still imported — bad tags are a fallback case, not an error.

## Duplicate import handling

A picked file is a duplicate when an existing track has the same `sourceName`, `size`, and `sourceLastModified`. Duplicates are skipped and counted in the status line.

**Known limitation:** this is a lightweight metadata-based check. A different file that happens to share the same name, size, and modification time would be treated as a duplicate, while the same song re-encoded or renamed counts as new. Acceptable for v1; a content-hash check can come later if it matters.

## Large files and storage quota

- IndexedDB stores Blobs under the browser's quota system — it is not limited like localStorage's ~5 MB, so full-size audio files are fine.
- Files are processed sequentially, so memory stays low regardless of import size.
- Each `put()` is wrapped in its own try/catch. On a quota error (`QuotaExceededError`), the import stops and the status line says storage is full; files already stored stay stored.
- At first import the app attempts `navigator.storage.persist()` once (best-effort). If unavailable or denied, importing still works; the library may be evicted under extreme storage pressure on Android.

## Error handling

| Case | Behavior |
|------|----------|
| Picker cancelled | No-op, no message |
| Unsupported extension | Skipped, counted in status line |
| Tag parsing fails | Filename fallback, still imported |
| One file's write fails (any error except quota) | Other files continue; failure counted |
| Quota exceeded | Import stops, message shown, prior files kept |
| IndexedDB unavailable | Message: "Storage not available on this device" |

**Only quota errors stop the remaining import.** All other per-file errors skip that file and continue.

## New dependency

`music-metadata` — a pure-JavaScript audio tag reader that covers all five supported formats. **Verified browser-compatible** with Vite: the root export provides a cross-platform API, `parseBlob(Blob|File)` works directly from `<input type="file">`, no polyfills, no Node shims. Node-only functions live under `music-metadata/node` and are not imported. Writing custom ID3/MP4/FLAC/Vorbis parsers would be large, error-prone, and not beginner-friendly. No Capacitor plugin is added.

## Verification plan

Build, install on the Android device, import a mixed set of files (tagged, untagged, one unsupported), check the status line and list, then force-close and reopen the app to confirm the library persists.
