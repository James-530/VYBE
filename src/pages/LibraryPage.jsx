import { useEffect, useState, useRef, useCallback } from 'react'
import Header from '../components/Header.jsx'
import FastScroller from '../components/FastScroller.jsx'
import { SkeletonTrackList, SkeletonBase, SkeletonSectionHeader, SkeletonHeader } from '../components/Skeleton.jsx'
import ArtistListPage from './ArtistListPage.jsx'
import AlbumListPage from './AlbumListPage.jsx'
import { listTracks, deleteTrack as dbDeleteTrack, addTrack as dbAddTrack, updateTracks, isDuplicate } from '../lib/db.js'
import { formatDuration, trackFromMediaStore, correctTracks } from '../lib/metadata.js'
import { usePlayer } from '../lib/PlayerContext.jsx'
import { discoverAudioFiles, openAppSettings } from '../plugins/AudioPicker.js'
import { usePlaylistsContext } from '../lib/usePlaylists.jsx'
import { useFavoritesContext } from '../lib/useFavorites.jsx'
import { useSelection } from '../lib/useSelection.jsx'
import { SORT_OPTIONS, sortTracks, filterTracks } from '../lib/library.js'

// Three-dot ellipsis icon (filled)
const EllipsisIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5">
    <circle cx="5" cy="12" r="2" />
    <circle cx="12" cy="12" r="2" />
    <circle cx="19" cy="12" r="2" />
  </svg>
)

// Checkmark icon for active sort option
const CheckIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4">
    <polyline points="20 6 9 17 4 12" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

// Trash/bin icon for delete
const TrashIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
    <path strokeLinecap="round" strokeLinejoin="round" d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
  </svg>
)

// Checkbox icons for selection mode
const CheckboxIcon = ({ selected }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={`h-6 w-6 flex-none ${selected ? 'text-glow' : 'text-mute'}`}>
    {selected ? (
      <polyline points="20 6 9 17 4 12" strokeLinecap="round" strokeLinejoin="round" />
    ) : (
      <rect x="3" y="3" width="18" height="18" rx="2" strokeLinecap="round" strokeLinejoin="round" />
    )}
  </svg>
)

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

