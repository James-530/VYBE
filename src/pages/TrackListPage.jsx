import { useState, useEffect, useRef, useCallback } from 'react'
import { SkeletonBase, SkeletonButton, SkeletonTrackList } from '../components/Skeleton.jsx'
import { formatDuration } from '../lib/metadata.js'
import { usePlayer } from '../lib/PlayerContext.jsx'
import { UNKNOWN_ARTIST } from '../lib/library.js'
import { usePlaylistsContext } from '../lib/usePlaylists.jsx'
import { useFavoritesContext } from '../lib/useFavorites.jsx'
import { deleteTrack } from '../lib/db.js'
import { useSelection } from '../lib/useSelection.jsx'

// Trash/bin icon
const TrashIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
    <path strokeLinecap="round" strokeLinejoin="round" d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
  </svg>
)

// Checkbox icons for selection mode (same design as songs library)
const CheckboxIcon = ({ selected }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={`h-6 w-6 flex-none ${selected ? 'text-glow' : 'text-mute'}`}>
    {selected ? (
      <polyline points="20 6 9 17 4 12" strokeLinecap="round" strokeLinejoin="round" />
    ) : (
      <rect x="3" y="3" width="18" height="18" rx="2" strokeLinecap="round" strokeLinejoin="round" />
    )}
  </svg>
)

// Heart icons
const HeartIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4 flex-none">
    <path strokeLinecap="round" strokeLinejoin="round" d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
  </svg>
)

const HeartFilledIcon = ({ className }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={`h-4 w-4 flex-none ${className || ''}`}>
    <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
  </svg>
)

// Three-dot ellipsis icon (filled)
const EllipsisIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5">
    <circle cx="5" cy="12" r="2" />
    <circle cx="12" cy="12" r="2" />
    <circle cx="19" cy="12" r="2" />
  </svg>
)

