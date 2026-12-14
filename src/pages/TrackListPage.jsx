import { useState, useEffect, useRef, useCallback } from 'react'
import Header from '../components/Header.jsx'
import { listTracks } from '../lib/db.js'
import { formatDuration } from '../lib/metadata.js'
import { usePlayer } from '../lib/PlayerContext.jsx'
import { UNKNOWN_ARTIST, UNKNOWN_ALBUM } from '../lib/library.js'

// Three-dot ellipsis icon (filled)
const EllipsisIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5">
    <circle cx="5" cy="12" r="2" />
    <circle cx="12" cy="12" r="2" />
    <circle cx="19" cy="12" r="2" />
  </svg>
)

function TrackListPage({ title, subtitle, tracks, onBack }) {
  const [openMenuTrackId, setOpenMenuTrackId] = useState(null)
  const [menuPosition, setMenuPosition] = useState({ left: 0, top: 0 })
  const buttonRefs = useRef(new Map())
  const menuRef = useRef(null)
  const { playTracks, queue, currentIndex } = usePlayer()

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

  // Play all tracks
  const handlePlayAll = () => {
    if (tracks.length > 0) playTracks(tracks, 0)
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
        <div className="space-y-3 px-3 min-w-0 overflow-x-hidden">
          {tracks.map((track, index) => {
            const playingThis = queue[currentIndex]?.id === track.id
            const isMenuOpen = openMenuTrackId === track.id

            return (
              <div
                key={track.id}
                className="flex w-full items-center gap-3 rounded-xl border border-edge bg-panel2 px-3 py-3 min-w-0 overflow-x-hidden hover:bg-panel3/50 transition-colors duration-150"
              >
                <button
                  type="button"
                  onClick={() => playTracks(tracks, index)}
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

                <button
                  type="button"
                  ref={(el) => buttonRefs.current.set(track.id, el)}
                  onClick={(e) => {
                    e.stopPropagation()
                    const rect = e.currentTarget.getBoundingClientRect()
                    const left = Math.max(8, Math.min(window.innerWidth - 200, rect.right - 192))
                    setMenuPosition({ left, top: rect.bottom + 8 })
                    setOpenMenuTrackId(isMenuOpen ? null : track.id)
                  }}
                  className="flex-none rounded-full p-2 text-pulse/70 hover:bg-edge hover:text-glow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow"
                  aria-label="More options"
                >
                  <EllipsisIcon />
                </button>
              </div>
            )
          })}
        </div>
      )}

      {/* Dropdown menu overlay (fixed position, outside cards) */}
      {openMenuTrackId !== null && (
        (() => {
          const { left, top } = menuPosition
          const menuHeight = 56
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
                  setOpenMenuTrackId(null)
                }}
                className="w-full px-3 py-2 text-left text-sm font-tech uppercase tracking-wider text-bright hover:bg-panel rounded-lg flex items-center gap-2"
              >
                <span className="block">view track</span>
              </button>
            </div>
          )
        })()
      )}
    </>
  )
}

export default TrackListPage