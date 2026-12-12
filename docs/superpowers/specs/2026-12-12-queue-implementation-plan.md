# VYBE — Playback Queue Implementation Plan

Date: 2026-12-12
Status: draft

## Task 1: Extend PlayerContext with queue management functions

**Brief:** Add `upcomingTracks` computed value and actions for queue manipulation.

**BASE:** `8e3b85e` (last commit with Now Playing)

**Steps:**
1. Write failing test for `upcomingTracks` slice that excludes current track
2. Write failing test for `reorderQueue(oldIndex, newIndex)` function
3. Write failing test for `removeFromQueue(upcomingIndex)` function
4. Write failing test for `clearUpcoming()` function
5. Write failing test for `addAfterCurrent(track)` function
6. Implement tests pass, refactor PlayerContext

**Expected:** PlayerContext exports `upcomingTracks`, `reorderQueue`, `removeFromQueue`, `clearUpcoming`, `addAfterCurrent`

---

## Task 2: Create QueuePage component

**Brief:** Build the queue screen showing current track and upcoming list.

**Steps:**
1. Write failing test for QueuePage showing current track with "Now Playing" badge
2. Write failing test for QueuePage showing upcoming tracks list
3. Write failing test for drag handle on each upcoming track
4. Write failing test for remove button on upcoming tracks
5. Write failing test for tap on upcoming track plays it
6. Write failing test for "Clear Queue" button
7. Implement QueuePage

**Expected:** QueuePage displays all tracks with proper styling and interactions

---

## Task 3: Add Queue button to NowPlayingPage header

**Brief:** Add accessible button to navigate to QueuePage.

**Steps:**
1. Write failing test for Queue button in header
2. Write failing test for clicking Queue button navigates to QueuePage
3. Implement button addition

**Expected:** Header shows "Queue" button that opens QueuePage

---

## Task 4: Add context menu to LibraryPage tracks

**Brief:** Add overflow menu with "Play Next" and "Add to Queue" options.

**Steps:**
1. Write failing test for three-dot menu on Library track rows
2. Write failing test for "Play Next" option in menu
3. Write failing test for "Add to Queue" option in menu
4. Implement menu with actions

**Expected:** Long-press or tap menu icon on any Library track shows queue actions

---

## Task 5: Wire up navigation between screens

**Brief:** Update App.jsx to support QueuePage in the view stack.

**Steps:**
1. Write failing test for navigation state including queue view
2. Update App.jsx to handle queue screen
3. Wire up header back button in QueuePage

**Expected:** Users can navigate Now Playing → Queue → Now Playing

---

## Global Constraints

- Mobile-first Android design, VYBE dark theme
- No new dependencies (implement drag reorder with touch events)
- Preserve existing playback behavior
- Keep code beginner-friendly