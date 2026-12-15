// IndexedDB helpers for the VYBE track library.
// One database, one object store: "tracks" holds metadata + the audio Blob together.

const DB_NAME = 'vybe-db'
const DB_VERSION = 3

// Object store key for history entries
const HISTORY_STORE = 'history'

export function openDb() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) {
      reject(new Error('IndexedDB is not available on this device'))
      return
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains('tracks')) {
        const store = db.createObjectStore('tracks', { keyPath: 'id' })
        store.createIndex('addedAt', 'addedAt')
      }
      if (!db.objectStoreNames.contains('playlists')) {
        const store = db.createObjectStore('playlists', { keyPath: 'id' })
        store.createIndex('createdAt', 'createdAt')
      }
      if (!db.objectStoreNames.contains(HISTORY_STORE)) {
        db.createObjectStore(HISTORY_STORE, { keyPath: 'trackId' })
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

function requestAsPromise(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

// Adds one track record (metadata + Blob). Resolves true when stored.
// Rejects with the original error so callers can tell quota errors apart.
export async function addTrack(track) {
  const db = await openDb()
  try {
    const tx = db.transaction('tracks', 'readwrite')
    const putRequest = tx.objectStore('tracks').put(track)
    await requestAsPromise(putRequest)
    return true
  } catch (e) {
    console.error('VYBE: addTrack failed', track.title, e)
    throw e
  } finally {
    db.close()
  }
}

// Returns all tracks, newest first.
export async function listTracks() {
  const db = await openDb()
  try {
    const tx = db.transaction('tracks', 'readonly')
    const store = tx.objectStore('tracks')
    const index = store.index('addedAt')
    const tracks = await requestAsPromise(index.getAll())
    return tracks.reverse()
  } finally {
    db.close()
  }
}

// Writes updated track records back. Same-id put replaces in place, so
// track IDs, playlist references, and audio blobs are preserved. Use for
// metadata-only corrections. Resolves with the number of records written.
export async function updateTracks(tracks) {
  if (!tracks.length) return 0
  const db = await openDb()
  try {
    const tx = db.transaction('tracks', 'readwrite')
    const store = tx.objectStore('tracks')
    for (const track of tracks) {
      store.put(track)
    }
    await new Promise((resolve, reject) => {
      tx.oncomplete = resolve
      tx.onerror = () => reject(tx.error)
      tx.onabort = () => reject(tx.error)
    })
    return tracks.length
  } catch (e) {
    console.error('VYBE: updateTracks failed', e)
    throw e
  } finally {
    db.close()
  }
}

// Deletes a track by id. Returns true when deleted.
export async function deleteTrack(id) {
  const db = await openDb()
  try {
    const tx = db.transaction('tracks', 'readwrite')
    const store = tx.objectStore('tracks')
    await requestAsPromise(store.delete(id))
    return true
  } finally {
    db.close()
  }
}

// Reads all history entries, newest first.
export async function listHistory() {
  const db = await openDb()
  try {
    const tx = db.transaction(HISTORY_STORE, 'readonly')
    const store = tx.objectStore(HISTORY_STORE)
    const entries = await requestAsPromise(store.getAll())
    return entries.sort((a, b) => b.lastPlayed - a.lastPlayed)
  } finally {
    db.close()
  }
}

// Clears all history entries with confirmation.
// Returns true when cleared.
export async function clearHistory() {
  const confirmed = window.confirm(
    'Clear all recently played history? This cannot be undone.'
  )
  if (!confirmed) return false

  const db = await openDb()
  try {
    const tx = db.transaction(HISTORY_STORE, 'readwrite')
    const store = tx.objectStore(HISTORY_STORE)
    await requestAsPromise(store.clear())

    await new Promise((resolve, reject) => {
      tx.oncomplete = resolve
      tx.onerror = () => reject(tx.error)
      tx.onabort = () => reject(tx.error)
    })
    return true
  } catch (e) {
    console.error('VYBE: clearHistory failed', e)
    throw e
  } finally {
    db.close()
  }
}

// True when a track with the same source name, size, and last-modified
// already exists. Lightweight check: different files that share these
// three values count as duplicates, and renamed re-encodes do not.
export function isDuplicate(track, existingTracks) {
  return existingTracks.some(
    (existing) =>
      existing.sourceName === track.sourceName &&
      existing.size === track.size &&
      existing.sourceLastModified === track.sourceLastModified
  )
}

// Finds duplicate tracks (same sourceName, size, sourceLastModified).
// Returns array of track IDs to remove (keeps first occurrence, removes later ones).
export function findDuplicateTrackIds(tracks) {
  const seen = new Map()
  const duplicates = []

  for (const track of tracks) {
    const key = `${track.sourceName}|${track.size}|${track.sourceLastModified}`
    if (seen.has(key)) {
      duplicates.push(track.id)
    } else {
      seen.set(key, track.id)
    }
  }

  return duplicates
}

// Removes duplicate tracks from the library.
// Returns count of removed duplicates.
export async function removeDuplicateTracks() {
  const db = await openDb()
  try {
    const tx = db.transaction('tracks', 'readwrite')
    const store = tx.objectStore('tracks')
    const allTracks = await requestAsPromise(store.getAll())

    const duplicateIds = findDuplicateTrackIds(allTracks)

    for (const id of duplicateIds) {
      await requestAsPromise(store.delete(id))
    }

    await new Promise((resolve, reject) => {
      tx.oncomplete = resolve
      tx.onerror = () => reject(tx.error)
    })

    return duplicateIds.length
  } catch (e) {
    console.error('VYBE: removeDuplicateTracks failed', e)
    throw e
  } finally {
    db.close()
  }
}

// Increments play count for a track in the history.
// Creates entry with playCount: 1 if track doesn't exist in history.
// Used when a track has been played past the threshold (e.g., 30s or full duration).
export async function incrementPlayCount(trackId, trackData) {
  const db = await openDb()
  try {
    const tx = db.transaction(HISTORY_STORE, 'readwrite')
    const store = tx.objectStore(HISTORY_STORE)

    const existing = await requestAsPromise(store.get(trackId))
    const newPlayCount = (existing?.playCount || 0) + 1

    const updatedEntry = {
      trackId,
      playCount: newPlayCount,
      lastPlayed: Date.now(),
      ...trackData,
    }

    await requestAsPromise(store.put(updatedEntry))

    // Enforce max 50 entries
    const all = await requestAsPromise(store.getAll())
    const sorted = all.sort((a, b) => b.lastPlayed - a.lastPlayed)
    const toDelete = sorted.slice(50).map((e) => e.trackId)
    for (const id of toDelete) {
      await requestAsPromise(store.delete(id))
    }
    return true
  } catch (e) {
    console.error('VYBE: incrementPlayCount failed', trackId, e)
    return false
  } finally {
    db.close()
  }
}

// Adds or updates a track in the playback history.
// Keeps only the latest 50 unique tracks, newest-first.
// If track already exists, updates its timestamp and track data.
// If history exceeds 50 entries, removes oldest entries.
export async function addTrackToHistory(track) {
  const db = await openDb()
  try {
    const tx = db.transaction(HISTORY_STORE, 'readwrite')
    const store = tx.objectStore(HISTORY_STORE)

    const timestamp = Date.now()
    const existing = await requestAsPromise(store.get(track.id))

    const historyEntry = {
      trackId: track.id,
      title: track.title,
      artist: track.artist,
      lastPlayed: timestamp,
      // Preserve existing playCount if track already has one
      playCount: existing?.playCount ?? 0,
      // Store minimal data needed to play the track
      blob: track.blob,
      duration: track.duration,
      sourceUri: track.sourceUri,
      sourceName: track.sourceName,
    }

    // Put creates new or replaces existing (same trackId = same track)
    await requestAsPromise(store.put(historyEntry))

    // Enforce max 50 entries: get all, sort by lastPlayed descending, keep top 50
    const allRequest = await requestAsPromise(store.getAll())
    const all = allRequest
    const sorted = all.sort((a, b) => b.lastPlayed - a.lastPlayed)
    const toDelete = sorted.slice(50).map((entry) => entry.trackId)

    // Delete entries beyond the 50 most recent
    for (const id of toDelete) {
      await requestAsPromise(store.delete(id))
    }

    await new Promise((resolve, reject) => {
      tx.oncomplete = resolve
      tx.onerror = () => reject(tx.error)
      tx.onabort = () => reject(tx.error)
    })
    return true
  } catch (e) {
    console.error('VYBE: addTrackToHistory failed', e)
    throw e
  } finally {
    db.close()
  }
}
