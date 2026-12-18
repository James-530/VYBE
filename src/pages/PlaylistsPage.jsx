import { useState, useRef, useEffect, useCallback } from 'react'
import { usePlaylistsContext } from '../lib/usePlaylists.jsx'
import Header from '../components/Header.jsx'
import { SkeletonPlaylistItem, SkeletonHeader } from '../components/Skeleton.jsx'

// Plus icon
const PlusIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5">
    <path d="M12 5v14M5 12h14" strokeLinecap="round" strokeLinejoin="round" />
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

// Trash/bin icon for delete
const TrashIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
    <path strokeLinecap="round" strokeLinejoin="round" d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
  </svg>
)

function PlaylistsPage({ onPlaylistTap, showToast }) {
  const [showNewPlaylist, setShowNewPlaylist] = useState(false)
  const [newPlaylistName, setNewPlaylistName] = useState('')
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [playlistToDelete, setPlaylistToDelete] = useState(null)
  const [opening, setOpening] = useState(true)
  const inputRef = useRef(null)
  const modalRef = useRef(null)
  const { create, delete: deletePlaylist, playlists, loaded } = usePlaylistsContext()

  // Dropdown menu state (following LibraryPage pattern)
  const [openMenuPlaylistId, setOpenMenuPlaylistId] = useState(null)
  const [menuPosition, setMenuPosition] = useState({ left: 0, top: 0 })
  const buttonRefs = useRef(new Map())
  const menuRef = useRef(null)

  // 300ms skeleton on every tab open (repeat visits too, since loaded is cached in context)
  useEffect(() => {
    const timer = setTimeout(() => setOpening(false), 300)
    return () => clearTimeout(timer)
  }, [])

  // Close menu when clicking outside (but not on the menu itself)
  const handleClickOutside = useCallback((e) => {
    if (openMenuPlaylistId === null) return
    if (menuRef.current && menuRef.current.contains(e.target)) return
    const buttonEl = buttonRefs.current.get(openMenuPlaylistId)
    if (buttonEl && !buttonEl.contains(e.target)) {
      setOpenMenuPlaylistId(null)
    }
  }, [openMenuPlaylistId])

  useEffect(() => {
    if (openMenuPlaylistId !== null) {
      document.addEventListener('mousedown', handleClickOutside)
    }
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [openMenuPlaylistId, handleClickOutside])

  // Focus input when modal opens
  useEffect(() => {
    if (showNewPlaylist && inputRef.current) {
      inputRef.current.focus()
    }
  }, [showNewPlaylist])

  // Close modal when clicking outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (modalRef.current && !modalRef.current.contains(e.target)) {
        setShowNewPlaylist(false)
        setNewPlaylistName('')
      }
    }

    if (showNewPlaylist) {
      document.addEventListener('mousedown', handleClickOutside)
    }
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [showNewPlaylist])

  // Adjust dropdown position after render with actual dimensions
  useEffect(() => {
    if (openMenuPlaylistId === null || !menuRef.current) return
    const menu = menuRef.current
    const button = buttonRefs.current.get(openMenuPlaylistId)
    if (!menu || !button) return

    const adjustPosition = () => {
      const menuWidth = menu.offsetWidth
      const menuHeight = menu.offsetHeight
      const buttonRect = button.getBoundingClientRect()

      // Calculate left position (stay within viewport)
      const newLeft = Math.max(8, Math.min(window.innerWidth - menuWidth - 8, buttonRect.right - 8))
      if (Math.abs(newLeft - parseFloat(menu.style.left || '0')) > 1) {
        menu.style.left = `${newLeft}px`
      }

      // Calculate top position (check if menu would overflow bottom, open upwards if so)
      const newTop = menuPosition.top
      const openUpwards = newTop + menuHeight + 16 > window.innerHeight
      const dropdownTop = openUpwards ? Math.max(newTop - menuHeight - 16, 8) : newTop
      if (Math.abs(dropdownTop - parseFloat(menu.style.top || '0')) > 1) {
        menu.style.top = `${dropdownTop}px`
      }
    }

    // Use timeout to ensure menu is rendered with computed styles
    setTimeout(adjustPosition, 0)
  }, [openMenuPlaylistId])

  const handleCreatePlaylist = async () => {
    const trimmedName = newPlaylistName.trim()

    // Validate empty input
    if (!trimmedName) {
      return
    }

    // Check for duplicate name
    const lowerName = trimmedName.toLowerCase()
    const isDuplicate = playlists.some(pl => pl.name.toLowerCase() === lowerName)
    if (isDuplicate) {
      return
    }

    try {
      await create(trimmedName)
      showToast('Playlist created')
      setNewPlaylistName('')
      setShowNewPlaylist(false)
    } catch (e) {
      console.error('VYBE: failed to create playlist', e)
      showToast('Failed to create playlist')
    }
  }

  const confirmDelete = async () => {
    if (!playlistToDelete) return
    try {
      await deletePlaylist(playlistToDelete.id)
    } catch (e) {
      console.error('VYBE: failed to delete playlist', e)
    }
    setShowDeleteConfirm(false)
    setPlaylistToDelete(null)
  }

  return (
    <>
      {!loaded || opening ? (
        <SkeletonHeader staggerDelay={0} />
      ) : (
        <Header
          title="Playlists"
          subtitle="Digital Frequency — Your collections"
          signalDot
        />
      )}

      {!loaded || opening ? (
        <div className="space-y-3 px-5 pt-3">
          {/* "+ new playlist" dashed button skeleton - matches real button layout */}
          <div
            className="w-full rounded-xl border border-dashed border-edge py-4"
            aria-hidden="true"
          >
            <div className="flex items-center justify-center gap-2">
              <div className="h-5 w-5 rounded bg-edge skeleton-animate" style={{ animationDelay: '0ms' }} />
              <div className="h-4 w-24 rounded bg-edge skeleton-animate" style={{ animationDelay: '100ms' }} />
            </div>
          </div>
          {[1, 2, 3, 4, 5].map((_, i) => (
            <SkeletonPlaylistItem key={i} staggerDelay={200 + i * 200} />
          ))}
        </div>
      ) : (
        <div className="stagger space-y-3 px-5 pt-3 safe-bottom">
          <button
            type="button"
            onClick={() => setShowNewPlaylist(true)}
            className="w-full rounded-xl border border-dashed border-edge py-4 font-tech text-glow uppercase tracking-wider"
          >
            <span className="flex items-center justify-center gap-2">
              <PlusIcon />
              + new playlist
            </span>
          </button>

          {playlists.length === 0 ? (
            <div className="flex flex-col items-center gap-4 pt-8">
              <p className="text-center text-sm font-tech text-pulse/90 uppercase tracking-wider">
                no signal received yet
              </p>
            </div>
          ) : (
            playlists.map((pl) => {
              const isMenuOpen = openMenuPlaylistId === pl.id
              return (
                <div
                  key={pl.id}
                  className="flex w-full items-center gap-3 rounded-xl border border-edge bg-panel2 px-4 py-4 overflow-hidden hover:bg-panel3/50 transition-colors duration-150"
                >
                  <button
                    type="button"
                    className="flex-1 flex items-center gap-3 text-left"
                    onClick={() => onPlaylistTap?.(pl.id)}
                  >
                    <div className="relative h-12 w-12 shrink-0 rounded-lg bg-gradient-to-br from-panel2 to-edge overflow-hidden">
                      <div className="absolute inset-0 grid-texture opacity-20" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-tech text-bright truncate text-base">{pl.name}</p>
                      <p className="text-xs font-tech text-pulse/90 uppercase tracking-wider">
                        {pl.trackIds?.length || 0} tracks
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    ref={(el) => {
                      buttonRefs.current.set(pl.id, el)
                    }}
                    onClick={(e) => {
                      e.stopPropagation()
                      const rect = e.currentTarget.getBoundingClientRect()
                      setMenuPosition({ left: 0, top: rect.bottom + 8 })
                      setOpenMenuPlaylistId(isMenuOpen ? null : pl.id)
                    }}
                    className="flex-none rounded-full p-2 text-pulse/70 hover:text-glow hover:bg-edge focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow"
                    aria-label="More options"
                  >
                    <EllipsisIcon />
                  </button>
                </div>
              )
            })
          )}
        </div>
      )}

      {/* New Playlist Modal */}
      {showNewPlaylist && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center px-4">
          <div
            ref={modalRef}
            className="menu-enter bg-panel2 rounded-xl p-4 m-4 max-w-[90vw] w-full"
            role="dialog"
            aria-modal="true"
            aria-labelledby="new-playlist-title"
          >
            <h2 id="new-playlist-title" className="mb-4 text-base font-tech text-bright uppercase tracking-wider">
              create playlist
            </h2>

            <div className="mb-4">
              <label htmlFor="playlist-name" className="sr-only">
                Playlist name
              </label>
              <input
                id="playlist-name"
                ref={inputRef}
                type="text"
                value={newPlaylistName}
                onChange={(e) => setNewPlaylistName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    handleCreatePlaylist()
                  }
                  // Esc key
                  if (e.key === 'Escape') {
                    setShowNewPlaylist(false)
                    setNewPlaylistName('')
                  }
                }}
                placeholder="Playlist name"
                className="w-full rounded-lg bg-panel px-3 py-2 font-tech text-bright outline-none focus-visible:ring-2 focus-visible:ring-glow"
                aria-invalid={newPlaylistName.trim() === '' && showNewPlaylist}
              />
              {newPlaylistName.trim() === '' && showNewPlaylist && (
                <p className="mt-1 text-xs font-tech text-pulse/90 uppercase tracking-wider" role="alert">
                  name cannot be empty
                </p>
              )}
              {playlists.some(pl => pl.name.toLowerCase() === newPlaylistName.trim().toLowerCase()) && newPlaylistName.trim() !== '' && (
                <p className="mt-1 text-xs font-tech text-pulse/90 uppercase tracking-wider" role="alert">
                  a playlist with this name already exists
                </p>
              )}
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowNewPlaylist(false)
                  setNewPlaylistName('')
                }}
                className="flex-1 rounded-lg bg-edge/30 px-3 py-2 text-sm text-pulse/70 font-tech uppercase tracking-wider"
              >
                cancel
              </button>
              <button
                type="button"
                onClick={handleCreatePlaylist}
                disabled={newPlaylistName.trim() === '' || playlists.some(pl => pl.name.toLowerCase() === newPlaylistName.trim().toLowerCase())}
                className="flex-1 rounded-lg bg-glow px-3 py-2 disabled:opacity-50 disabled:cursor-not-allowed text-night font-tech uppercase tracking-wider"
              >
                create
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dropdown menu overlay (fixed position, outside cards) */}
      {openMenuPlaylistId !== null && (
        (() => {
          return (
            <div
              ref={menuRef}
              className="menu-enter fixed z-50 min-w-48 max-w-[80vw] rounded-xl bg-panel2 p-2 shadow-xl border border-edge"
              style={{ left: '0px', top: menuPosition.top }}
            >
              <button
                type="button"
                onClick={() => {
                  const pl = playlists.find(p => p.id === openMenuPlaylistId)
                  if (pl) {
                    setPlaylistToDelete(pl)
                    setShowDeleteConfirm(true)
                  }
                  setOpenMenuPlaylistId(null)
                }}
                className="w-full px-3 py-2 text-left text-sm text-red-400 hover:bg-panel rounded-lg flex items-center gap-2"
              >
                <TrashIcon />
                <span>Delete</span>
              </button>
            </div>
          )
        })()
      )}

      {/* Delete Confirm Modal */}
      {showDeleteConfirm && playlistToDelete && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center px-4">
          <div className="menu-enter bg-panel2 rounded-xl p-4 m-4 max-w-[90vw] w-full">
            <p className="mb-4 text-sm font-tech text-bright uppercase tracking-wider">
              delete "{playlistToDelete.name}"?
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowDeleteConfirm(false)
                  setPlaylistToDelete(null)
                }}
                className="flex-1 rounded-lg bg-edge/30 px-3 py-2 text-sm text-pulse/70 font-tech uppercase tracking-wider"
              >
                cancel
              </button>
              <button
                type="button"
                onClick={confirmDelete}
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

export default PlaylistsPage