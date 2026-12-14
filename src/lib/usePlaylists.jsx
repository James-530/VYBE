// React hook for playlists state management.
/* eslint-disable react-refresh/only-export-components */
import { useEffect, useState, useCallback, useContext, createContext } from 'react'
import {
  listPlaylists,
  createPlaylist,
  renamePlaylist,
  deletePlaylist,
  addTrackToPlaylist,
  removeTrackFromPlaylist,
} from './playlists.js'

const PlaylistsContext = createContext(null)

export function usePlaylists() {
  const [playlists, setPlaylists] = useState([])
  const [loaded, setLoaded] = useState(false)

  // Load all playlists from storage
  const loadPlaylists = useCallback(async () => {
    try {
      const data = await listPlaylists()
      const playlistsArray = Array.isArray(data) ? data : []
      setPlaylists(playlistsArray)
      setLoaded(true)
      return playlistsArray
    } catch (e) {
      console.error('VYBE: failed to load playlists', e)
      setPlaylists([])
      setLoaded(true)
      return []
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const data = await listPlaylists()
        if (!cancelled) {
          const playlistsArray = Array.isArray(data) ? data : []
          setPlaylists(playlistsArray)
          setLoaded(true)
        }
      } catch (e) {
        console.error('VYBE: failed to load playlists', e)
        if (!cancelled) {
          setPlaylists([])
          setLoaded(true)
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  // Create a new playlist
  const create = useCallback(async (name) => {
    try {
      const newPl = await createPlaylist(name)
      setPlaylists((prev) => [newPl, ...prev])
      return newPl
    } catch (e) {
      console.error('VYBE: failed to create playlist', e)
      return null
    }
  }, [])

  // Rename a playlist
  const rename = useCallback(async (id, newName) => {
    const success = await renamePlaylist(id, newName)
    if (success) {
      setPlaylists((prev) =>
        prev.map((pl) => (pl.id === id ? { ...pl, name: newName } : pl))
      )
    }
    return success
  }, [])

  // Delete a playlist
  const del = useCallback(async (id) => {
    const success = await deletePlaylist(id)
    if (success) {
      setPlaylists((prev) => prev.filter((pl) => pl.id !== id))
    }
    return success
  }, [])

  // Add track to playlist
  const addTrack = useCallback(async (playlistId, trackId) => {
    const success = await addTrackToPlaylist(playlistId, trackId)
    if (success) {
      setPlaylists((prev) =>
        prev.map((pl) =>
          pl.id === playlistId
            ? { ...pl, trackIds: [...pl.trackIds, trackId] }
            : pl
        )
      )
    }
    return success
  }, [])

  // Remove track from playlist
  const removeTrack = useCallback(async (playlistId, trackId) => {
    const success = await removeTrackFromPlaylist(playlistId, trackId)
    if (success) {
      setPlaylists((prev) =>
        prev.map((pl) =>
          pl.id === playlistId
            ? { ...pl, trackIds: pl.trackIds.filter((id) => id !== trackId) }
            : pl
        )
      )
    }
    return success
  }, [])

  // Get playlist by ID
  const getById = useCallback((id) => playlists.find((pl) => pl.id === id), [
    playlists,
  ])

  // Memoized refresh function - ensures loaded state is set before returning
  const refresh = useCallback(async () => {
    const data = await loadPlaylists()
    return data
  }, [loadPlaylists])

  return {
    playlists,
    loaded,
    create,
    rename,
    delete: del,
    addTrack,
    removeTrack,
    getById,
    refresh,
  }
}

// Provider component that shares playlists state across components
export function PlaylistsProvider({ children }) {
  const playlistsState = usePlaylists()
  return (
    <PlaylistsContext.Provider value={playlistsState}>
      {children}
    </PlaylistsContext.Provider>
  )
}

// Hook to use playlists context (must be used within PlaylistsProvider)
export function usePlaylistsContext() {
  const context = useContext(PlaylistsContext)
  if (!context) {
    throw new Error('usePlaylistsContext must be used within PlaylistsProvider')
  }
  return context
}