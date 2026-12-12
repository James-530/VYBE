import { useState, useRef, useEffect } from 'react'
import Header from '../components/Header.jsx'
import { usePlaylistsContext } from '../lib/usePlaylists.jsx'

// Plus icon
const PlusIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5">
    <path d="M12 5v14M5 12h14" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

// Trash/bin icon for delete
const TrashIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
    <path strokeLinecap="round" strokeLinejoin="round" d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
  </svg>
)

function PlaylistsPage({ onPlaylistTap }) {
  const [showNewPlaylist, setShowNewPlaylist] = useState(false)
  const [newPlaylistName, setNewPlaylistName] = useState('')
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [playlistToDelete, setPlaylistToDelete] = useState(null)
  const inputRef = useRef(null)
  const modalRef = useRef(null)
  const { create, delete: deletePlaylist, playlists, loaded } = usePlaylistsContext()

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
        // Click is outside the modal content, close it
        setShowNewPlaylist(false)
        setNewPlaylistName('')
      }
    }

    if (showNewPlaylist) {
      document.addEventListener('mousedown', handleClickOutside)
    }
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [showNewPlaylist])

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
      setNewPlaylistName('')
      setShowNewPlaylist(false)
    } catch (e) {
      console.error('VYBE: failed to create playlist', e)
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
      <Header title="Playlists" subtitle="Your collections" />

      {!loaded && (
        <div className="px-4 pt-4">
          <p className="text-sm text-mute">Loading...</p>
        </div>
      )}

      {loaded && (
        <div className="space-y-3 px-5">
          <button
            type="button"
            onClick={() => setShowNewPlaylist(true)}
            className="w-full rounded-xl border border-dashed border-edge py-4 font-semibold text-glow"
          >
            <span className="flex items-center justify-center gap-2">
              <PlusIcon />
              + New playlist
            </span>
          </button>

          {playlists.length === 0 ? (
            <div className="flex flex-col items-center gap-4 pt-8">
              <p className="text-center text-sm text-mute">
                No playlists yet. Create your first playlist!
              </p>
            </div>
          ) : (
            playlists.map((pl) => (
              <div key={pl.id} className="flex w-full items-center gap-3 rounded-xl bg-panel2 px-4 py-4">
                <button
                  type="button"
                  className="flex-1 flex items-center gap-3 text-left"
                  onClick={() => onPlaylistTap?.(pl.id)}
                >
                  <div className="h-12 w-12 shrink-0 rounded-lg bg-gradient-to-br from-panel2 to-edge" />
                  <div>
                    <p className="font-semibold text-bright truncate">{pl.name}</p>
                    <p className="text-xs text-mute">{pl.trackIds?.length || 0} songs</p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    setPlaylistToDelete(pl)
                    setShowDeleteConfirm(true)
                  }}
                  className="flex-none rounded-full p-2 text-mute hover:bg-edge focus:outline-none focus:ring-2 focus:ring-glow"
                  aria-label="Delete playlist"
                >
                  <TrashIcon />
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {/* New Playlist Modal */}
      {showNewPlaylist && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center px-4">
          <div
            ref={modalRef}
            className="bg-panel2 rounded-xl p-4 m-4 max-w-[90vw] w-full"
            role="dialog"
            aria-modal="true"
            aria-labelledby="new-playlist-title"
          >
            <h2 id="new-playlist-title" className="mb-4 text-base font-semibold text-bright">
              Create Playlist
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
                className="w-full rounded-lg bg-panel px-3 py-2 text-sm text-bright outline-none focus:ring-2 focus:ring-glow"
                aria-invalid={newPlaylistName.trim() === '' && showNewPlaylist}
              />
              {newPlaylistName.trim() === '' && showNewPlaylist && (
                <p className="mt-1 text-xs text-mute" role="alert">
                  Name cannot be empty
                </p>
              )}
              {playlists.some(pl => pl.name.toLowerCase() === newPlaylistName.trim().toLowerCase()) && newPlaylistName.trim() !== '' && (
                <p className="mt-1 text-xs text-mute" role="alert">
                  A playlist with this name already exists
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
                className="flex-1 rounded-lg bg-edge/30 px-3 py-2 text-sm text-mute font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleCreatePlaylist}
                disabled={newPlaylistName.trim() === '' || playlists.some(pl => pl.name.toLowerCase() === newPlaylistName.trim().toLowerCase())}
                className="flex-1 rounded-lg bg-glow px-3 py-2 disabled:opacity-50 disabled:cursor-not-allowed text-night font-semibold"
              >
                Create
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirm Modal */}
      {showDeleteConfirm && playlistToDelete && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center px-4">
          <div className="bg-panel2 rounded-xl p-4 m-4 max-w-[90vw] w-full">
            <p className="mb-4 text-sm text-bright">
              Delete "{playlistToDelete.name}"?
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowDeleteConfirm(false)
                  setPlaylistToDelete(null)
                }}
                className="flex-1 rounded-lg bg-edge/30 px-3 py-2 text-sm text-mute font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                className="flex-1 rounded-lg bg-red-500/20 px-3 py-2 text-sm text-red-400 font-semibold"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

export default PlaylistsPage