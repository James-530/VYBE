# VYBE — Playback Queue (v1) — Design

Date: 2026-12-12
Status: draft

## Intent

Give users a visual queue of upcoming tracks that they can manage during playback. After starting playback from Library, users can see what plays next, reorder tracks, remove unwanted tracks, or jump to a specific upcoming track. The current track stays centered at the top, visually separated from the upcoming list.

## Goals

- **Accessible queue screen**: Separate screen accessible from Now Playing header
- **Current track display**: Prominent showing of what's playing now
- **Queue reordering**: Drag-and-drop reorder of upcoming tracks
- **Track removal**: Remove individual tracks from queue
- **Jump to track**: Tap upcoming track to play it
- **Clear queue**: Clear all upcoming tracks (keep current playing)
- **Add to queue**: From Library, add track to end of queue or play next
- **Synchronized with playback**: Queue changes reflect immediately in all players

## Non-goals

- Persisted queues across app restarts
- "Up next" preview in Library rows
- Playlist-specific queues
- Search or filter within queue
- Drag handles always visible (touch optimization)

## Approach

The queue lives in `PlayerContext` as a separate `upcomingTracks` array, derived from the existing `queue` (which includes the current track at `currentIndex`). This preserves existing playback logic while adding queue management.

**Queue state model:**
```
queue: [trackA (playing), trackB, trackC, trackD]  // full playback list
currentIndex: 0
upcomingTracks: [trackB, trackC, trackD]           // derived, for display
```

Actions:
- `reorderQueue(newIndex, oldIndex)` – reorder upcoming tracks
- `removeFromQueue(index)` – remove upcoming track (index 0 = next)
- `clearUpcoming()` – clear all upcoming, leave current and rest
- `addAfterCurrent(track)` – add to end
- `playNext(track)` – insert at position 0 of upcoming

## UI Flow

1. **From Now Playing**: Tap "Queue" button in header → QueuePage shows
2. **Current track**: Always visible at top with "Now Playing" badge
3. **Upcoming list**: Each row has drag handle, title/artist, duration, remove button
4. **From Library**: Long-press or context menu → "Add to Queue" or "Play Next"

## Touch gestures

- **Drag**: Long-press drag handle → drag up/down to reorder
  - Native HTML5 DnD doesn't work well on mobile, so use a simplified touch-based reordering
- **Remove**: Tap X button or swipe left (iOS-style)
- **Tap track**: Play that track immediately (restart from that position)

## Implementation Notes

- `PlayerContext` gains new action functions
- `QueuePage` component created with current track header + list
- `NowPlayingPage` gets "Queue" button next to "Now Playing" title
- Library rows get overflow menu (three dots) with "Play Next" / "Add to Queue"
- No new dependencies – implement reorder with React state only