function LibraryPage({ showToast }) {
  const [activeTab, setActiveTab] = useState('songs')
  const [tracks, setTracks] = useState([])
  const [loaded, setLoaded] = useState(false)
  const [tabLoading, setTabLoading] = useState(false)
  const [storageError, setStorageError] = useState(false)
  const [status, setStatus] = useState('')
  const [needsPermission, setNeedsPermission] = useState(false)
  const { playTracks, currentIndex, queue, isMiniPlayerVisible } = usePlayer()
  const [showPlaylistPicker, setShowPlaylistPicker] = useState(false)
  const [trackToAdd, setTrackToAdd] = useState(null)
  const [tracksToAdd, setTracksToAdd] = useState([])
  const [showBulkDeleteConfirm, setShowBulkDeleteConfirm] = useState(false)
  const [showDeleteMenuConfirm, setShowDeleteMenuConfirm] = useState(false)
  const [trackToDeleteMenu, setTrackToDeleteMenu] = useState(null)
  const { playlists, addTrack } = usePlaylistsContext()
  const { favoriteIds, isFavorite, toggleFavorite } = useFavoritesContext()
  const { selectedIds, selectedCount, isSelectionMode, isSelected, toggleSelect, selectAll, enterSelectionMode, exitSelectionMode, bulkSetFavorite, bulkDelete } = useSelection()
  const [openMenuTrackId, setOpenMenuTrackId] = useState(null)
  const [menuPosition, setMenuPosition] = useState({ left: 0, top: 0 })
  const buttonRefs = useRef(new Map())
  const menuRef = useRef(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [sortId, setSortId] = useState('recent')
  const [openSortMenu, setOpenSortMenu] = useState(false)
  const sortButtonRef = useRef(null)
  const sortMenuRef = useRef(null)
  const [sortMenuPosition, setSortMenuPosition] = useState({ left: 0, top: 0 })
  const scrollContainerRef = useRef(null)
  // Shared long-press timer: only one press can be active at a time
  const pressTimerRef = useRef(null)
  // Timestamp of the last long-press (suppress clicks within ~400ms after)
  const longPressTimeRef = useRef(0)

  // Clear the long-press timer if the page unmounts mid-press
  useEffect(() => () => {
    if (pressTimerRef.current) clearTimeout(pressTimerRef.current)
  }, [])

  // Show skeleton briefly when switching sub-tabs
  const switchTab = (tab) => {
    if (tab === activeTab) return
    // Leave selection mode when switching to another tab
    exitSelectionMode()
    setActiveTab(tab)
    setTabLoading(true)
    window.setTimeout(() => setTabLoading(false), 300)
  }

  // Close menu when clicking outside (but not on the menu itself)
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

  // Close the sort menu when clicking outside it or its button
  useEffect(() => {
    if (!openSortMenu) return
    const onDown = (e) => {
      if (sortMenuRef.current?.contains(e.target)) return
      if (sortButtonRef.current?.contains(e.target)) return
      setOpenSortMenu(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [openSortMenu])

  // Adjust sort menu position after it renders with actual width
  useEffect(() => {
    if (!openSortMenu || !sortMenuRef.current) return
    const menu = sortMenuRef.current
    const button = sortButtonRef.current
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
  }, [openSortMenu])

  // Adjust track menu position after it renders with actual width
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

      // Adjust top position if opening upwards due to height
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

  const handleAddToPlaylist = async (playlist) => {
    // Picker is used for a single track (trackToAdd) or a bulk selection (tracksToAdd)
    const list = trackToAdd ? [trackToAdd] : tracksToAdd
    if (!playlist || list.length === 0) return
    for (const t of list) {
      await addTrack(playlist.id, t.id)
    }
    setTrackToAdd(null)
    setTracksToAdd([])
    setShowPlaylistPicker(false)
    // Picker was open from selection mode: close selection too
    exitSelectionMode()
    showToast(`${list.length} track${list.length > 1 ? 's' : ''} added`)
  }

  const confirmDeleteMenuTrack = async () => {
    if (!trackToDeleteMenu) return
    try {
      await dbDeleteTrack(trackToDeleteMenu.id)
      setTracks((prev) => prev.filter((t) => t.id !== trackToDeleteMenu.id))
      showToast('Track deleted')
    } catch (e) {
      console.error('VYBE: failed to delete track', e)
    }
    setShowDeleteMenuConfirm(false)
    setTrackToDeleteMenu(null)
    setOpenMenuTrackId(null)
  }

  const confirmBulkDelete = async () => {
    try {
      const deletedIds = await bulkDelete()
      setTracks((prev) => prev.filter((t) => !deletedIds.includes(t.id)))
      showToast(`${deletedIds.length} track${deletedIds.length > 1 ? 's' : ''} deleted`)
    } catch (e) {
      console.error('VYBE: failed to delete tracks', e)
    }
    setShowBulkDeleteConfirm(false)
  }

  // Deletes made from artist/album track lists remove the track from master state
  const handleTrackDeleted = (trackId) => {
    setTracks((prev) => prev.filter((t) => t.id !== trackId))
  }

  useEffect(() => {
    listTracks()
      .then(async (loadedTracks) => {
        // Metadata cleanup for existing tracks: fills missing artists
        // from "Artist - Title" titles, cleans promo suffixes.
        // Metadata only — ids, blobs and playlist references untouched.
        const corrected = correctTracks(loadedTracks).filter(Boolean)
        if (corrected.length > 0) {
          try {
            await updateTracks(corrected)
            const fixedIds = new Set(corrected.map((t) => t.id))
            setTracks(loadedTracks.map((t) => (fixedIds.has(t.id) ? corrected.find((c) => c.id === t.id) : t)))
          } catch (e) {
            console.error('VYBE: metadata correction failed', e)
            setTracks(loadedTracks)
          }
        } else {
          setTracks(loadedTracks)
        }
      })
      .catch(() => setStorageError(true))
      .finally(() => setLoaded(true))
  }, [])

  // Android only: discover device music via MediaStore
  useEffect(() => {
    let cancelled = false

    async function init() {
      if (cancelled) return
      console.log('[VYBE] Checking for native AudioPicker plugin...')

      try {
        const result = await discoverAudioFiles()
        if (cancelled) return

        if (!result.granted) {
          setNeedsPermission(true)
          if (result.needsRationale) {
            setStatus('Permission denied. Open app settings to enable "Music and audio".')
          } else {
            setStatus('Allow "Music and audio" permission to see your device songs.')
          }
          return
        }

        setNeedsPermission(false)
        setStatus('')

        const existing = await listTracks()
        if (cancelled) return
        let added = 0
        console.log('[VYBE] Processing', result.files.length, 'files')
        for (const item of result.files) {
          if (cancelled) break
          const track = trackFromMediaStore(item)
          if (isDuplicate(track, existing)) continue
          try {
            await dbAddTrack(track)
            existing.push(track)
            added++
          } catch (error) {
            console.error('[VYBE] failed to store discovered track', track.sourceName, error)
          }
        }
        if (cancelled) return
        console.log('[VYBE] Added', added, 'tracks')
        if (added > 0) {
          setTracks(await listTracks())
        }
      } catch (error) {
        console.error('[VYBE] device music discovery failed', error)
      }
    }

    init()

    document.addEventListener('visibilitychange', init)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', init)
    }
  }, [])

  const hasTracks = tracks.length > 0

  const favoriteTracks = tracks.filter((t) => favoriteIds.has(t.id))

  const visibleTracks = sortTracks(filterTracks(tracks, searchQuery), sortId)

  const renderTabSkeleton = () => {
    return (
      <div className="px-4">
        {/* Library header skeleton - real tab content always sits under the Header */}
        <SkeletonHeader staggerDelay={0} />
        {/* Sub-tab navigation skeleton */}
        <div className="flex px-4 gap-1 border-b border-edge/30">
          {[1, 2, 3, 4].map((_, i) => (
            <SkeletonBase
              key={i}
              className="h-8 flex-1 rounded-lg bg-edge"
              delay={i * 100}
            />
          ))}
        </div>
        {activeTab === 'songs' && <SkeletonTrackList count={5} staggerBase={200} />}
        {activeTab === 'favorites' && (
          <>
            <SkeletonSectionHeader staggerDelay={250} />
            <SkeletonTrackList count={5} staggerBase={350} />
          </>
        )}
        {activeTab === 'artists' && (
          <>
            {/* mimics ArtistListPage's inline "Artists" title shown under the library header */}
            <header className="mt-4 px-5 pt-3">
              <SkeletonBase className="h-8 w-24 rounded bg-edge" delay={0} />
              <SkeletonBase className="mt-2 h-3 w-20 rounded bg-edge" delay={100} />
            </header>
            <ul className="space-y-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <li
                  key={i}
                  className="flex w-full items-center gap-3 rounded-xl bg-panel2 px-4 py-3"
                >
                  <SkeletonBase className="h-12 w-12 shrink-0 rounded-lg bg-edge" delay={i * 150} />
                  <div className="min-w-0 flex-1">
                    <SkeletonBase className="h-4 w-1/2 rounded bg-edge" delay={100 + i * 150} />
                    <SkeletonBase className="mt-2 h-3 w-1/4 rounded bg-edge" delay={200 + i * 150} />
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
        {activeTab === 'albums' && (
          <>
            {/* mimics AlbumListPage's inline "Albums" title shown under the library header */}
            <header className="mt-4 px-5 pt-3">
              <SkeletonBase className="h-8 w-24 rounded bg-edge" delay={0} />
              <SkeletonBase className="mt-2 h-3 w-20 rounded bg-edge" delay={100} />
            </header>
            <div className="space-y-3">
              <SkeletonSectionHeader staggerDelay={150} />
              <div className="stagger grid grid-cols-2 gap-4 px-4">
                {[1, 2, 3, 4].map((_, i) => (
                  <div key={i}>
                    <SkeletonBase className="aspect-square w-full rounded-xl bg-edge" delay={300 + i * 100} />
                    <SkeletonBase className="mt-2 h-3 w-28 rounded bg-edge" delay={350 + i * 100} />
                    <SkeletonBase className="mt-1 h-3 w-20 rounded bg-edge" delay={400 + i * 100} />
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    )
  }

  const renderTabContent = () => {
    const isTitleSort = sortId === 'title-asc' || sortId === 'title-desc'
    return (
      <div className="flex h-full min-h-0 flex-col">
        <Header title="Library" subtitle="Digital Frequency — Everything on your device" signalDot />

        {/* Sub-tab navigation */}
        <div className="flex px-4 gap-1 border-b border-edge/30">
          {['songs', 'artists', 'albums', 'favorites'].map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => switchTab(tab)}
              className={`flex-1 py-2 text-sm font-tech uppercase tracking-wider rounded-lg transition-colors ${
                activeTab === tab
                  ? 'bg-glow text-night glow-neon'
                  : 'text-pulse/70 hover:text-bright hover:bg-panel'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        {storageError && (
          <p className="px-4 text-sm font-tech text-pulse/90 uppercase tracking-wider">
            storage not available
          </p>
        )}

        {/* Permission required dialog */}
        {needsPermission && (
          <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center px-4">
            <div className="menu-enter bg-panel2 rounded-xl p-4 m-4 max-w-[90vw] w-full">
              <p className="mb-4 text-sm font-tech text-bright text-center uppercase tracking-wider">
                enable "music and audio" permission to scan device tracks
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setNeedsPermission(false)}
                  className="flex-1 rounded-lg bg-edge/30 px-3 py-2 text-sm text-pulse/70 font-tech uppercase tracking-wider whitespace-nowrap"
                >
                  cancel
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await openAppSettings()
                    setNeedsPermission(false)
                  }}
                  className="flex-1 rounded-lg bg-glow px-3 py-2 text-sm text-night font-tech uppercase tracking-wider whitespace-nowrap"
                >
                  open settings
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Delete confirmation popup */}
        {showDeleteMenuConfirm && trackToDeleteMenu && (
          <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center px-4">
            <div className="menu-enter bg-panel2 rounded-xl p-4 m-4 max-w-[90vw] w-full">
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
        {showBulkDeleteConfirm && (
          <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center px-4">
            <div className="menu-enter bg-panel2 rounded-xl p-4 m-4 max-w-[90vw] w-full">
              <p className="mb-4 text-sm font-tech text-bright uppercase tracking-wider">
                delete {selectedCount} selected track{selectedCount === 1 ? '' : 's'}?
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowBulkDeleteConfirm(false)
                    // Closing the popup also closes selection mode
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

        <div className="px-4">
          {loaded && !storageError && !hasTracks && !needsPermission && (
            <div className="flex flex-col items-center gap-4 pt-4">
              <p className="text-lg font-tech text-bright uppercase tracking-wider">no signal yet</p>
              <p className="text-center text-sm font-tech text-pulse/90 uppercase tracking-wider">
                device tracks appear here once discovered
              </p>
            </div>
          )}
        </div>

      {/* Negative bottom margin reuses the .pb-shell constant so the song
          list extends behind the MiniPlayer instead of stopping above it */}
      {activeTab === 'songs' && hasTracks && (
        <div className="stagger mt-4 px-4 min-w-0 overflow-x-hidden flex flex-1 min-h-0 flex-col">
          {status && <p className="mb-4 text-sm text-mute min-w-0">{status}</p>}

          {/* Search and sort controls */}
          <div className="mb-4 flex items-center gap-2 mt-2">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search title, artist, album"
              aria-label="Search library"
              className="font-tech min-w-0 flex-1 rounded-lg border border-edge bg-panel2 px-3 py-2 text-sm text-bright placeholder:text-mute focus:outline-none focus:ring-2 focus:ring-glow focus:border-glow focus:shadow-glow-neon uppercase tracking-wider"
            />
            <button
              type="button"
              ref={sortButtonRef}
              onClick={(e) => {
                e.stopPropagation()
                const rect = e.currentTarget.getBoundingClientRect()
                setSortMenuPosition({ left: 0, top: rect.bottom + 8 })
                setOpenMenuTrackId(null)
                setOpenSortMenu(!openSortMenu)
              }}
              className={`flex-none rounded-lg border border-edge p-2 font-tech text-[11px] uppercase tracking-wider focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow ${openSortMenu ? 'text-glow glow-neon' : 'text-mute hover:text-bright'}`}
              aria-label="Sort songs"
              aria-expanded={openSortMenu}
            >
              {openSortMenu ? 'Applied: ' : 'Sort'}
            </button>
            {openSortMenu && (
              <span
                aria-hidden="true"
                className="font-tech flex-none rounded bg-pulse/10 px-2 py-2 text-[11px] text-pulse uppercase tracking-wider"
              >
                {(() => {
                  const currentSort = SORT_OPTIONS.find(s => s.id === sortId)
                  return currentSort ? currentSort.label : 'Recent'
                })()}
              </span>
            )}
          </div>

          {/* Selection toolbar - fixed bar at screen bottom, same as playlist page */}
          {isSelectionMode && (
            <div className="fixed bottom-0 left-0 right-0 z-50 px-3 pb-3 pt-2 bg-gradient-to-t from-panel2/95 to-transparent backdrop-blur-sm border-t border-edge">
              <div className="flex flex-wrap items-center justify-between gap-2 max-w-screen-md mx-auto min-w-0">
              <div className="flex flex-wrap items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => selectAll(visibleTracks.map(t => t.id))}
                  className="flex items-center gap-2 px-3 py-2 text-sm font-tech text-glow bg-glow/10 rounded-lg hover:bg-glow/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow uppercase tracking-wider"
                >
                  <CheckboxIcon selected={selectedCount === visibleTracks.length && selectedCount > 0} />
                  <span>Select All</span>
                </button>
                <span className="text-sm font-tech text-bright min-w-0 truncate">
                  {selectedCount} selected
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setTracksToAdd(visibleTracks.filter((t) => selectedIds.has(t.id)))
                    setShowPlaylistPicker(true)
                  }}
                  disabled={!playlists.length}
                  className="flex items-center gap-2 px-3 py-2 text-sm font-tech text-glow bg-glow/10 rounded-lg hover:bg-glow/20 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow uppercase tracking-wider"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4 flex-none" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 5v14M5 12h14" />
                  </svg>
                  <span>Add to Playlist</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const selectedTracks = visibleTracks.filter((t) => selectedIds.has(t.id))
                    if (selectedTracks.length > 0) {
                      const anyUnfavorited = selectedTracks.some(t => !isFavorite(t.id))
                      bulkSetFavorite(selectedTracks, anyUnfavorited)
                      showToast(`${selectedTracks.length} ${anyUnfavorited ? 'added to' : 'removed from'} favorites`)
                    }
                  }}
                  className="flex items-center gap-2 px-3 py-2 text-sm font-tech text-glow bg-glow/10 rounded-lg hover:bg-glow/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow uppercase tracking-wider"
                >
                  {selectedIds.size > 0 && visibleTracks.filter((t) => selectedIds.has(t.id)).every(t => isFavorite(t.id)) ? <HeartFilledIcon className="text-glow" /> : <HeartIcon />}
                  <span>{selectedIds.size > 0 && visibleTracks.filter((t) => selectedIds.has(t.id)).every(t => isFavorite(t.id)) ? 'Unfavorite' : 'Favorite'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowBulkDeleteConfirm(true)}
                  className="flex items-center gap-2 px-3 py-2 text-sm font-tech text-red-400 bg-red-500/10 rounded-lg hover:bg-red-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 uppercase tracking-wider"
                >
                  <TrashIcon />
                  <span>Delete</span>
                </button>
                <button
                  type="button"
                  onClick={exitSelectionMode}
                  className="flex items-center gap-2 px-3 py-2 text-sm font-tech text-mute bg-edge/30 rounded-lg hover:bg-edge/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow uppercase tracking-wider"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4 flex-none" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                  <span>Cancel</span>
                </button>
              </div>
              </div>
            </div>
          )}

          {visibleTracks.length === 0 && (
            <p className="mb-4 text-center text-sm font-tech text-pulse/90 uppercase tracking-wider">
              no matching signal
            </p>
          )}

          {/* Dedicated scroll container: only the song list scrolls */}
          <div className="relative flex-1 min-h-0">
            {/* Track list with ellipsis menu */}
            {/* Title sort reserves a right column for the A-Z strip. */}
            <ul className={`pb-shell space-y-3 min-w-0 pt-3 overflow-y-auto h-full ${isTitleSort ? 'pr-10' : ''}`} ref={scrollContainerRef} data-library-scroll="true">
            {visibleTracks.map((track, index) => {
              const playingThis = queue[currentIndex]?.id === track.id
              const isMenuOpen = openMenuTrackId === track.id
              const trackSelected = isSelected(track.id)
              const handlePressStart = () => {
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

              const handleClick = () => {
                // Suppress clicks within ~400ms after a long-press to avoid ghost-click
                if (Date.now() - longPressTimeRef.current < 400) {
                  return
                }
                if (isSelectionMode) {
                  toggleSelect(track.id)
                } else {
                  playTracks(visibleTracks, index)
                }
              }

              return (
                <li
                  key={track.id}
                  data-track-index={index}
                  className={`flex w-full items-center gap-3 rounded-xl border border-edge bg-panel2 px-3 py-3 min-w-0 overflow-x-hidden transition-colors duration-150 ${trackSelected ? 'border-glow/50 bg-glow/5' : 'hover:bg-panel3/50'}`}
                >
                  {isSelectionMode && (
                    <button
                      type="button"
                      onClick={() => toggleSelect(track.id)}
                      className="flex-none p-1"
                      aria-label={trackSelected ? 'Deselect' : 'Select'}
                    >
                      <CheckboxIcon selected={trackSelected} />
                    </button>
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
                    <div className="flex-none h-12 w-12 shrink-0 rounded-lg bg-gradient-to-br from-panel2 to-edge" />
                    <div className="min-w-0 flex-1">
                      <p className={`truncate text-sm font-semibold ${playingThis ? 'text-glow glow-neon' : 'text-bright'}`}>
                        {track.title}
                      </p>
                      <p className="truncate text-xs font-tech text-pulse/90 uppercase tracking-wider">
                        {track.artist} · {track.album}
                      </p>
                    </div>
                    <span className="font-tech flex-none text-[11px] text-pulse/90 uppercase tracking-wider">
                      {formatDuration(track.duration)}
                    </span>
                  </button>

                  {!isSelectionMode && (
                    <button
                      type="button"
                      ref={(el) => {
                        buttonRefs.current.set(track.id, el)
                      }}
                      onClick={(e) => {
                        e.stopPropagation()
                        const rect = e.currentTarget.getBoundingClientRect()
                        setMenuPosition({ left: 0, top: rect.bottom + 8 })
                        setOpenMenuTrackId(isMenuOpen ? null : track.id)
                        setOpenSortMenu(false)
                      }}
                      className="flex-none rounded-full p-2 text-mute hover:bg-edge focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow"
                      aria-label="More options"
                    >
                      <EllipsisIcon />
                    </button>
                  )}
                </li>
              )
            })}
            </ul>

            {/* Fast Scroller - A-Z index for alphabetical title sort */}
            <FastScroller
              tracks={visibleTracks}
              sortId={sortId}
              isActive={!isSelectionMode}
              scrollContainerRef={scrollContainerRef}
            />
          </div>

          {/* Track options dropdown (outside card - fixed position) */}
          {openMenuTrackId !== null && (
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
                      const track = visibleTracks.find(t => t.id === openMenuTrackId)
                      if (track) {
                        setTrackToAdd(track)
                        setShowPlaylistPicker(true)
                      }
                      setOpenMenuTrackId(null)
                    }}
                    className="w-full px-3 py-2 text-left text-sm text-bright hover:bg-panel rounded-lg flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow"
                    aria-label={`Add ${openMenuTrackId ? 'track' : 'track'} to playlist`}
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4 flex-none" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 5v14M5 12h14" />
                    </svg>
                    <span>Add to playlist</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const track = visibleTracks.find(t => t.id === openMenuTrackId)
                      if (track) {
                        toggleFavorite(track)
                        showToast(isFavorite(track.id) ? 'Removed from favorites' : 'Added to favorites')
                      }
                      setOpenMenuTrackId(null)
                    }}
                    className="w-full px-3 py-2 text-left text-sm text-bright hover:bg-panel rounded-lg flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow"
                    aria-label={isFavorite(openMenuTrackId) ? 'Remove from favorites' : 'Add to favorites'}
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
                      const track = visibleTracks.find(t => t.id === openMenuTrackId)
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

          {/* Sort options dropdown (outside card - fixed position) */}
          {openSortMenu && (
            (() => {
              return (
                <div
                  ref={sortMenuRef}
                  className="menu-enter fixed z-50 min-w-48 max-w-[80vw] rounded-xl bg-panel2 p-2 shadow-xl border border-edge"
                  style={{ left: '0px', top: sortMenuPosition.top }}
                >
                  {SORT_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setSortId(opt.id)
                        setOpenSortMenu(false)
                      }}
                      className={`w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-panel flex items-center justify-between gap-2 ${sortId === opt.id ? 'text-glow' : 'text-bright'}`}
                    >
                      <span className="block">{opt.label}</span>
                      {sortId === opt.id && <CheckIcon aria-hidden="true" />}
                    </button>
                  ))}
                </div>
              )
            })()
          )}
        </div>
      )}

      {activeTab === 'favorites' && loaded && !storageError && (
        <div className={`stagger mt-4 min-w-0 flex-1 min-h-0 flex flex-col ${isMiniPlayerVisible ? 'mb-4' : ''}`}>
          {favoriteTracks.length === 0 ? (
            <div className="flex flex-col items-center gap-4 px-4 pt-4">
              <p className="text-lg font-tech text-bright uppercase tracking-wider">no favorites yet</p>
              <p className="text-center text-sm font-tech text-pulse/90 uppercase tracking-wider">
                tap the three-dot menu on any song to add it here
              </p>
            </div>
          ) : (
            <>
              {isSelectionMode ? null : (
                <button
                  type="button"
                  onClick={() => playTracks(favoriteTracks, 0)}
                  className="mx-8 mb-4 flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-glow px-4 py-2.5 text-sm font-tech uppercase tracking-wider text-night transition-all glow-neon"
                >
                  <div className="h-4 w-4">
                    <svg viewBox="0 0 24 24" fill="currentColor" className="h-full w-full">
                      <polygon points="6,4 6,20 16,12 6,4" />
                    </svg>
                  </div>
                  play all
                </button>
              )}

              {/* Selection toolbar - fixed bar at screen bottom, same as songs tab */}
              {isSelectionMode && (
                <div className="fixed bottom-0 left-0 right-0 z-50 px-3 pb-3 pt-2 bg-gradient-to-t from-panel2/95 to-transparent backdrop-blur-sm border-t border-edge">
                  <div className="flex flex-wrap items-center justify-between gap-2 max-w-screen-md mx-auto min-w-0">
                  <div className="flex flex-wrap items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => selectAll(favoriteTracks.map(t => t.id))}
                      className="flex items-center gap-2 px-3 py-2 text-sm font-tech text-glow bg-glow/10 rounded-lg hover:bg-glow/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow uppercase tracking-wider"
                    >
                      <CheckboxIcon selected={selectedCount === favoriteTracks.length && selectedCount > 0} />
                      <span>Select All</span>
                    </button>
                    <span className="text-sm font-tech text-bright min-w-0 truncate">
                      {selectedCount} selected
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setTracksToAdd(favoriteTracks.filter((t) => selectedIds.has(t.id)))
                        setShowPlaylistPicker(true)
                      }}
                      disabled={!playlists.length}
                      className="flex items-center gap-2 px-3 py-2 text-sm font-tech text-glow bg-glow/10 rounded-lg hover:bg-glow/20 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow uppercase tracking-wider"
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4 flex-none" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 5v14M5 12h14" />
                      </svg>
                      <span>Add to Playlist</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const selectedTracks = favoriteTracks.filter((t) => selectedIds.has(t.id))
                        if (selectedTracks.length > 0) {
                          const anyUnfavorited = selectedTracks.some(t => !isFavorite(t.id))
                          bulkSetFavorite(selectedTracks, anyUnfavorited)
                          showToast(`${selectedTracks.length} ${anyUnfavorited ? 'added to' : 'removed from'} favorites`)
                        }
                      }}
                      className="flex items-center gap-2 px-3 py-2 text-sm font-tech text-glow bg-glow/10 rounded-lg hover:bg-glow/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow uppercase tracking-wider"
                    >
                      {selectedIds.size > 0 && favoriteTracks.filter((t) => selectedIds.has(t.id)).every(t => isFavorite(t.id)) ? <HeartFilledIcon className="text-glow" /> : <HeartIcon />}
                      <span>{selectedIds.size > 0 && favoriteTracks.filter((t) => selectedIds.has(t.id)).every(t => isFavorite(t.id)) ? 'Unfavorite' : 'Favorite'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowBulkDeleteConfirm(true)}
                      className="flex items-center gap-2 px-3 py-2 text-sm font-tech text-red-400 bg-red-500/10 rounded-lg hover:bg-red-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 uppercase tracking-wider"
                    >
                      <TrashIcon />
                      <span>Delete</span>
                    </button>
                    <button
                      type="button"
                      onClick={exitSelectionMode}
                      className="flex items-center gap-2 px-3 py-2 text-sm font-tech text-mute bg-edge/30 rounded-lg hover:bg-edge/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow uppercase tracking-wider"
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4 flex-none" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                      </svg>
                      <span>Cancel</span>
                    </button>
                  </div>
                  </div>
                </div>
              )}

              <div className="min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden" data-library-scroll="true">
              <ul className="space-y-3 min-w-0 px-4 pt-3">
                {favoriteTracks.map((track, index) => {
                  const playingThis = queue[currentIndex]?.id === track.id
                  const isMenuOpen = openMenuTrackId === track.id
                  const trackSelected = selectedIds.has(track.id)

                  const handlePressStart = () => {
                    if (isSelectionMode) return
                    pressTimerRef.current = setTimeout(() => {
                      enterSelectionMode(track.id)
                    }, 500)
                  }

                  const handlePressEnd = () => {
                    if (pressTimerRef.current) {
                      clearTimeout(pressTimerRef.current)
                      pressTimerRef.current = null
                    }
                  }

                  return (
                    <li
                      key={track.id}
                      className={`flex w-full items-center gap-3 rounded-xl border border-edge bg-panel2 px-3 py-3 min-w-0 overflow-x-hidden transition-colors duration-150 ${trackSelected ? 'border-glow/50 bg-glow/5' : 'hover:bg-panel3/50'}`}
                    >
                      {isSelectionMode && (
                        <button
                          type="button"
                          onClick={() => toggleSelect(track.id)}
                          className="flex-none p-1"
                          aria-label={trackSelected ? 'Deselect' : 'Select'}
                        >
                          <CheckboxIcon selected={trackSelected} />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          if (isSelectionMode) {
                            toggleSelect(track.id)
                          } else {
                            playTracks(favoriteTracks, index)
                          }
                        }}
                        onMouseDown={handlePressStart}
                        onMouseUp={handlePressEnd}
                        onMouseLeave={handlePressEnd}
                        onTouchStart={handlePressStart}
                        onTouchEnd={handlePressEnd}
                        onTouchCancel={handlePressEnd}
                        className="flex-1 flex items-center gap-3 text-left min-w-0"
                      >
                        <div className="flex-none h-12 w-12 shrink-0 rounded-lg bg-gradient-to-br from-panel2 to-edge" />
                        <div className="min-w-0 flex-1">
                          <p className={`truncate text-sm font-semibold ${playingThis ? 'text-glow glow-neon' : 'text-bright'}`}>
                            {track.title}
                          </p>
                          <p className="truncate text-xs font-tech text-pulse/90 uppercase tracking-wider">
                            {track.artist} · {track.album}
                          </p>
                        </div>
                        <span className="font-tech flex-none text-[11px] text-pulse/90 uppercase tracking-wider">
                      {formatDuration(track.duration)}
                    </span>
                      </button>

                      {!isSelectionMode && (
                        <button
                          type="button"
                          ref={(el) => {
                            buttonRefs.current.set(track.id, el)
                          }}
                          onClick={(e) => {
                            e.stopPropagation()
                            const rect = e.currentTarget.getBoundingClientRect()
                            setMenuPosition({ left: 0, top: rect.bottom + 8 })
                            setOpenMenuTrackId(isMenuOpen ? null : track.id)
                            setOpenSortMenu(false)
                          }}
                          className="flex-none rounded-full p-2 text-mute hover:bg-edge focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow"
                          aria-label="More options"
                        >
                          <EllipsisIcon />
                        </button>
                      )}
                    </li>
                  )
                })}
              </ul>
              </div>

              {/* Track options dropdown (outside card - fixed position) */}
              {openMenuTrackId !== null && (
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
                          const track = favoriteTracks.find(t => t.id === openMenuTrackId)
                          if (track) {
                            setTrackToAdd(track)
                            setShowPlaylistPicker(true)
                          }
                          setOpenMenuTrackId(null)
                        }}
                        className="w-full px-3 py-2 text-left text-sm text-bright hover:bg-panel rounded-lg flex items-center gap-2"
                      >
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4 flex-none">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M12 5v14M5 12h14" />
                        </svg>
                        <span>Add to playlist</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const track = favoriteTracks.find(t => t.id === openMenuTrackId)
                          if (track) {
                            toggleFavorite(track)
                            showToast('Removed from favorites')
                          }
                          setOpenMenuTrackId(null)
                        }}
                        className="w-full px-3 py-2 text-left text-sm text-bright hover:bg-panel rounded-lg flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow"
                        aria-label={isFavorite(openMenuTrackId) ? 'Remove from favorites' : 'Add to favorites'}
                      >
                        <HeartFilledIcon className="text-glow" />
                        <span>Remove from favorites</span>
                      </button>
                      <hr className="border-edge/30 my-1" />
                      <button
                        type="button"
                        onClick={() => {
                          const track = favoriteTracks.find(t => t.id === openMenuTrackId)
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
            </>
          )}
        </div>
      )}

      {activeTab === 'artists' && (
        <div className={`mt-4 min-w-0 flex-1 min-h-0 flex flex-col ${isMiniPlayerVisible ? 'mb-4' : ''}`}>
          <ArtistListPage tracks={tracks} loaded={loaded} storageError={storageError} showHeader={false} onTrackDeleted={handleTrackDeleted} />
        </div>
      )}

      {activeTab === 'albums' && (
        <div className={`mt-4 min-w-0 flex-1 min-h-0 flex flex-col ${isMiniPlayerVisible ? 'mb-4' : ''}`}>
          <AlbumListPage tracks={tracks} loaded={loaded} storageError={storageError} showHeader={false} onTrackDeleted={handleTrackDeleted} />
        </div>
      )}

      {/* Playlist picker modal - shared by songs tab, favorites tab, and bulk selection */}
      {showPlaylistPicker && (trackToAdd || tracksToAdd.length > 0) && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center px-4">
          <div className="menu-enter max-h-[85dvh] overflow-y-auto bg-panel2 rounded-xl p-4 m-4 max-w-[90vw] w-full">
            <p className="mb-3 text-base font-tech text-bright break-words uppercase tracking-wider">
              {trackToAdd ? `add "${trackToAdd.title}" to:` : `add ${tracksToAdd.length} track${tracksToAdd.length === 1 ? '' : 's'} to:`}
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
                      onClick={() => handleAddToPlaylist(pl)}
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
                  setShowPlaylistPicker(false)
                  setTrackToAdd(null)
                  setTracksToAdd([])
                  // Closing the picker also closes selection mode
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
    </div>
  )
}

  return (
    <>
      {loaded ? (tabLoading ? renderTabSkeleton() : renderTabContent()) : renderTabSkeleton()}
    </>
  )
}

export default LibraryPage