function TrackListPage({ title, subtitle, tracks, onBack, onTrackDeleted, showToast }) {
  const [ready, setReady] = useState(false)
  const [openMenuTrackId, setOpenMenuTrackId] = useState(null)
  const [menuPosition, setMenuPosition] = useState({ left: 0, top: 0 })
  const buttonRefs = useRef(new Map())
  const menuRef = useRef(null)
  const pressTimerRef = useRef(null)
  // Timestamp of the last long-press (suppress clicks within ~400ms after)
  const longPressTimeRef = useRef(0)
  const { playTracks, queue, currentIndex } = usePlayer()
  const { playlists, addTrack } = usePlaylistsContext()
  const { isFavorite, toggleFavorite } = useFavoritesContext()
  const {
    isSelectionMode,
    selectedIds,
    toggleSelect,
    selectAll,
    clearSelection,
    enterSelectionMode,
    exitSelectionMode,
    bulkSetFavorite,
    bulkDelete,
  } = useSelection()

  const [showPlaylistPicker, setShowPlaylistPicker] = useState(false)
  const [tracksToAdd, setTracksToAdd] = useState([])
  // For single-track context menu
  const [singleTrackToAdd, setSingleTrackToAdd] = useState(null)
  const [showDeleteMenuConfirm, setShowDeleteMenuConfirm] = useState(false)
  const [trackToDeleteMenu, setTrackToDeleteMenu] = useState(null)
  const [showBulkDeleteConfirm, setShowBulkDeleteConfirm] = useState(false)

  const confirmDeleteMenuTrack = async () => {
    if (!trackToDeleteMenu) return
    try {
      await deleteTrack(trackToDeleteMenu.id)
      if (onTrackDeleted) onTrackDeleted(trackToDeleteMenu.id)
      showToast('Track deleted')
    } catch (e) {
      console.error('VYBE: failed to delete track', e)
    }
    setShowDeleteMenuConfirm(false)
    setTrackToDeleteMenu(null)
    setOpenMenuTrackId(null)
  }

  const confirmBulkDelete = async () => {
    setShowBulkDeleteConfirm(false)
    try {
      const deletedIds = await bulkDelete()
      if (onTrackDeleted) {
        deletedIds.forEach((id) => onTrackDeleted(id))
      }
      showToast(`${deletedIds.length} track${deletedIds.length > 1 ? 's' : ''} deleted`)
    } catch (e) {
      console.error('VYBE: failed to delete tracks', e)
    }
  }

  const handleClickOutside = useCallback((e) => {
    if (openMenuTrackId === null) return
    if (menuRef.current && menuRef.current.contains(e.target)) return
    const buttonEl = buttonRefs.current.get(openMenuTrackId)
    if (buttonEl && !buttonEl.contains(e.target)) {
      setOpenMenuTrackId(null)
    }
  }, [openMenuTrackId])

  useEffect(() => {
    if (openMenuTrackId !== null) {
      document.addEventListener('mousedown', handleClickOutside)
    }
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [openMenuTrackId, handleClickOutside])

  // Clear the long-press timer if the page unmounts mid-press
  useEffect(() => () => {
    if (pressTimerRef.current) window.clearTimeout(pressTimerRef.current)
  }, [])

  // Adjust track menu position after it renders with actual width and height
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

    // Use timeout to ensure menu is rendered with computed styles
    setTimeout(adjustPosition, 0)
  }, [openMenuTrackId])

  // Play all tracks
  const handlePlayAll = () => {
    if (tracks.length > 0) playTracks(tracks, 0)
  }

  // Brief skeleton when opening the page (data arrives as props)
  useEffect(() => {
    const timer = window.setTimeout(() => setReady(true), 300)
    return () => window.clearTimeout(timer)
  }, [])

  if (!ready) {
    return (
      <div className="px-3 pt-4">
        <div className="mb-3">
          <SkeletonBase className="h-6 w-2/3 rounded bg-edge" delay={0} />
          <SkeletonBase className="mt-2 h-4 w-1/3 rounded bg-edge" delay={50} />
        </div>
        <SkeletonButton staggerDelay={100} />
        <SkeletonTrackList count={5} staggerBase={150} />
      </div>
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

      <div className="mb-3 px-3">
        <h1 className="text-xl font-semibold text-bright">{title}</h1>
        <p className="text-sm font-tech text-pulse/90 uppercase tracking-wider">
          {subtitle} · {tracks.length} {tracks.length === 1 ? 'track' : 'tracks'}
        </p>
      </div>

      {/* Play all button */}
      <button
        type="button"
        onClick={handlePlayAll}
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

      {/* Track list */}
      {tracks.length === 0 ? (
        <div className="flex flex-col items-center gap-4 pt-8">
          <p className="text-center text-sm font-tech text-pulse/90 uppercase tracking-wider">no signal yet</p>
          <button
            type="button"
            onClick={onBack}
            className="rounded-lg bg-glow px-4 py-2 font-tech uppercase tracking-wider text-night"
          >
            go back
          </button>
        </div>
      ) : (
        <div className="stagger space-y-3 px-3 min-w-0 overflow-x-hidden safe-bottom">
          {tracks.map((track, index) => {
            const playingThis = queue[currentIndex]?.id === track.id
            const isMenuOpen = openMenuTrackId === track.id
            const isSelected = selectedIds.has(track.id)

            const handleClick = () => {
              // Suppress clicks within ~400ms after a long-press to avoid ghost-click
              if (Date.now() - longPressTimeRef.current < 400) {
                return
              }
              if (isSelectionMode) {
                toggleSelect(track.id)
              } else {
                playTracks(tracks, index)
              }
            }

            const handlePressStart = () => {
              if (isSelectionMode) return
              pressTimerRef.current = window.setTimeout(() => {
                longPressTimeRef.current = Date.now()
                enterSelectionMode(track.id)
              }, 500)
            }

            const handlePressEnd = () => {
              if (pressTimerRef.current) {
                window.clearTimeout(pressTimerRef.current)
                pressTimerRef.current = null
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
                  onMouseDown={handlePressStart}
                  onMouseUp={handlePressEnd}
                  onMouseLeave={handlePressEnd}
                  onTouchStart={handlePressStart}
                  onTouchEnd={handlePressEnd}
                  onTouchCancel={handlePressEnd}
                  className="flex-1 flex items-center gap-3 text-left min-w-0"
                >
                  <div className="relative flex-none h-12 w-12 shrink-0 rounded-lg bg-gradient-to-br from-panel2 to-edge overflow-hidden">
                    <div className="absolute inset-0 grid-texture opacity-20" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className={`truncate text-sm font-semibold ${playingThis ? 'text-glow glow-neon' : 'text-bright'}`}>
                      {track.title}
                    </p>
                    <p className="truncate text-xs font-tech text-pulse/90 uppercase tracking-wider">
                      {track.artist || UNKNOWN_ARTIST}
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
                    className="flex-none rounded-full p-2 text-pulse/70 hover:bg-edge hover:text-glow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow"
                    aria-label="More options"
                  >
                    <EllipsisIcon />
                  </button>
                )}
              </div>
            )
          })}
        </div>
      )}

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
                    setTracksToAdd(selectedTracks)
                    setShowPlaylistPicker(true)
                  }
                }}
                className="rounded-lg bg-panel px-3 py-1.5 text-xs font-tech uppercase tracking-wider text-bright hover:bg-edge"
              >
                Add to Playlist
              </button>
              <button
                type="button"
                onClick={() => {
                  const selectedTracks = tracks.filter(t => selectedIds.has(t.id))
                  if (selectedTracks.length > 0) {
                    const anyUnfavorited = selectedTracks.some(t => !isFavorite(t.id))
                    bulkSetFavorite(selectedTracks, anyUnfavorited)
                    showToast(`${selectedTracks.length} ${anyUnfavorited ? 'added to' : 'removed from'} favorites`)
                  }
                }}
                className="rounded-lg bg-panel px-3 py-1.5 text-xs font-tech uppercase tracking-wider text-bright hover:bg-edge flex items-center gap-1"
              >
                {selectedIds.size > 0 && tracks.filter(t => selectedIds.has(t.id)).every(t => isFavorite(t.id)) ? <HeartFilledIcon className="h-4 w-4" /> : <HeartIcon className="h-4 w-4" />}
                <span>{selectedIds.size > 0 && tracks.filter(t => selectedIds.has(t.id)).every(t => isFavorite(t.id)) ? 'unfavorite' : 'favorite'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowBulkDeleteConfirm(true)}
                className="rounded-lg bg-red-500/20 px-3 py-1.5 text-xs font-tech uppercase tracking-wider text-red-400 hover:bg-red-500/30"
              >
                delete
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

      {/* Dropdown menu overlay (fixed position, outside cards) */}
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
                    setSingleTrackToAdd(track)
                    setShowPlaylistPicker(true)
                  }
                  setOpenMenuTrackId(null)
                }}
                className="w-full px-3 py-2 text-left text-sm text-bright hover:bg-panel rounded-lg flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4 flex-none" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 5v14M5 12h14" />
                </svg>
                <span>Add to playlist</span>
              </button>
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
                className="w-full px-3 py-2 text-left text-sm text-bright hover:bg-panel rounded-lg flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow"
              >
                {isFavorite(openMenuTrackId) ? <HeartFilledIcon className="text-glow" /> : <HeartIcon />}
                <span>
                  {isFavorite(openMenuTrackId) ? 'Remove from favorites' : 'Add to favorites'}
                </span>
              </button>
              <hr className="border-edge/30 my-1" />
              <button
                type="button"
                onClick={() => {
                  const track = tracks.find((t) => t.id === openMenuTrackId)
                  if (track) {
                    setTrackToDeleteMenu(track)
                    setShowDeleteMenuConfirm(true)
                  }
                  setOpenMenuTrackId(null)
                }}
                className="w-full px-3 py-2 text-left text-sm text-red-400 hover:bg-panel rounded-lg flex items-center gap-2"
              >
                <TrashIcon aria-hidden="true" />
                <span>Delete</span>
              </button>
            </div>
          )
        })()
      )}

      {/* Playlist picker modal */}
      {showPlaylistPicker && (tracksToAdd.length > 0 || singleTrackToAdd) && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center px-4">
          <div className="max-h-[85dvh] overflow-y-auto bg-panel2 rounded-xl p-4 m-4 max-w-[90vw] w-full">
            <p className="mb-3 text-base font-tech text-bright break-words uppercase tracking-wider">
              add {singleTrackToAdd ? 1 : tracksToAdd.length} track{singleTrackToAdd || tracksToAdd.length > 1 ? 's' : ''} to:
            </p>

            {playlists.length === 0 ? (
              <p className="text-center text-sm font-tech text-pulse/90 mb-3 uppercase tracking-wider">
                no playlists yet. create one from the playlists page.
              </p>
            ) : (
              <ul className="mb-3 space-y-2 min-w-0 w-full max-h-64 overflow-y-auto">
                {playlists.map((pl) => (
                  <li key={pl.id} className="min-w-0">
                    <button
                      type="button"
                      onClick={() => {
                        const tracks = singleTrackToAdd ? [singleTrackToAdd] : tracksToAdd
                        for (const track of tracks) {
                          addTrack(pl.id, track.id)
                        }
                        setTracksToAdd([])
                        setSingleTrackToAdd(null)
                        setShowPlaylistPicker(false)
                        showToast(`${tracks.length} track${tracks.length > 1 ? 's' : ''} added`)
                        exitSelectionMode()
                      }}
                      className="w-full rounded-lg bg-panel px-3 py-2 text-left text-sm text-bright hover:bg-edge flex items-center gap-2"
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4 flex-none">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 19V6l12-5v13M9 19l-6-5 6-5" />
                      </svg>
                      <span>{pl.name}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setTracksToAdd([])
                  setSingleTrackToAdd(null)
                  setShowPlaylistPicker(false)
                  exitSelectionMode()
                }}
                className="flex-1 rounded-lg bg-edge/30 px-3 py-2 text-sm text-pulse/70 font-tech uppercase tracking-wider"
              >
                cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete confirmation popup */}
      {showDeleteMenuConfirm && trackToDeleteMenu && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center px-4">
          <div className="bg-panel2 rounded-xl p-4 m-4 max-w-[90vw] w-full">
            <p className="mb-4 text-sm font-tech text-bright uppercase tracking-wider">
              delete "{trackToDeleteMenu.title}"?
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowDeleteMenuConfirm(false)
                  setTrackToDeleteMenu(null)
                  setOpenMenuTrackId(null)
                }}
                className="flex-1 rounded-lg bg-edge/30 px-3 py-2 text-sm text-pulse/70 font-tech uppercase tracking-wider"
              >
                cancel
              </button>
              <button
                type="button"
                onClick={confirmDeleteMenuTrack}
                className="flex-1 rounded-lg bg-red-500/20 px-3 py-2 text-sm text-red-400 font-tech uppercase tracking-wider"
              >
                delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk delete confirmation popup */}
      {showBulkDeleteConfirm && selectedIds.size > 0 && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center px-4">
          <div className="bg-panel2 rounded-xl p-4 m-4 max-w-[90vw] w-full">
            <p className="mb-4 text-sm font-tech text-bright uppercase tracking-wider">
              delete {selectedIds.size} track{selectedIds.size > 1 ? 's' : ''}? this cannot be undone
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowBulkDeleteConfirm(false)
                  exitSelectionMode()
                }}
                className="flex-1 rounded-lg bg-edge/30 px-3 py-2 text-sm text-pulse/70 font-tech uppercase tracking-wider"
              >
                cancel
              </button>
              <button
                type="button"
                onClick={confirmBulkDelete}
                className="flex-1 rounded-lg bg-red-500/20 px-3 py-2 text-sm text-red-400 font-tech uppercase tracking-wider"
              >
                delete
              </button>
            </div>
          </div>
        </div>
      )}

      </>
  )
}

export default TrackListPage