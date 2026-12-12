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
