# Library Search and Sorting Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add search (title/artist/album) and a six-option sort dropdown to the Library Songs tab.

**Architecture:** Everything is a derived, in-memory view of the existing `tracks` state in `LibraryPage.jsx`. Filter first, then sort, computed at render. Helpers live in `src/lib/library.js` next to the existing grouping helpers. No IndexedDB, playback, or other-tab changes.

**Tech Stack:** React 19 hooks, Tailwind classes already in the project, inline Lucide-style SVG icons per CLAUDE.md convention. Tests are plain Node assert-style scripts (no test runner installed; `package.json` has `"type": "module"` so `node src/lib/library.test.js` works).

**Spec:** `docs/superpowers/specs/2026-12-12-library-search-sorting-design.md`

## Global Constraints

- Songs tab only. Artists and Albums tabs completely unchanged.
- No modifications to IndexedDB records, playback engine, playlists, or Favorites.
- No new dependencies. Inline Lucide-style SVG icons only.
- Mobile-first; no horizontal scroll; use existing `panel/panel2/edge/glow/mute/bright` tokens.
- Buttons: visible focus (`focus:ring-2 focus:ring-glow`), never `outline: none`.
- `npm run lint` and `npm run build` must pass at the end of every task that edits code.
- Note: `src/lib/library.js` and `src/pages/LibraryPage.jsx` already carry uncommitted changes from earlier work on this branch (grouping fixes, ellipsis dropdown). Task commits that `git add` these files include those changes; that is expected — they belong to this branch.

## Review Focus

- Mixed `addedAt` types (ISO string vs epoch number) must compare correctly in "Recently Added" — test in Task 1.
- `duration: null` must sort last — test in Task 1.
- Search matches case-insensitively across all three fields — test in Task 2.
- Tapping a track while filtered must queue only the visible list — pinned by Task 3 build step.
- Sort dropdown must clamp to the viewport and close on outside tap — same pattern as the existing ellipsis menu, built in Task 3.

---

### Task 1: Sort helpers in library.js

**Files:**
- Modify: `src/lib/library.js`
- Create: `src/lib/library.test.js`

**Interfaces:**
- Consumes: nothing.
- Produces: `SORT_OPTIONS` — array of `{ id, label }` in dropdown order with ids exactly `title-asc, title-desc, artist-asc, artist-desc, recent, duration` and labels exactly `'Title A–Z'`, `'Title Z–A'`, `'Artist A–Z'`, `'Artist Z–A'`, `'Recently Added'`, `'Duration'` (en-dash U+2013). Produces `sortTracks(tracks, sortId)` — returns a NEW sorted array (input untouched). `recent` = newest first; `duration` = longest first with null/undefined durations last.

- [ ] **Step 1: Write the failing test**

Create `src/lib/library.test.js`:

