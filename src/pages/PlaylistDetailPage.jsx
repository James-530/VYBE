import { useState, useEffect, useRef, useCallback } from 'react'
import Header from '../components/Header.jsx'
import { SkeletonTrackList, SkeletonSectionHeader } from '../components/Skeleton.jsx'
import { usePlaylistsContext } from '../lib/usePlaylists.jsx'
import { useFavoritesContext } from '../lib/useFavorites.jsx'
import { listTracks } from '../lib/db.js'
import { usePlayer } from '../lib/PlayerContext.jsx'
import { formatDuration } from '../lib/metadata.js'
import { useSelection } from '../lib/useSelection.jsx'

// Heart icon for favorites (outlined = not favorited)
const HeartIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4 flex-none">
    <path strokeLinecap="round" strokeLinejoin="round" d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
  </svg>
)

// Heart icon for favorites (filled = favorited)
const HeartFilledIcon = ({ className }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={`h-4 w-4 flex-none ${className || ''}`}>
    <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
  </svg>
)

// Checkbox icon for selection mode (same design as songs library)
const CheckboxIcon = ({ selected }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={`h-6 w-6 flex-none ${selected ? 'text-glow' : 'text-mute'}`}>
    {selected ? (
      <polyline points="20 6 9 17 4 12" strokeLinecap="round" strokeLinejoin="round" />
    ) : (
      <rect x="3" y="3" width="18" height="18" rx="2" strokeLinecap="round" strokeLinejoin="round" />
    )}
  </svg>
)

