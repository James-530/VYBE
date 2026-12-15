// IndexedDB helpers for playlists persistence.
// Each playlist has: id, name, createdAt, trackIds (array of track ids in order).
import { openDb } from './db.js'

// Generates a unique ID for new playlists.
function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 9)
}

// Creates a new playlist with the given name. Returns the playlist object.
export async function createPlaylist(name) {
  const db = await openDb()
  try {
    const tx = db.transaction('playlists', 'readwrite')
    const store = tx.objectStore('playlists')
    const playlist = {
      id: generateId(),
      name: name,
      createdAt: new Date().toISOString(),
      trackIds: [],
    }
    await store.add(playlist)
    return playlist
  } finally {
    db.close()
  }
}

// Returns all playlists, newest first.
export async function listPlaylists() {
  const db = await openDb()
  try {
    const tx = db.transaction('playlists', 'readonly')
    const store = tx.objectStore('playlists')
    const playlists = await new Promise((resolve, reject) => {
      const request = store.getAll()
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    // Handle null, undefined, or non-array results from IndexedDB
    return (Array.isArray(playlists) ? playlists : []).reverse()
  } finally {
    db.close()
  }
}

// Returns a single playlist by id, or null if not found.
export async function getPlaylist(id) {
  const db = await openDb()
  try {
    const tx = db.transaction('playlists', 'readonly')
    const store = tx.objectStore('playlists')
    const playlist = await new Promise((resolve, reject) => {
      const request = store.get(id)
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    return playlist || null
  } finally {
    db.close()
  }
}

// Renames a playlist. Returns true when updated.
export async function renamePlaylist(id, newName) {
  const db = await openDb()
  try {
    const tx = db.transaction('playlists', 'readwrite')
    const store = tx.objectStore('playlists')
    const playlist = await new Promise((resolve, reject) => {
      const getRequest = store.get(id)
      getRequest.onsuccess = () => resolve(getRequest.result)
      getRequest.onerror = () => reject(getRequest.error)
    })
    if (!playlist) return false
    playlist.name = newName
    await new Promise((resolve, reject) => {
      const putRequest = store.put(playlist)
      putRequest.onsuccess = () => resolve()
      putRequest.onerror = () => reject(putRequest.error)
    })
    return true
  } finally {
    db.close()
  }
}

// Deletes a playlist by id. Does NOT delete the original tracks.
// Returns true when deleted.
export async function deletePlaylist(id) {
  const db = await openDb()
  try {
    const tx = db.transaction('playlists', 'readwrite')
    const store = tx.objectStore('playlists')
    await new Promise((resolve, reject) => {
      const deleteRequest = store.delete(id)
      deleteRequest.onsuccess = () => resolve()
      deleteRequest.onerror = () => reject(deleteRequest.error)
    })
    return true
  } finally {
    db.close()
  }
}

// Adds a track to a playlist (appends to end). Returns true when added.
export async function addTrackToPlaylist(playlistId, trackId) {
  const db = await openDb()
  try {
    const tx = db.transaction('playlists', 'readwrite')
    const store = tx.objectStore('playlists')
    const playlist = await new Promise((resolve, reject) => {
      const getRequest = store.get(playlistId)
      getRequest.onsuccess = () => resolve(getRequest.result)
      getRequest.onerror = () => reject(getRequest.error)
    })
    if (!playlist) return false
    if (playlist.trackIds.includes(trackId)) return false
    playlist.trackIds = [...playlist.trackIds, trackId]
    await new Promise((resolve, reject) => {
      const putRequest = store.put(playlist)
      putRequest.onsuccess = () => resolve()
      putRequest.onerror = () => reject(putRequest.error)
    })
    return true
  } finally {
    db.close()
  }
}

// Deletes all playlists. Returns true when all deleted.
export async function deleteAllPlaylists() {
  const db = await openDb()
  try {
    const tx = db.transaction('playlists', 'readwrite')
    const store = tx.objectStore('playlists')
    await new Promise((resolve, reject) => {
      const request = store.clear()
      request.onsuccess = () => resolve()
      request.onerror = () => reject(request.error)
    })
    return true
  } finally {
    db.close()
  }
}

// Removes a track from a playlist. Returns true when removed.
export async function removeTrackFromPlaylist(playlistId, trackId) {
  const db = await openDb()
  try {
    const tx = db.transaction('playlists', 'readwrite')
    const store = tx.objectStore('playlists')
    const playlist = await new Promise((resolve, reject) => {
      const getRequest = store.get(playlistId)
      getRequest.onsuccess = () => resolve(getRequest.result)
      getRequest.onerror = () => reject(getRequest.error)
    })
    if (!playlist) return false
    const index = playlist.trackIds.indexOf(trackId)
    if (index === -1) return false
    playlist.trackIds = [...playlist.trackIds.slice(0, index), ...playlist.trackIds.slice(index + 1)]
    await new Promise((resolve, reject) => {
      const putRequest = store.put(playlist)
      putRequest.onsuccess = () => resolve()
      putRequest.onerror = () => reject(putRequest.error)
    })
    return true
  } finally {
    db.close()
  }
}