```js
import { SORT_OPTIONS, sortTracks } from './library.js'

const t = (id, title, artist, album, duration, addedAt) => ({ id, title, artist, album, duration, addedAt })

// 2's addedAt is an epoch number (MediaStore style); 1 and 3 are ISO strings (picked-file style).
const base = [
  t('1', 'Beta', 'av limit', 'A1', 200, '2024-01-01T00:00:00Z'),
  t('2', 'alpha', 'Ceo', 'B1', 100, 1700000000000),
  t('3', 'Charlie', 'bravo', 'C1', null, '2024-03-01T00:00:00Z'),
]

const ids = (list) => list.map((x) => x.id).join()

if (SORT_OPTIONS.map((o) => o.id).join() !== 'title-asc,title-desc,artist-asc,artist-desc,recent,duration') {
  throw new Error('SORT_OPTIONS order wrong')
}

if (ids(sortTracks(base, 'title-asc')) !== '2,1,3') throw new Error('title-asc')
if (ids(sortTracks(base, 'title-desc')) !== '3,1,2') throw new Error('title-desc')
if (ids(sortTracks(base, 'artist-asc')) !== '1,3,2') throw new Error('artist-asc')
if (ids(sortTracks(base, 'artist-desc')) !== '2,3,1') throw new Error('artist-desc')
// recent: 2024-03-01 (3) > 2024-01-01 (1) > Nov 2023 epoch (2), newest first
if (ids(sortTracks(base, 'recent')) !== '3,1,2') throw new Error('recent')
// duration: 200 (1) > 100 (2), null (3) last
if (ids(sortTracks(base, 'duration')) !== '1,2,3') throw new Error('duration')

// input array untouched
const copy = [...base]
sortTracks(copy, 'title-asc')
if (ids(copy) !== '1,2,3') throw new Error('input mutated')

console.log('library.test.js: all assertions passed')
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `node src/lib/library.test.js`
Expected: FAIL with `SyntaxError: The requested module './library.js' does not provide an export named 'SORT_OPTIONS'`

- [ ] **Step 3: Implement in `src/lib/library.js`**

Add these exports (after `normalize`, before `groupByArtist`; `comparatorFor`, `byString`, `reverse`, `asTime`, `durationComparator` go after `normalize` too):

```js
export const SORT_OPTIONS = [
  { id: 'title-asc', label: 'Title A–Z' },
  { id: 'title-desc', label: 'Title Z–A' },
  { id: 'artist-asc', label: 'Artist A–Z' },
  { id: 'artist-desc', label: 'Artist Z–A' },
  { id: 'recent', label: 'Recently Added' },
  { id: 'duration', label: 'Duration' },
]

// Returns a new sorted array; the input list is never reordered.
export function sortTracks(tracks, sortId) {
  return [...tracks].sort(comparatorFor(sortId))
}

function comparatorFor(sortId) {
  switch (sortId) {
    case 'title-asc': return byString((t) => t.title, (t) => t.artist)
    case 'title-desc': return reverse(byString((t) => t.title, (t) => t.artist))
    case 'artist-asc': return byString((t) => t.artist, (t) => t.title)
    case 'artist-desc': return reverse(byString((t) => t.artist, (t) => t.title))
    case 'recent': return (a, b) => asTime(b.addedAt) - asTime(a.addedAt)
    case 'duration': return durationComparator
    default: return () => 0
  }
}

function byString(pick, tieBreak) {
  return (a, b) => {
    const cmp = String(pick(a) || '').localeCompare(String(pick(b) || ''), undefined, { sensitivity: 'base' })
    if (cmp !== 0) return cmp
    return String(tieBreak(a) || '').localeCompare(String(tieBreak(b) || ''), undefined, { sensitivity: 'base' })
  }
}

function reverse(cmp) {
  return (a, b) => cmp(b, a)
}

// addedAt is an ISO string for picked files and an epoch number for
// MediaStore tracks; Date.parse handles strings, numbers pass through.
function asTime(value) {
  const n = typeof value === 'number' ? value : Date.parse(value)
  return Number.isFinite(n) ? n : 0
}

