// React hook for favorites state management.
/* eslint-disable react-refresh/only-export-components */
import { useEffect, useState, useCallback, useContext, createContext } from 'react'
import { listTracks, updateTracks } from './db.js'

const FavoritesContext = createContext(null)

export function useFavorites() {
  const [favoriteIds, setFavoriteIds] = useState(() => new Set())

  // Load favorited track ids from storage on mount
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const tracks = await listTracks()
        if (!cancelled) {
          const ids = new Set(tracks.filter((t) => t.favorite === true).map((t) => t.id))
          setFavoriteIds(ids)
        }
      } catch (e) {
        console.error('VYBE: failed to load favorites', e)
        if (!cancelled) {
          setFavoriteIds(new Set())
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  // Favorite or unfavorite a track; resolves true when the track ends favorited
  const toggleFavorite = useCallback(async (track) => {
    if (!track) return false

    const wasFavorite = favoriteIds.has(track.id)
    const next = !wasFavorite

    // Optimistic update, reverted if the write fails
    setFavoriteIds((prev) => {
      const updated = new Set(prev)
      if (next) {
        updated.add(track.id)
      } else {
        updated.delete(track.id)
      }
      return updated
    })

    try {
      await updateTracks([{ ...track, favorite: next }])
      return next
    } catch (e) {
      console.error('VYBE: failed to save favorite', e)
      setFavoriteIds((prev) => {
        const reverted = new Set(prev)
        if (wasFavorite) {
          reverted.add(track.id)
        } else {
          reverted.delete(track.id)
        }
        return reverted
      })
      return false
    }
  }, [favoriteIds])

  return {
    favoriteIds,
    isFavorite: (id) => favoriteIds.has(id),
    toggleFavorite,
  }
}

// Provider component that shares favorites state across components
export function FavoritesProvider({ children }) {
  const favoritesState = useFavorites()
  return (
    <FavoritesContext.Provider value={favoritesState}>
      {children}
    </FavoritesContext.Provider>
  )
}

// Hook to use favorites context (must be used within FavoritesProvider)
export function useFavoritesContext() {
  const context = useContext(FavoritesContext)
  if (!context) {
    throw new Error('useFavoritesContext must be used within FavoritesProvider')
  }
  return context
}
