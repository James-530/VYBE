import { createContext, useContext, useState, useCallback, useMemo } from 'react'
import { useFavoritesContext } from './useFavorites.jsx'
import { usePlaylistsContext } from './usePlaylists.jsx'
import { usePlayer } from './PlayerContext.jsx'
import { deleteTrack } from './db.js'

const SelectionContext = createContext(null)

export function SelectionProvider({ children }) {
  const [selectedIds, setSelectedIds] = useState(new Set())
  const [isSelectionMode, setIsSelectionMode] = useState(false)

  const { toggleFavorite, favoriteIds } = useFavoritesContext()
  const { addTrack } = usePlaylistsContext()
  const { playTracks } = usePlayer()

  const selectedCount = selectedIds.size

  const isSelected = useCallback((id) => selectedIds.has(id), [selectedIds])

  const toggleSelect = useCallback((id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }, [])

  const selectAll = useCallback((ids) => {
    setSelectedIds(new Set(ids))
  }, [])

  const clearSelection = useCallback(() => {
    setSelectedIds(new Set())
    setIsSelectionMode(false)
  }, [])

  const enterSelectionMode = useCallback((initialId) => {
    setIsSelectionMode(true)
    if (initialId) {
      setSelectedIds(new Set([initialId]))
    }
  }, [])

  const exitSelectionMode = useCallback(() => {
    setIsSelectionMode(false)
    setSelectedIds(new Set())
  }, [])

  // Bulk add to playlist - opens a modal for playlist selection
  // Components should handle the modal UI and call this with chosen playlistId
  const bulkAddToPlaylist = useCallback(async (playlistId, trackObjects = []) => {
    if (!playlistId) return false
    for (const track of trackObjects) {
      await addTrack(playlistId, track.id)
    }
    clearSelection()
    return true
  }, [addTrack, clearSelection])

  // Bulk toggle favorites on track objects (does NOT clear selection - menu stays open)
  const bulkToggleFavorite = useCallback(async (trackObjects = []) => {
    for (const track of trackObjects) {
      await toggleFavorite(track)
    }
  }, [toggleFavorite])

  // Bulk set favorite state for all selected tracks
  // If any selected track is not favorited, favorite all; otherwise unfavorite all
  const bulkSetFavorite = useCallback(async (trackObjects = [], favorite) => {
    for (const track of trackObjects) {
      // Only update if state differs from desired
      const isFav = favoriteIds.has(track.id)
      if (isFav !== favorite) {
        await toggleFavorite(track)
      }
    }
  }, [toggleFavorite, favoriteIds])

  // Bulk delete from library. Caller shows the confirm popup first,
  // so this just deletes and returns the deleted IDs.
  const bulkDelete = useCallback(async () => {
    const ids = Array.from(selectedIds)
    for (const id of ids) {
      await deleteTrack(id)
    }
    clearSelection()
    return ids
  }, [selectedIds, clearSelection])

  // Bulk add to queue - plays selected tracks
  const bulkAddToQueue = useCallback(async (trackObjects = []) => {
    const selectedTracks = trackObjects.filter((t) => selectedIds.has(t.id))
    if (selectedTracks.length > 0) {
      playTracks(selectedTracks, 0)
    }
    clearSelection()
  }, [selectedIds, playTracks, clearSelection])

  const value = useMemo(
    () => ({
      selectedIds,
      selectedCount,
      isSelectionMode,
      isSelected,
      toggleSelect,
      selectAll,
      clearSelection,
      enterSelectionMode,
      exitSelectionMode,
      bulkAddToPlaylist,
      bulkToggleFavorite,
      bulkSetFavorite,
      bulkDelete,
      bulkAddToQueue,
    }),
    [
      selectedIds,
      selectedCount,
      isSelectionMode,
      isSelected,
      toggleSelect,
      selectAll,
      clearSelection,
      enterSelectionMode,
      exitSelectionMode,
      bulkAddToPlaylist,
      bulkToggleFavorite,
      bulkSetFavorite,
      bulkDelete,
      bulkAddToQueue,
    ]
  )

  return <SelectionContext.Provider value={value}>{children}</SelectionContext.Provider>
}

export function useSelection() {
  const context = useContext(SelectionContext)
  if (!context) {
    throw new Error('useSelection must be used within a SelectionProvider')
  }
  return context
}