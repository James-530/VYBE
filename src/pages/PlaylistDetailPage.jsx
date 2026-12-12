import { useState, useEffect, useRef, useCallback } from 'react'
import Header from '../components/Header.jsx'
import { usePlaylistsContext } from '../lib/usePlaylists.jsx'
import { useFavoritesContext } from '../lib/useFavorites.jsx'
import { listTracks } from '../lib/db.js'
import { usePlayer } from '../lib/PlayerContext.jsx'
import { formatDuration } from '../lib/metadata.js'

// Heart icon for favorites (outlined = not favorited)
const HeartIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4">
    <path strokeLinecap="round" strokeLinejoin="round" d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
  </svg>
)

// Heart icon for favorites (filled = favorited)
const HeartFilledIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4">
    <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
  </svg>
)

function PlaylistDetailPage({ playlistId, onBack }) {
  const { removeTrack, playlists, loaded } = usePlaylistsContext()
  const { isFavorite, toggleFavorite } = useFavoritesContext()
  const { playTracks, queue, currentIndex } = usePlayer()
  const [tracks, setTracks] = useState([])
  const [loadingTracks, setLoadingTracks] = useState(false)

  // Find playlist from current playlists state
  const playlist = playlists.find((p) => p && p.id === playlistId)

  // Load tracks when playlist is found and data is loaded
  useEffect(() => {
    // If playlists haven't loaded yet, or playlist not found, do nothing
    if (!loaded || !playlist) {
      return
    }

    let cancelled = false
    const loadData = async () => {
      setLoadingTracks(true)
      try {
        const allTracks = await listTracks()
        const trackIds = playlist.trackIds || []
        const playlistTracks = trackIds
          .map((id) => allTracks.find((t) => t && t.id === id))
          .filter(Boolean)
        if (!cancelled) {
          setTracks(playlistTracks)
          setLoadingTracks(false)
        }
      } catch (e) {
        console.error('VYBE: failed to load playlist detail', e)
        if (!cancelled) setLoadingTracks(false)
      }
    }
    loadData()
    return () => {
      cancelled = true
    }
  }, [playlist, loaded])

  // Play all tracks from this playlist in order
  const handlePlayPlaylist = () => {
    if (tracks.length === 0) return
    playTracks(tracks, 0)
  }

  // Remove track from playlist
  const confirmRemoveTrack = async (trackId) => {
    if (!playlist || !trackId) return
    await removeTrack(playlist.id, trackId)
    setTracks((prev) => prev.filter((t) => t.id !== trackId))
    setShowRemoveConfirm(false)
    setTrackToRemove(null)
  }

  // Ellipsis menu state
  const [openMenuTrackId, setOpenMenuTrackId] = useState(null)
  const [menuPosition, setMenuPosition] = useState({ left: 0, top: 0 })
  const buttonRefs = useRef(new Map())
  const menuRef = useRef(null)

  // Remove confirmation state
  const [showRemoveConfirm, setShowRemoveConfirm] = useState(false)
  const [trackToRemove, setTrackToRemove] = useState(null)

  const handleClickOutside = useCallback((e) => {
    if (openMenuTrackId === null) return
    if (menuRef.current && menuRef.current.contains(e.target)) return
    const buttonEl = buttonRefs.current.get(openMenuTrackId)
    if (buttonEl && !buttonEl.contains(e.target)) {
      setOpenMenuTrackId(null)
    }
  }, [openMenuTrackId])

  useEffect(() => {
    if (openMenuTrackId === null) return
    const handler = (e) => handleClickOutside(e)
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [openMenuTrackId, handleClickOutside])

  // Show spinner only when still waiting for playlist data to load
  if (!loaded || loadingTracks) {
    return (
      <>
        <Header title="Playlist" />
        <button
          type="button"
          onClick={onBack}
          className="fixed top-4 left-4 z-10 rounded-full bg-edge/50 p-2 text-bright shadow-lg"
          aria-label="Back"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 5l-7 7 7 7" />
          </svg>
        </button>
        {!loaded ? (
          <div className="flex flex-1 items-center justify-center p-5">
            <div className="w-8 h-8 animate-spin rounded-full border-2 border-glow border-t-transparent" />
          </div>
        ) : (
          <div className="flex flex-col items-center gap-4 pt-8 px-4">
            <p className="text-lg font-semibold text-bright">Loading playlist...</p>
          </div>
        )}
      </>
    )
  }

  // If loaded but no playlist, show error
  if (!playlist) {
    return (
      <>
        <Header title="Playlist" />
        <button
          type="button"
          onClick={onBack}
          className="fixed top-4 left-4 z-10 rounded-full bg-edge/50 p-2 text-bright shadow-lg"
          aria-label="Back"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 5l-7 7 7 7" />
          </svg>
        </button>
        <div className="flex flex-col items-center gap-4 pt-8">
          <p className="text-lg font-semibold text-bright">Playlist not found</p>
          <button
            type="button"
            onClick={onBack}
            className="rounded-lg bg-glow px-4 py-2 font-semibold text-night"
          >
            Go Back
          </button>
        </div>
      </>
    )
  }

  return (
    <>
      <button
        type="button"
        onClick={onBack}
        className="fixed top-4 left-4 z-10 rounded-full bg-edge/50 p-2 text-bright shadow-lg"
        aria-label="Back"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 5l-7 7 7 7" />
        </svg>
      </button>

      <div className="mt-4 mb-3 px-3">
        <h1 className="text-xl font-semibold text-bright">{playlist.name}</h1>
        <p className="text-sm text-mute">
          {tracks.length} {tracks.length === 1 ? 'track' : 'tracks'}
        </p>
      </div>

      {/* Play button */}
      <button
        type="button"
        onClick={handlePlayPlaylist}
        disabled={tracks.length === 0}
        className="mx-3 mb-4 flex items-center justify-center gap-2 rounded-xl bg-glow px-4 py-3 font-semibold text-night transition-all disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <div className="h-5 w-5">
          <svg viewBox="0 0 24 24" fill="currentColor" className="h-full w-full">
            <polygon points="6,4 6,20 16,12 6,4" />
          </svg>
        </div>
        Play all
      </button>

      {/* Track list */}
      {tracks.length === 0 ? (
        <div className="flex flex-col items-center gap-4 pt-8">
          <p className="text-center text-sm text-mute">
            This playlist is empty. Add tracks from the Library.
          </p>
          <button
            type="button"
            onClick={onBack}
            className="rounded-lg bg-glow px-4 py-2 font-semibold text-night"
          >
            Go Back
          </button>
        </div>
      ) : (
        <div className="space-y-3 px-3">
          {tracks.map((track, index) => {
            const playingThis = queue[currentIndex]?.id === track.id
            return (
              <div key={track.id} className="flex w-full items-center gap-3 rounded-xl bg-panel2 px-3 py-3 min-w-0 overflow-x-hidden">
                <button
                  type="button"
                  onClick={() => playTracks(tracks, index)}
                  className="flex-1 flex items-center gap-3 text-left min-w-0"
                >
                  <div className="flex-none h-10 w-10 items-center justify-center rounded-lg bg-panel text-xs text-mute font-semibold flex">
                    {index + 1}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className={`truncate text-sm font-semibold ${playingThis ? 'text-glow' : 'text-bright'}`}>
                      {track.title}
                    </p>
                    <p className="truncate text-xs text-mute">
                      {track.artist || 'Unknown Artist'}
                      {track.artist && ' • '}
                      {formatDuration(track.duration)}
                    </p>
                  </div>
                  <span className="flex-none text-xs text-mute">{formatDuration(track.duration)}</span>
                </button>

                <button
                  type="button"
                  ref={(el) => buttonRefs.current.set(track.id, el)}
                  onClick={(e) => {
                    e.stopPropagation()
                    const isMenuOpen = openMenuTrackId === track.id
                    const rect = e.currentTarget.getBoundingClientRect()
                    const left = Math.max(8, Math.min(window.innerWidth - 200, rect.right - 192))
                    setMenuPosition({ left, top: rect.bottom + 8 })
                    setOpenMenuTrackId(isMenuOpen ? null : track.id)
                  }}
                  className="flex-none rounded-full p-2 text-mute hover:bg-edge focus:outline-none focus:ring-2 focus:ring-glow"
                  aria-label="More options"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
                    <circle cx="12" cy="12" r="1" strokeLinecap="round" />
                    <circle cx="19" cy="12" r="1" strokeLinecap="round" />
                    <circle cx="5" cy="12" r="1" strokeLinecap="round" />
                  </svg>
                </button>
              </div>
            )
          })}
        </div>
      )}

      {openMenuTrackId !== null && (
        (() => {
          const { left, top } = menuPosition
          const menuHeight = 104 // two items
          const openUpwards = top + menuHeight > window.innerHeight
          const dropdownTop = openUpwards ? Math.max(top - menuHeight - 16, 8) : top
          const track = tracks.find((t) => t.id === openMenuTrackId)
          if (!track) return null
          return (
            <div
              ref={menuRef}
              className="fixed z-50 w-48 rounded-xl bg-panel2 p-2 shadow-xl border border-edge"
              style={{ left, top: dropdownTop }}
            >
              <button
                type="button"
                onClick={() => {
                  toggleFavorite(track)
                  setOpenMenuTrackId(null)
                }}
                className="w-full flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-bright hover:bg-edge"
              >
                {isFavorite(track.id) ? <HeartFilledIcon /> : <HeartIcon />}
                {isFavorite(track.id) ? 'Remove from favorites' : 'Add to favorites'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setTrackToRemove(track)
                  setShowRemoveConfirm(true)
                  setOpenMenuTrackId(null)
                }}
                className="w-full flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-red-400 hover:bg-edge"
              >
                Remove from playlist
              </button>
            </div>
          )
        })()
      )}

      {/* Remove Confirm Modal */}
      {showRemoveConfirm && trackToRemove && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center px-4">
          <div className="bg-panel2 rounded-xl p-4 m-4 max-w-[90vw] w-full">
            <p className="mb-4 text-sm text-bright">
              Remove "{trackToRemove.title}" from "{playlist.name}"?
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowRemoveConfirm(false)
                  setTrackToRemove(null)
                }}
                className="flex-1 rounded-lg bg-edge/30 px-3 py-2 text-sm text-mute font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => confirmRemoveTrack(trackToRemove.id)}
                className="flex-1 rounded-lg bg-red-500/20 px-3 py-2 text-sm text-red-400 font-semibold"
              >
                Remove
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

export default PlaylistDetailPage