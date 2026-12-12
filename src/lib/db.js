// IndexedDB helpers for the VYBE track library.
// One database, one object store: "tracks" holds metadata + the audio Blob together.

const DB_NAME = 'vybe-db'
const DB_VERSION = 2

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

// Object store key for history entries
const HISTORY_STORE = 'history'

// Adds or updates a track's last-played timestamp in IndexedDB.
// Keeps only the latest 50 unique tracks, newest-first.
// If track already exists in history, updates its timestamp.
// If history exceeds 50 entries, removes oldest entries.
export async function addTrackToHistory(trackId, title, artist, timestamp) {
  const db = await openDb()
  try {
    const tx = db.transaction(HISTORY_STORE, 'readwrite')
    const store = tx.objectStore(HISTORY_STORE)

    // Check if this track already has a history entry
    const existingRequest = await requestAsPromise(store.get(trackId))
    const existing = existingRequest

    if (existing) {
      // Update existing entry's timestamp
      existing.lastPlayed = timestamp
      await requestAsPromise(store.put(existing))
    } else {
      // Create new entry
      await requestAsPromise(store.put({ trackId, title, artist, lastPlayed: timestamp }))
    }

    // Enforce max 50 entries: get all, sort by lastPlayed descending, keep top 50
    const allRequest = await requestAsPromise(store.getAll())
    const all = allRequest
    const sorted = all.sort((a, b) => b.lastPlayed - a.lastPlayed)
    const toKeep = sorted.slice(0, 50)

    // Delete entries beyond the 50 most recent
    const toDelete = sorted.slice(50).map((entry) => entry.trackId)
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