// Longest first; unknown durations always last.
function durationComparator(a, b) {
  if (a.duration == null && b.duration == null) return 0
  if (a.duration == null) return 1
  if (b.duration == null) return -1
  return b.duration - a.duration
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `node src/lib/library.test.js`
Expected: PASS — prints `library.test.js: all assertions passed`

- [ ] **Step 5: Commit**

```bash
git add src/lib/library.js src/lib/library.test.js
git commit -m "feat: add library sort helpers"
```

### Task 2: Search helper in library.js

**Files:**
- Modify: `src/lib/library.js`
- Modify: `src/lib/library.test.js`

**Interfaces:**
- Consumes: nothing.
- Produces: `filterTracks(tracks, query)` — returns a new array of tracks whose `title`, `artist`, or `album` contains the query, case-insensitively. Empty or whitespace-only query returns the input array unchanged (same order, same reference).

- [ ] **Step 1: Write the failing test**

Append to `src/lib/library.test.js` (reuse `base` from Task 1; extend the import line to `import { SORT_OPTIONS, sortTracks, filterTracks } from './library.js'`):

```js
if (filterTracks(base, '').length !== 3) throw new Error('filter empty query')
if (filterTracks(base, '   ').length !== 3) throw new Error('filter whitespace query')
if (ids(filterTracks(base, 'BETA')) !== '1') throw new Error('filter title, case-insensitive')
if (ids(filterTracks(base, 'bravo')) !== '3') throw new Error('filter artist')
if (ids(filterTracks(base, 'b1')) !== '2') throw new Error('filter album')
if (ids(filterTracks(base, 'et')) !== '1') throw new Error('filter substring')
if (filterTracks(base, 'zzz').length !== 0) throw new Error('filter no match')
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `node src/lib/library.test.js`
Expected: FAIL with `SyntaxError: The requested module './library.js' does not provide an export named 'filterTracks'`

- [ ] **Step 3: Implement in `src/lib/library.js`**

Add below `sortTracks`:

```js
// Tracks matching the query in title, artist, or album, case-insensitive.
// Empty/whitespace query returns the input list unchanged.
export function filterTracks(tracks, query) {
  const q = (query || '').trim().toLowerCase()
  if (!q) return tracks
  return tracks.filter(
    (t) =>
      String(t.title || '').toLowerCase().includes(q) ||
      String(t.artist || '').toLowerCase().includes(q) ||
      String(t.album || '').toLowerCase().includes(q)
  )
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `node src/lib/library.test.js`
Expected: PASS — prints `library.test.js: all assertions passed`

- [ ] **Step 5: Commit**

```bash
git add src/lib/library.js src/lib/library.test.js
git commit -m "feat: add library search helper"
```

### Task 3: Search + sort UI in LibraryPage.jsx

**Files:**
- Modify: `src/pages/LibraryPage.jsx`

**Interfaces:**
- Consumes: `SORT_OPTIONS`, `sortTracks`, `filterTracks` from `../lib/library.js`. Reuses the page's existing fixed-position dropdown pattern: `menuPosition` state, `menuRef`-style outside-click effect, viewport clamp `Math.max(8, Math.min(window.innerWidth - 200, rect.right - 192))`.
- Produces: none (page component).

No component test harness exists. This task is verified by `npm run lint`, `npm run build`, and the manual checks in its last step.

- [ ] **Step 1: Add state, refs, and outside-click effect**

Add a new icon component next to `EllipsisIcon` (Lucide arrow-down-up):

```jsx
const ArrowUpDownIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
    <path strokeLinecap="round" strokeLinejoin="round" d="m3 16 4 4 4-4M7 20V4m14 4-4-4-4 4M17 4v16" />
  </svg>
)

const CheckIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4">
    <polyline points="20 6 9 17 4 12" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)
```

Extend the import from `../lib/library.js` (new import line — LibraryPage does not import from it yet):

```jsx
import { SORT_OPTIONS, sortTracks, filterTracks } from '../lib/library.js'
```

Add next to the existing menu state (near `openMenuTrackId`):

```jsx
const [searchQuery, setSearchQuery] = useState('')
const [sortId, setSortId] = useState('recent')
const [openSortMenu, setOpenSortMenu] = useState(false)
const sortButtonRef = useRef(null)
const sortMenuRef = useRef(null)
```

Add below the existing outside-click effect for the track menu (after the `useEffect` around line 83–88):

```jsx
// Close the sort menu when clicking outside it or its button
useEffect(() => {
  if (!openSortMenu) return
  const onDown = (e) => {
    if (sortMenuRef.current?.contains(e.target)) return
    if (sortButtonRef.current?.contains(e.target)) return
    setOpenSortMenu(false)
  }
  document.addEventListener('mousedown', onDown)
  return () => document.removeEventListener('mousedown', onDown)
}, [openSortMenu])
```

- [ ] **Step 2: Derive the visible list and use it everywhere in the Songs tab**

Compute inside the component, after `hasTracks`:

```jsx
const visibleTracks = sortTracks(filterTracks(tracks, searchQuery), sortId)
```

In the Songs tab JSX: change `tracks.map((track, index) =>` to `visibleTracks.map((track, index) =>`; change `playTracks(tracks, index)` to `playTracks(visibleTracks, index)`; change both `tracks.find(t => t.id === openMenuTrackId)` occurrences in the track dropdown handlers to `visibleTracks.find(t => t.id === openMenuTrackId)`. Nothing else in the file reads `tracks` for rendering.

- [ ] **Step 3: Add the search + sort row and empty-match line**

Inside the Songs tab block, directly after the `{status && ...}` paragraph, add:

```jsx
{/* Search and sort controls */}
<div className="mb-4 flex items-center gap-2">
  <input
    type="search"
    value={searchQuery}
    onChange={(e) => setSearchQuery(e.target.value)}
    placeholder="Search title, artist, album"
    aria-label="Search library"
    className="min-w-0 flex-1 rounded-lg border border-edge bg-panel2 px-3 py-2 text-sm text-bright placeholder:text-mute focus:outline-none focus:ring-2 focus:ring-glow"
  />
  <button
    type="button"
    ref={sortButtonRef}
    onClick={(e) => {
      e.stopPropagation()
      const rect = e.currentTarget.getBoundingClientRect()
      // Menu is 192px wide (w-48); keep it on screen, aligned to button's right edge
      const left = Math.max(8, Math.min(window.innerWidth - 200, rect.right - 192))
      setMenuPosition({ left, top: rect.bottom + 8 })
      setOpenMenuTrackId(null)
      setOpenSortMenu(!openSortMenu)
    }}
    className={`flex-none rounded-lg border border-edge p-2 focus:outline-none focus:ring-2 focus:ring-glow ${openSortMenu ? 'text-glow' : 'text-mute hover:text-bright'}`}
    aria-label="Sort songs"
    aria-expanded={openSortMenu}
  >
    <ArrowUpDownIcon />
  </button>
</div>

{visibleTracks.length === 0 && (
  <p className="mb-4 text-center text-sm text-mute">No songs match your search.</p>
)}
```

(When `visibleTracks` is empty the existing `<ul>` simply renders no rows; the message above covers the empty state.)

- [ ] **Step 4: Add the sort dropdown**

Directly after the existing track options dropdown block (after its closing `)()}`, before the playlist picker modal), add the same fixed-position pattern:

```jsx
{/* Sort options dropdown (outside card - fixed position) */}
{openSortMenu && (
  (() => {
    const { left, top } = menuPosition
    const menuHeight = 240 // approx height of 6 options with padding
    const openUpwards = top + menuHeight > window.innerHeight
    const dropdownTop = openUpwards ? Math.max(top - menuHeight - 16, 8) : top
    return (
      <div
        ref={sortMenuRef}
        className="fixed z-50 w-48 rounded-xl bg-panel2 p-2 shadow-xl border border-edge"
        style={{ left, top: dropdownTop }}
      >
        {SORT_OPTIONS.map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => {
              setSortId(opt.id)
              setOpenSortMenu(false)
            }}
            className={`w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-panel flex items-center justify-between gap-2 ${sortId === opt.id ? 'text-glow' : 'text-bright'}`}
          >
            <span className="truncate">{opt.label}</span>
            {sortId === opt.id && <CheckIcon aria-hidden="true" />}
          </button>
        ))}
      </div>
    )
  })()
)}
```

Also make opening the track menu close the sort menu: in the existing ellipsis button's `onClick` (the one that sets `setOpenMenuTrackId`), add `setOpenSortMenu(false)` next to it.

- [ ] **Step 5: Verify**

Run: `npm run lint`
Expected: passes (only the 2 pre-existing `src/lib/usePlaylists.jsx` errors are allowed).

Run: `npm run build`
Expected: builds cleanly.

Manual checks (dev server or device):
1. Search filters as you type; matches title, artist, album in any case; empty box restores all.
2. Each sort option reorders the list; checkmark sits on the active one; default is Recently Added (same order as before this feature).
3. Search + sort together: filter, then sort, applies to the filtered set.
4. While filtered, tapping a song plays only the visible songs as the queue.
5. Songs/Artists/Albums tabs: Artists and Albums look exactly as before.
6. Dropdown stays on screen near the bottom of the viewport and closes on outside tap.

- [ ] **Step 6: Commit**

```bash
git add src/pages/LibraryPage.jsx
git commit -m "feat: add library search and sorting to songs tab"
```
