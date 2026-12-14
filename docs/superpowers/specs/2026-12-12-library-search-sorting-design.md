# Library Search and Sorting — Design

Date: 2026-12-12
Status: awaiting approval

## Intent

Find songs fast in a large library and order the Songs list the way the
user wants. Search filters; sorting orders. Both work together and only
affect the Songs tab.

## Goals

- Search field on the Songs tab: case-insensitive match on title, artist, and album.
- Sort options: Title A–Z, Title Z–A, Artist A–Z, Artist Z–A, Recently Added, Duration.
- Search and sorting compose: filter first, then sort.
- Tapping a track plays the visible (filtered + sorted) list as the queue.
- Keep the existing Library layout, mobile-first design, and all track actions.

## Non-goals

- Artists and Albums tabs: completely unchanged (user decision).
- Playlist detail pages, Favorites, playback engine: untouched.
- No persistence of the chosen sort or search text between sessions.

## Anti-goals

- Modifying IndexedDB records or the stored track data.
- Adding dependencies.
- Regrouping or reordering anything outside the Songs tab.

## Constraints

- `listTracks()` already returns newest-first, so "Recently Added" is the
  default sort and the initial view stays exactly as today.
- `addedAt` is a mixed type (ISO string for picked files, epoch number for
  MediaStore tracks). Sort must compare both correctly.
- `duration` can be `null`. Unknown durations sort to the end in both directions.
- Icons follow the project's inline Lucide-style SVG convention
  (see CLAUDE.md) — no icon library added.
- Dropdown menus follow the existing fixed-position pattern used by the
  ellipsis menus (viewport clamping, outside-click close).

## Approaches considered

1. **Songs tab only (chosen).** Search and sort live on the Songs tab and
   produce a derived, in-memory list. Smallest change; matches the
   "search tracks" requirement. Artists/Albums untouched.
2. **All tabs.** Search/sort Artists and Albums too. Rejected by the user:
   more surface, group-level sorting is ambiguous, not needed yet.

## The design

- A search input sits directly under the tab bar, visible only on the
  Songs tab with tracks. Empty query = all tracks.
- A sort button (Lucide-style arrow-down-up icon) sits beside the search
  input and opens a dropdown of the six sort options. The active option
  shows a checkmark. Tapping outside closes it.
- Default sort: Recently Added. Duration sorts longest first; unknown
  durations go last. Toggling a Title/Artist option switches A–Z / Z–A.
- The Songs list renders `filter(tracks).sort(sortFn)` — derived in
  render, never written back to state or IndexedDB.
- `playTracks` receives the visible list and the tapped index, so the
  playback queue matches what is on screen.
- Empty search results show a short "no matches" line.

## Left to the builder

- Exact visual styling of the search input and dropdown (follow existing
  panel/edge/glow tokens and the ellipsis-menu pattern).
- The sort comparison function details (stable tie-breaks).
