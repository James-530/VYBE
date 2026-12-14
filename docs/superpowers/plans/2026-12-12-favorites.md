# Favorites Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let users favorite tracks from track menus and Now Playing, and browse/play them from a new Library Favorites sub-tab.

**Architecture:** A `favorite: true/false/absent` field on track records in the existing IndexedDB `tracks` store. A `FavoritesProvider` (mirrors `PlaylistsProvider`) holds favorite IDs in memory, toggles optimistically, and persists through the existing `updateTracks`. Screens read state from the context, so the same track stays in sync everywhere.

**Tech Stack:** React 19 functional components + hooks, IndexedDB via `src/lib/db.js`, Tailwind CSS with existing VYBE tokens.

**Spec:** `docs/superpowers/specs/2026-12-12-favorites-design.md`

## Global Constraints

- No new dependencies; `package.json` untouched.
- DB stays `vybe-db` version 2, same stores. Only change to records: optional `favorite` boolean. Absent = not favorited. No migration.
- No playback engine changes. Play All uses existing `playTracks(tracks, startIndex)` from `usePlayer()`.
- JavaScript/JSX only, beginner-readable, no TypeScript.
- Design tokens only: `bg-night`, `bg-panel`, `bg-panel2`, `text-bright`, `text-mute`, `text-glow`, `bg-glow`, `border-edge`, `bg-edge`. One primary button per context (Play All = `bg-glow`); all menu items ghost.
- Icons: Lucide-style. Outlined = `fill="none" stroke="currentColor" strokeWidth="2"`, filled = `fill="currentColor"`. Row/nav icons `h-5 w-5`, menu icons `h-4 w-4`. Always `strokeLinecap="round" strokeLinejoin="round"` on outlined icons.
- Icon-only buttons: `aria-label` + visible focus ring (`focus:ring-2 focus:ring-glow` or `focus-visible:ring-2 focus-visible:ring-glow`, matching the file's existing pattern).
- No test framework in this project and none may be added. Each task verifies with `npm run lint` (expected: no errors) and `npm run build` (expected: completes without errors), plus the listed manual checks on the dev server / device.
- User data preserved: toggles write single records via `updateTracks`; no store clears, no deletes beyond the existing Delete flow.

## Review Focus

- Pre-existing tracks have no `favorite` field: they must show unfavorited everywhere and toggle correctly (first toggle sets `favorite: true`). — pinned in Task 2 manual check.
- Toggling from Now Playing uses the queue's copy of the record; the put may rewrite an older metadata snapshot. Accepted by the design doc; expect no crash and a correct `favorite` flip. — pinned in Task 5 manual check.
- Rapid double-tap on a heart: two optimistic flips (net zero) and two puts; last write wins. Expect no stuck state or crash. — pinned in Task 5 manual check.
- Favorites tab while storage failed (`storageError`): the page-level error text must be the only thing shown; no crash from an empty ID set. — pinned in Task 3 manual check.
- Deleted favorited track: stale ID must drop out of the Favorites list immediately and clear on next app start. — pinned in Task 3 manual check.

---

### Task 1: FavoritesProvider

**Files:**
- Create: `src/lib/useFavorites.jsx`
- Modify: `src/App.jsx`

**Interfaces:**
- Consumes: `listTracks`, `updateTracks` from `./db.js`.
- Produces (used by Tasks 2–5): `useFavoritesContext()` returning `{ favoriteIds: Set<string>, isFavorite(id: string): boolean, toggleFavorite(track: object): Promise<boolean> }`. `isFavorite` returns `favoriteIds.has(id)`. `toggleFavorite` resolves `true` when the track ends favorited, `false` when unfavorited or the write failed. Also exports `FavoritesProvider({ children })`.

- [ ] **Step 1: Create `src/lib/useFavorites.jsx`**

Same structure as `src/lib/usePlaylists.jsx`: module-level `createContext(null)`, `useFavoritesContext()` hook that throws outside a provider, `FavoritesProvider` component. Behavior:

- On mount, `listTracks()` and set `favoriteIds` to a `Set` of `track.id` where `track.favorite === true`. On error: `console.error('VYBE: failed to load favorites', e)` and keep an empty Set.
- `toggleFavorite(track)`: compute `next = !favoriteIds.has(track.id)`. Optimistically update the Set (add/remove `track.id`). Then `updateTracks([{ ...track, favorite: next }])`. On success resolve `next`. On failure: `console.error('VYBE: failed to save favorite', e)`, revert the Set to its previous value, resolve `false`.

- [ ] **Step 2: Mount the provider in `src/App.jsx`**

Import `FavoritesProvider` from `./lib/useFavorites.jsx` and wrap inside `PlaylistsProvider` (innermost, around the page switch).

- [ ] **Step 3: Verify**

Run: `npm run lint` — expected: no errors.
Run: `npm run build` — expected: completes without errors.

- [ ] **Step 4: Commit**

```bash
git add src/lib/useFavorites.jsx src/App.jsx
git commit -m "feat: add FavoritesProvider with IndexedDB-backed favorite toggles

Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

---

### Task 2: Favorite item in the Library songs menu

**Files:**
- Modify: `src/pages/LibraryPage.jsx`

**Interfaces:**
- Consumes: `useFavoritesContext()` (Task 1): `isFavorite(id)`, `toggleFavorite(track)`.

- [ ] **Step 1: Add heart icons and the menu item**

Add `HeartIcon` / `HeartFilledIcon` components at the top of the file next to `EllipsisIcon` (same convention), path:

```
M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z
```

`HeartIcon`: outlined, `h-4 w-4` (menu size). `HeartFilledIcon`: filled, `h-4 w-4`.

In the three-dot dropdown (currently "Add to playlist" / divider / "Delete"), insert between them:

- Button styled like "Add to playlist" (`text-bright`, `hover:bg-panel`, heart icon + `truncate` label).
- Label: `isFavorite(track.id) ? 'Remove from favorites' : 'Add to favorites'`.
- On click: `toggleFavorite(track)`, then `setOpenMenuTrackId(null)`.

Menu item order is final: Add to playlist → Add/Remove from favorites → Delete (design decision).

- [ ] **Step 2: Fix the menu flip-height constant**

The dropdown's `menuHeight` is `120` for 2 items; change to `168` for 3 items + divider so the open-upward flip still clears the screen edge.

- [ ] **Step 3: Verify**

Run: `npm run lint` and `npm run build` — expected: no errors.

Manual check (dev server or device):
1. Songs tab, menu on a never-favorited track: item reads "Add to favorites"; tapping it, reopening the menu shows "Remove from favorites".
2. Favorite a track, unfavorite it: heart state returns to unfavorited.
3. Reload the app: a favorited track still shows "Remove from favorites" (persisted).

- [ ] **Step 4: Commit**

```bash
git add src/pages/LibraryPage.jsx
git commit -m "feat: add favorite toggle to library song menu

Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

---

### Task 3: Favorites sub-tab in Library

**Files:**
- Modify: `src/pages/LibraryPage.jsx`

**Interfaces:**
- Consumes: `useFavoritesContext()`: `favoriteIds`, `isFavorite`, `toggleFavorite` (Task 1); existing `playTracks` from `usePlayer()`.

- [ ] **Step 1: Move shared modals to page level**

Move the delete-confirm modal and the "Track added to playlist!" snackbar JSX out of the `{activeTab === 'songs' && ...}` block to LibraryPage's top level (after the tab nav), so the Favorites tab can trigger them too. No markup changes inside them.

- [ ] **Step 2: Add the tab and its content**

- Sub-tab array becomes `['songs', 'artists', 'albums', 'favorites']` (nav label auto-derives as "Favorites").
- Compute at component top: `const favoriteTracks = tracks.filter((t) => favoriteIds.has(t.id))` — order matches the songs tab (newest first).
- Render when `activeTab === 'favorites' && loaded`:
  - Empty state (when `favoriteTracks.length === 0`): same layout as the songs "No music yet" block — heading "No favorites yet", body "Tap the three-dot menu on any song to add it here." (text-only, matching artists/albums empty states).
  - Otherwise: Play All button (exact markup of the PlaylistDetailPage Play All: `mx-3 mb-4 flex items-center justify-center gap-2 rounded-xl bg-glow px-4 py-3 font-semibold text-night`, disabled styling not needed since the list is non-empty) calling `playTracks(favoriteTracks, 0)`; then track rows copying the songs-tab `<li>` layout (artwork square, title/artist, duration, ellipsis button) with `playTracks(favoriteTracks, index)` on tap.
  - Row menu: same dropdown pattern and items as the songs menu (Add to playlist / Add or Remove from favorites / Delete), looking the track up in `favoriteTracks`. The favorite item always reads "Remove from favorites" here. Reuse the existing `openMenuTrackId` / `menuPosition` / `buttonRefs` / `menuRef` state — only one tab renders at a time.
- Delete from the Favorites tab reuses the existing confirm modal and `confirmDeleteMenuTrack`; the row disappears because `favoriteTracks` recomputes from `tracks`.

- [ ] **Step 3: Verify**

Run: `npm run lint` and `npm run build` — expected: no errors.

Manual check:
1. Four tabs render; "Favorites" fits without horizontal scroll on a ~360px viewport.
2. With no favorites: empty state shows with the pinned copy.
3. Favorite 2–3 songs in the Songs tab, open Favorites: they appear; Play All starts playback from the first.
4. "Remove from favorites" from a Favorites row: the row disappears immediately.
5. "Add to playlist" from a Favorites row: picker opens, snackbar shows.
6. Delete a favorited track from the Favorites tab: confirm modal shows, track leaves the list; after app restart the stale ID is gone.
7. Toggle storage error path if reachable: Favorites tab shows the page-level error text, no crash.

- [ ] **Step 4: Commit**

```bash
git add src/pages/LibraryPage.jsx
git commit -m "feat: add Favorites tab to library with play all

Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

---

### Task 4: Favorite item in the playlist detail menu

**Files:**
- Modify: `src/pages/PlaylistDetailPage.jsx`

**Interfaces:**
- Consumes: `useFavoritesContext()`: `isFavorite`, `toggleFavorite` (Task 1).

- [ ] **Step 1: Add the menu item**

- Import `useFavoritesContext` and call it in the component.
- Add `HeartIcon` / `HeartFilledIcon` (same definitions as Task 2) at the top of the file.
- In the track dropdown (currently only "Remove from playlist"), insert above it a ghost item (`text-bright`, `hover:bg-edge`, heart icon + label): `isFavorite(track.id) ? 'Remove from favorites' : 'Add to favorites'`, on click `toggleFavorite(track)` then `setOpenMenuTrackId(null)`.
- Dropdown `menuHeight` constant: `56` → `104` (two items).

- [ ] **Step 2: Verify**

Run: `npm run lint` and `npm run build` — expected: no errors.

Manual check:
1. Playlist detail, menu: "Add to favorites" flips to "Remove from favorites" after tapping.
2. The track appears in the Library Favorites tab without leaving the page.

- [ ] **Step 3: Commit**

```bash
git add src/pages/PlaylistDetailPage.jsx
git commit -m "feat: add favorite toggle to playlist detail menu

Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

---

### Task 5: Heart button on Now Playing

**Files:**
- Modify: `src/pages/NowPlayingPage.jsx`

**Interfaces:**
- Consumes: `useFavoritesContext()`: `isFavorite`, `toggleFavorite` (Task 1).

- [ ] **Step 1: Replace the header spacer with the heart button**

Replace the right-slot `<span className="h-5 w-5" />` with:

```jsx
<button
  type="button"
  onClick={() => toggleFavorite(track)}
  className={`rounded-full p-2 hover:bg-edge focus-visible:ring-2 focus-visible:ring-glow ${isFavorite(track.id) ? 'text-glow' : 'text-bright'}`}
  aria-label={isFavorite(track.id) ? 'Remove from favorites' : 'Add to favorites'}
  aria-pressed={isFavorite(track.id)}
>
  {isFavorite(track.id) ? <HeartFilledIcon /> : <HeartIcon />}
</button>
```

`HeartIcon` / `HeartFilledIcon` defined in this file at `h-5 w-5` (header size, matching the back button). Filled heart in `text-glow` is the favorited state (builder call: accent color + fill distinguishes it, plus `aria-pressed`).

- [ ] **Step 2: Verify**

Run: `npm run lint` and `npm run build` — expected: no errors.

Manual check:
1. Play a track, open Now Playing: heart shows the correct state; tapping fills/unfills it instantly.
2. The same track's menu state in Library reflects the change (sync requirement).
3. Double-tap the heart quickly: no stuck state; final state matches the last tap.
4. Favorite from Now Playing, then reload the app: state persisted.

- [ ] **Step 3: Commit**

```bash
git add src/pages/NowPlayingPage.jsx
git commit -m "feat: add favorite heart to now playing header

Co-Authored-By: Claude Code <noreply@anthropic.com>"
```
