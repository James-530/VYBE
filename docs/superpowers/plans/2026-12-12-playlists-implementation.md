# Playlists Implementation Plan

**Goal:** Implement functional playlists for VYBE with CRUD operations, track management, and persistent IndexedDB storage.

**Architecture:** Extend existing IndexedDB schema with playlists object store, create playlist management hooks, and update PlaylistsPage with full functionality.

**Tech Stack:** React 19, Tailwind CSS, IndexedDB via existing db.js helpers

**Spec:** Requirements provided in user request

## Global Constraints

- Mobile-first Android design with dark palette
- Use existing architecture and storage patterns
- No new dependencies
- Beginner-friendly code
- Deleting playlist must NOT delete original music files
- Handle unavailable tracks gracefully

## Review Focus

- Playlists persist across app restarts (IndexedDB)
- Deleting playlist removes only playlist reference, not tracks
- Tracks can be added/removed from playlists independently
- Empty playlists handled gracefully
- Playlist names validated (non-empty)

---

## File Structure

- **Create:** `src/lib/playlists.js` - IndexedDB playlist operations
- **Create:** `src/hooks/usePlaylists.js` - Playlist state management
- **Modify:** `src/pages/PlaylistsPage.jsx` - Full playlist UI
- **Modify:** `src/lib/db.js` - Add playlists object store to database schema
- **Modify:** `src/App.jsx` - No changes needed (navigation already set up)

---

## Task 1: Extend IndexedDB Schema for Playlists

**Files:**
- Modify: `src/lib/db.js`

**Interfaces:**
- Adds `openPlaylistsDb()`, `createPlaylist()`, `deletePlaylistName()`, `renamePlaylist()`, `getPlaylistTrackIds()`, `addTrackToPlaylist()`, `removeTrackFromPlaylist()`

- [ ] **Step 1: Write the failing test**

```javascript
// Tests in src/lib/playlists.test.js (new file)
import { openPlaylistsDb, createPlaylistName, deletePlaylistName, renamePlaylist, getPlaylistTrackIds } from './playlists.js'

test('createPlaylistName creates playlist and returns true when successful'
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/lib/playlists.test.js`
Expected: FAIL with "playlists.js not found"

- [ ] **Step 3: Implement `openPlaylistsDb()` and basic playlist operations in `src/lib/playlists.js`**

Create playlists object store with: keyPath='name', stores playlist metadata and track arrays.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- src/lib/playlists.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/playlists.js src/lib/playlists.test.js
git commit -m "feat: add IndexedDB playlist storage layer"
```

---

## Task 2: Create usePlaylists Hook

**Files:**
- Create: `src/hooks/usePlaylists.js`
- Modify: `src/App.jsx` (add navigation state for creating playlists)

**Interfaces:**
- Consumes: Nothing (uses db.js internally)
- Produces: `usePlaylists()` hook returning { playlists, createPlaylist, deletePlaylist, renamePlaylist, addTrack, removeTrack, isLoading }

- [ ] **Step 1: Write the failing test**

Create `src/hooks/usePlaylists.test.js` testing basic hook functionality.

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/hooks/usePlaylists.test.js`
Expected: FAIL with "usePlaylists.js not found"

- [ ] **Step 3: Implement `usePlaylists` hook**

Manages playlists state, provides CRUD operations, memoizes callbacks.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- src/hooks/usePlaylists.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/hooks/usePlaylists.js src/hooks/usePlaylists.test.js
git commit -m "feat: add usePlaylists hook for playlist state management"
```

---

## Task 3: Implement PlaylistsPage UI

**Files:**
- Modify: `src/pages/PlaylistsPage.jsx`

**Interfaces:**
- Consumes: usePlaylists hook, usePlayer hook
- Produces: Full UI for creating, viewing, renaming, deleting playlists; adding/removing tracks

- [ ] **Step 1: Write the failing test**

Create `src/pages/PlaylistsPage.test.jsx` - test renders empty state, list of playlists.

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/pages/PlaylistsPage.test.jsx`
Expected: FAIL (existing component doesn't match test expectations)

- [ ] **Step 3: Replace placeholder with full implementation**

- Empty state: "No playlists yet"
- New playlist button opens modal for name input
- List of playlists shows name and track count
- Tap playlist → navigate to playlist detail view
- Each playlist row has rename/delete actions
- Play all button plays tracks in order

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- src/pages/PlaylistsPage.test.jsx`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/pages/PlaylistsPage.jsx
git commit -m "feat: implement full PlaylistsPage with CRUD operations"
```

---

## Task 4: Add Playlist Detail View

**Files:**
- Create: `src/pages/PlaylistDetailPage.jsx`
- Modify: `src/App.jsx` - add showPlaylistDetail state and navigation

**Interfaces:**
- Consumes: usePlaylists, usePlayer, library tracks
- Produces: Playlist detail page with track list, add from library, remove tracks, play all

- [ ] **Step 1: Write the failing test**

Create `src/pages/PlaylistDetailPage.test.jsx`

- [ ] **Step 2: Run test to verify it fails**

Expected: FAIL (file doesn't exist)

- [ ] **Step 3: Implement PlaylistDetailPage**

- Shows playlist name (editable)
- Shows tracks from library that are in playlist
- Handles missing tracks gracefully (dimmed, strikethrough)
- Add track button opens library with multi-select
- Remove track from playlist
- Play all button plays tracks in order

- [ ] **Step 4: Run test to verify it passes**

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/pages/PlaylistDetailPage.jsx src/App.jsx
git commit -m "feat: add playlist detail page with track management"
```

---

## Task 5: Integration and Final Review

- [ ] **Step 1: Run all tests**

Run: `npm test`
Expected: All tests pass

- [ ] **Step 2: Manual verification**

Verify playlists persist across app restarts, deleting playlist doesn't affect tracks, unavailable tracks handled.

- [ ] **Step 3: Commit remaining changes**

```bash
git add -A
git commit -m "chore: add tests for playlists feature"
```