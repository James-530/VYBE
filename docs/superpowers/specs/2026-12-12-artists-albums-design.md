# Artists & Albums Browsing — Design

## Intent
Add Artists and Albums browsing to VYBE using existing local music metadata with graceful fallbacks for missing data.

## Goals
- Group tracks by normalized artist/album from IndexedDB
- Handle missing metadata: "Unknown Artist", "Unknown Album" buckets
- Tap artist/album → see their tracks, play all
- Alphabetical sort, track counts, existing placeholder artwork
- No new dependencies, no playback engine changes

## Non-Goals
- Online metadata lookup
- Album/artist artwork fetching
- Editing metadata

## Approach
Sub-tabs inside Library page: **Songs | Artists | Albums** (keeps 4 bottom tabs)

## Data Model
```
Artist: { name, trackCount, tracks[] }
Album:  { name, artist, trackCount, tracks[], artwork? }
```

## Implementation
1. **LibraryPage.jsx** → add sub-tab state, render sub-pages
2. **src/lib/library.js** (new) → `getArtists(tracks)`, `getAlbums(tracks)` grouping helpers
3. **ArtistListPage.jsx** → list artists, tap → ArtistDetailPage
4. **AlbumListPage.jsx** → list albums, tap → AlbumDetailPage
5. **TrackListPage.jsx** (reusable) → shared track list with playTracks
6. **AlbumCard.jsx** reuse for album grid

## Metadata Priority (existing in metadata.js)
- Title: embedded → filename → "Unknown Track"
- Artist: embedded → "Unknown Artist"
- Album: embedded → "Unknown Album"
- Duration: embedded → "—"
- Artwork: embedded → placeholder (existing gradient)

## Normalization
- Trim whitespace
- Case-insensitive grouping but preserve original casing for display
- "Unknown Artist"/"Unknown Album" as literal bucket names