function PlaylistDetailPage({ playlistId, onBack, showToast }) {
  const { removeTrack, playlists, loaded } = usePlaylistsContext()
  const { isFavorite, toggleFavorite } = useFavoritesContext()
  const { playTracks, queue, currentIndex } = usePlayer()
  const { isSelectionMode, selectedIds, toggleSelect, selectAll, clearSelection, enterSelectionMode, exitSelectionMode, bulkSetFavorite } = useSelection()
  const [tracks, setTracks] = useState([])
  const [loadingTracks, setLoadingTracks] = useState(false)

  // Selection mode helpers
  const pressTimerRef = useRef(null)
  // Timestamp when long-press fired; clicks within ~400ms are suppressed
  const longPressTimeRef = useRef(0)
  const handlePressStart = (track) => {
    if (isSelectionMode) return
    pressTimerRef.current = setTimeout(() => {
      longPressTimeRef.current = Date.now()
      enterSelectionMode(track.id)
    }, 500)
  }
  const handlePressEnd = () => {
    if (pressTimerRef.current) {
      clearTimeout(pressTimerRef.current)
      pressTimerRef.current = null
    }
  }

  // Clear the long-press timer if the page unmounts mid-press
  useEffect(() => () => {
    if (pressTimerRef.current) clearTimeout(pressTimerRef.current)
  }, [])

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
    showToast('Removed from playlist')
  }

  // Remove all selected tracks from playlist
  const confirmBulkRemove = async () => {
    if (!playlist) return
    const selectedTrackIds = tracks.filter((t) => selectedIds.has(t.id)).map((t) => t.id)
    for (const trackId of selectedTrackIds) {
      await removeTrack(playlist.id, trackId)
    }
    setTracks((prev) => prev.filter((t) => !selectedIds.has(t.id)))
    setShowBulkRemoveConfirm(false)
    clearSelection()
    showToast(`${selectedTrackIds.length} track${selectedTrackIds.length > 1 ? 's' : ''} removed`)
  }

  // Ellipsis menu state
  const [openMenuTrackId, setOpenMenuTrackId] = useState(null)
  const [menuPosition, setMenuPosition] = useState({ left: 0, top: 0 })
  const buttonRefs = useRef(new Map())
  const menuRef = useRef(null)

  // Remove confirmation state
  const [showRemoveConfirm, setShowRemoveConfirm] = useState(false)
  const [trackToRemove, setTrackToRemove] = useState(null)
  const [showBulkRemoveConfirm, setShowBulkRemoveConfirm] = useState(false)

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

  // Adjust dropdown position after render with actual dimensions
  useEffect(() => {
    if (openMenuTrackId === null || !menuRef.current) return
    const menu = menuRef.current
    const button = buttonRefs.current.get(openMenuTrackId)
    if (!menu || !button) return

    const adjustPosition = () => {
      const menuWidth = menu.offsetWidth
      const menuHeight = menu.offsetHeight
      const buttonRect = button.getBoundingClientRect()

      // Adjust left position
      const newLeft = Math.max(8, Math.min(window.innerWidth - menuWidth - 8, buttonRect.right - 8))
      if (Math.abs(newLeft - parseFloat(menu.style.left || '0')) > 1) {
        menu.style.left = `${newLeft}px`
      }

      // Adjust top position - open upwards if would overflow bottom
      const newTop = buttonRect.bottom + 8
      const openUpwards = newTop + menuHeight > window.innerHeight
      const dropdownTop = openUpwards ? Math.max(newTop - menuHeight - 16, 8) : newTop
      if (Math.abs(dropdownTop - parseFloat(menu.style.top || '0')) > 1) {
        menu.style.top = `${dropdownTop}px`
      }
    }

    // Use setTimeout to ensure menu is rendered with computed styles
    setTimeout(adjustPosition, 0)
  }, [openMenuTrackId])

  if (!loaded || loadingTracks) {
    return (
      <>
        <Header title="Playlist" subtitle="Digital Frequency" signalDot />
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
        <div className="pt-16 px-4">
          <SkeletonSectionHeader staggerDelay={0} />
          <SkeletonTrackList count={5} staggerBase={100} />
        </div>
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
          <p className="text-lg font-tech text-bright uppercase tracking-wider">playlist not found</p>
          <button
            type="button"
            onClick={onBack}
            className="rounded-lg bg-glow px-4 py-2 font-tech uppercase tracking-wider text-night"
          >
            go back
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
        <p className="text-sm font-tech text-pulse/90 uppercase tracking-wider">
          {tracks.length} {tracks.length === 1 ? 'track' : 'tracks'}
        </p>
      </div>

      {/* Play button */}
      {!isSelectionMode && (
        <button
          type="button"
          onClick={handlePlayPlaylist}
          disabled={tracks.length === 0}
          className="mx-3 mb-4 flex items-center justify-center gap-2 rounded-xl bg-glow px-4 py-3 font-tech uppercase tracking-wider text-night glow-neon transition-all disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <div className="h-5 w-5">
            <svg viewBox="0 0 24 24" fill="currentColor" className="h-full w-full">
              <polygon points="6,4 6,20 16,12 6,4" />
            </svg>
          </div>
          play all
        </button>
      )}

      {/* Track list */}
      {tracks.length === 0 ? (
        <div className="flex flex-col items-center gap-4 pt-8">
          <p className="text-center text-sm font-tech text-pulse/90 uppercase tracking-wider">
            no signal here yet. add tracks from the library.
          </p>
          <button
            type="button"
            onClick={onBack}
            className="rounded-lg bg-glow px-4 py-2 font-tech uppercase tracking-wider text-night"
          >
            go back
          </button>
        </div>
      ) : (
        <div className="stagger space-y-3 px-3">
          {tracks.map((track, index) => {
            const playingThis = queue[currentIndex]?.id === track.id
            const isSelected = selectedIds.has(track.id)
            const isMenuOpen = openMenuTrackId === track.id

            const handleClick = () => {
              // The click right after a long-press must not undo the selection
              if (Date.now() - longPressTimeRef.current < 400) {
                return
              }
              if (isSelectionMode) {
                toggleSelect(track.id)
              } else {
                playTracks(tracks, index)
              }
            }

            return (
              <div
                key={track.id}
                className={`flex w-full items-center gap-3 rounded-xl border border-edge bg-panel2 px-3 py-3 min-w-0 overflow-x-hidden transition-colors duration-150 ${isSelected ? 'border-glow/50 bg-glow/5' : ''}`}
              >
                {isSelectionMode && (
                  <CheckboxIcon selected={isSelected} />
                )}
                <button
                  type="button"
                  onClick={handleClick}
                  onMouseDown={() => handlePressStart(track)}
                  onMouseUp={handlePressEnd}
                  onMouseLeave={handlePressEnd}
                  onTouchStart={() => handlePressStart(track)}
                  onTouchEnd={handlePressEnd}
                  onTouchCancel={handlePressEnd}
                  className="flex-1 flex items-center gap-3 text-left min-w-0"
                >
                  <div className="flex-none h-10 w-10 items-center justify-center rounded-lg bg-panel text-xs text-mute font-semibold flex">
                    {index + 1}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className={`truncate text-sm font-semibold ${playingThis ? 'text-glow glow-neon' : 'text-bright'}`}>
                      {track.title}
                    </p>
                    <p className="truncate text-xs font-tech text-pulse/90 uppercase tracking-wider">
                      {track.artist || 'Unknown Artist'}
                      {track.artist && ' • '}
                      {formatDuration(track.duration)}
                    </p>
                  </div>
                  <span className="font-tech flex-none text-[11px] text-pulse/90 uppercase tracking-wider">
                    {formatDuration(track.duration)}
                  </span>
                </button>

                {!isSelectionMode && (
                  <button
                    type="button"
                    ref={(el) => buttonRefs.current.set(track.id, el)}
                    onClick={(e) => {
                      e.stopPropagation()
                      const rect = e.currentTarget.getBoundingClientRect()
                      setMenuPosition({ left: 0, top: rect.bottom + 8 })
                      setOpenMenuTrackId(isMenuOpen ? null : track.id)
                    }}
                    className="flex-none rounded-full p-2 text-pulse/70 hover:bg-edge hover:text-glow focus:outline-none focus-visible:ring-2 focus-visible:ring-glow"
                    aria-label="More options"
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
                      <circle cx="12" cy="12" r="1" strokeLinecap="round" />
                      <circle cx="19" cy="12" r="1" strokeLinecap="round" />
                      <circle cx="5" cy="12" r="1" strokeLinecap="round" />
                    </svg>
                  </button>
                )}
              </div>
            )
          })}

          {/* Selection Toolbar */}
          {isSelectionMode && selectedIds.size > 0 && (
            <div className="fixed bottom-0 left-0 right-0 z-50 px-3 pb-3 pt-2 bg-gradient-to-t from-panel2/95 to-transparent backdrop-blur-sm border-t border-edge">
              <div className="flex flex-wrap items-center justify-between gap-2 max-w-screen-md mx-auto min-w-0">
                <span className="text-sm font-tech text-pulse/90 uppercase tracking-wider px-2 truncate">
                  {selectedIds.size} selected
                </span>
                <div className="flex flex-wrap gap-2 min-w-0">
                  <button
                    type="button"
                    onClick={() => selectAll(tracks.map(t => t.id))}
                    className="rounded-lg bg-glow px-3 py-1.5 text-xs font-tech uppercase tracking-wider text-night"
                  >
                    select all
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const selectedTracks = tracks.filter(t => selectedIds.has(t.id))
                      if (selectedTracks.length > 0) {
                        playTracks(selectedTracks, 0)
                        clearSelection()
                      }
                    }}
                    className="rounded-lg bg-panel px-3 py-1.5 text-xs font-tech uppercase tracking-wider text-bright hover:bg-edge"
                  >
                    play
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const selectedTracks = tracks.filter(t => selectedIds.has(t.id))
                      if (selectedTracks.length > 0) {
                        // If any selected track is not favorited, favorite all; otherwise unfavorite all
                        const anyUnfavorited = selectedTracks.some(t => !isFavorite(t.id))
                        bulkSetFavorite(selectedTracks, anyUnfavorited)
                        showToast(`${selectedTracks.length} ${anyUnfavorited ? 'added to' : 'removed from'} favorites`)
                      }
                    }}
                    className="rounded-lg bg-panel px-3 py-1.5 text-xs font-tech uppercase tracking-wider text-bright hover:bg-edge flex items-center gap-1"
                  >
                    {selectedIds.size > 0 && tracks.filter(t => selectedIds.has(t.id)).every(t => isFavorite(t.id)) ? (
                      <HeartFilledIcon className="h-4 w-4" />
                    ) : (
                      <HeartIcon className="h-4 w-4" />
                    )}
                    <span>
                      {selectedIds.size > 0 && tracks.filter(t => selectedIds.has(t.id)).every(t => isFavorite(t.id)) ? 'unfavorite' : 'favorite'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowBulkRemoveConfirm(true)}
                    className="rounded-lg bg-red-500/20 px-3 py-1.5 text-xs font-tech uppercase tracking-wider text-red-400 hover:bg-red-500/30"
                  >
                    remove
                  </button>
                  <button
                    type="button"
                    onClick={clearSelection}
                    className="rounded-lg bg-edge/30 px-3 py-1.5 text-xs font-tech uppercase tracking-wider text-pulse/70"
                  >
                    cancel
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {openMenuTrackId !== null && (
        (() => {
          const track = tracks.find((t) => t.id === openMenuTrackId)
          if (!track) return null
          return (
            <div
              ref={menuRef}
              className="fixed z-50 min-w-48 max-w-[80vw] rounded-xl bg-panel2 p-2 shadow-xl border border-edge"
              style={{ left: '0px', top: menuPosition.top }}
            >
              <button
                type="button"
                onClick={() => {
                  const track = tracks.find((t) => t.id === openMenuTrackId)
                  if (track) {
                    showToast(isFavorite(track.id) ? 'Removed from favorites' : 'Added to favorites')
                    toggleFavorite(track)
                  }
                  setOpenMenuTrackId(null)
                }}
                className="w-full flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-tech uppercase tracking-wider text-bright hover:bg-edge focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow"
                aria-label={track ? (isFavorite(track.id) ? 'Remove from favorites' : 'Add to favorites') : ''}
              >
                {track && (isFavorite(track.id) ? (
                  <HeartFilledIcon className="text-glow" />
                ) : (
                  <HeartIcon />
                ))}
                <span className="block">{track ? (isFavorite(track.id) ? 'Remove from favorites' : 'Add to favorites') : ''}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setTrackToRemove(track)
                  setShowRemoveConfirm(true)
                  setOpenMenuTrackId(null)
                }}
                className="w-full flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-tech uppercase tracking-wider text-red-400 hover:bg-edge focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow"
                aria-label={`Remove from playlist: ${track.title}`}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4 flex-none" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                </svg>
                <span>Remove from playlist</span>
              </button>
            </div>
          )
        })()
      )}

      {/* Remove Confirm Modal */}
      {showRemoveConfirm && trackToRemove && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center px-4">
          <div className="bg-panel2 rounded-xl p-4 m-4 max-w-[90vw] w-full">
            <p className="mb-4 text-sm font-tech uppercase tracking-wider text-bright">
              remove "{trackToRemove.title}" from "{playlist.name}"?
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowRemoveConfirm(false)
                  setTrackToRemove(null)
                }}
                className="flex-1 rounded-lg bg-edge/30 px-3 py-2 text-sm font-tech uppercase tracking-wider text-pulse/70"
              >
                cancel
              </button>
              <button
                type="button"
                onClick={() => confirmRemoveTrack(trackToRemove.id)}
                className="flex-1 rounded-lg bg-red-500/20 px-3 py-2 text-sm font-tech uppercase tracking-wider text-red-400"
              >
                remove
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Bulk remove confirm modal */}
      {showBulkRemoveConfirm && selectedIds.size > 0 && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center px-4">
          <div className="bg-panel2 rounded-xl p-4 m-4 max-w-[90vw] w-full">
            <p className="mb-4 text-sm font-tech uppercase tracking-wider text-bright">
              remove {selectedIds.size} track{selectedIds.size > 1 ? 's' : ''} from "{playlist.name}"?
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowBulkRemoveConfirm(false)
                  exitSelectionMode()
                }}
                className="flex-1 rounded-lg bg-edge/30 px-3 py-2 text-sm font-tech uppercase tracking-wider text-pulse/70"
              >
                cancel
              </button>
              <button
                type="button"
                onClick={confirmBulkRemove}
                className="flex-1 rounded-lg bg-red-500/20 px-3 py-2 text-sm font-tech uppercase tracking-wider text-red-400"
              >
                remove
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

export default PlaylistDetailPage