# Favorites — Design

Date: 2026-12-12
Status: awaiting approval

## Intent

Let users mark tracks they love, find them again in one place, and play them
with one tap. Favorites survive app restarts and stay in sync everywhere the
same track appears.

## Goals

- Favorite/unfavorite any track from its three-dot menu (Library and playlist
  detail rows) and from the Now Playing screen.
- A Favorites sub-tab in Library listing every favorited track, with Play All.
- Filled heart = favorited, outlined heart = not.
- Status synced across Library, playlist detail, and Now Playing.
- Persisted in the existing IndexedDB `tracks` store.

## Non-goals / anti-goals

- No favorites for albums, artists, or playlists — tracks only.
- No sorting, smart playlists, or favorite counts.
- No heart on the MiniPlayer (space-constrained; favoriting happens in the
  menu or Now Playing).
- No new dependencies, no playback engine changes, no duplicated audio.

## Constraints

- Existing IndexedDB (`vybe-db` v2) keeps its stores and version.
- Existing playlists, tracks, and audio blobs preserved — favorites only add
  a field to track records.
- Mobile-first dark design, Lucide-style icons, accessible buttons.

## Approaches considered

1. **`favorite` field on the track record + a FavoritesProvider context (chosen).**
   A boolean on each record in the existing `tracks` store. A small context
   (mirrors `usePlaylists.jsx`) holds the set of favorite IDs in memory,
   persists toggles through the existing `updateTracks` (in-place put that
   preserves blobs and IDs), and exposes `isFavorite(id)` and
   `toggleFavorite(track)`. Sync is free: every screen asks the context
   instead of trusting its own copy. A deleted track's record is gone, so it
   disappears from Favorites automatically.
2. **Separate favorites ID store.** More code — new store plus stale-ID
   cleanup after deletes — with no user-visible gain. Rejected.
3. **Per-page state plus reload events.** No shared source of truth; screens
   drift out of sync, which fails requirement 6. Rejected.

## Decisions

- **Storage**: `favorite: true` / `false` / absent on the track record.
  Missing field means not favorited, so no migration; old records keep
  working unchanged.
- **Sync**: new `FavoritesProvider` in `src/lib/useFavorites.jsx`, mounted in
  `App.jsx` beside `PlaylistsProvider`. Loads favorite IDs on start; toggles
  update the UI immediately and write through `updateTracks`, reverting on
  write failure.
- **Heart entry points**: an "Add to favorites" / "Remove from favorites"
  item in the three-dot menu (LibraryPage and PlaylistDetailPage), and a
  heart button in the Now Playing header's right slot. Menu items are text,
  matching the existing menu style.
- **Favorites section**: fourth Library sub-tab (Songs · Artists · Albums ·
  Favorites). Reuses the songs-list row layout, tap-to-play, and three-dot
  menu.
- **Play All**: calls the existing `playTracks(favorites, 0)` from
  PlayerContext, styled like the playlist detail Play All button.
- **Deleted/unavailable tracks**: the Favorites list joins the favorite IDs
  against the current track list, so missing tracks drop out; a stale ID in
  the set is harmless and clears on next load.
- **Icons**: outlined heart (stroke) vs filled heart (`fill="currentColor"`),
  per the CLAUDE.md icon standards. Heart buttons get `aria-label`,
  `aria-pressed`, and visible focus rings.

## Left to the builder

- Empty-state copy for the Favorites tab, e.g. "No favorites yet — tap the
  three-dot menu on any song".
- Menu-item order in the three-dot menu (proposed: Add to playlist, Add to
  favorites, Delete).
