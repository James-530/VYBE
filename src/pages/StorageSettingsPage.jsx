import Header from '../components/Header.jsx'
import { SkeletonBase, SkeletonHeader } from '../components/Skeleton.jsx'
import { useState, useEffect } from 'react'
import { listTracks, listHistory, clearHistory, deleteTrack, removeDuplicateTracks } from '../lib/db.js'
import { listPlaylists, deletePlaylist } from '../lib/playlists.js'

// Hard drive icon
const HardDriveIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
    <path strokeLinecap="round" strokeLinejoin="round" d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V7M12 14V3m0 0l-4 4h8l-4-4z" />
  </svg>
)

// Trash icon
const TrashIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
    <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.143 21H7.857a2 2 0 01-1.999-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
  </svg>
)

// Download icon
const DownloadIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
    <path strokeLinecap="round" strokeLinejoin="round" d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4m7 0V7m5 8h2a2 2 0 002-2V9a2 2 0 00-2-2h-2m-10 8h2M7 13h10M9 19l2 2 2-2" />
  </svg>
)

// Database icon
const DatabaseIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
    <ellipse cx="12" cy="5" rx="9" ry="3" />
    <path strokeLinecap="round" strokeLinejoin="round" d="M3 5v14a2 2 0 002 2h14a2 2 0 002-2V5" />
    <ellipse cx="12" cy="19" rx="9" ry="3" />
  </svg>
)

// Info icon
const InfoIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
    <circle cx="12" cy="12" r="10" />
    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h2l1 4 2-1" />
    <circle cx="12" cy="9" r="1" />
  </svg>
)

// Music and audio permission icon (speaker with waves)
const MusicPermissionIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
    <path strokeLinecap="round" strokeLinejoin="round" d="M3 9v6h6l8 8V1H9v6H3zM15 9v6" />
    <path strokeLinecap="round" strokeLinejoin="round" d="M17 9v6" />
    <path strokeLinecap="round" strokeLinejoin="round" d="M19 9v6" />
    <path d="M21 5l-2 14" />
  </svg>
)


function StorageSettingsPage({ onBack }) {
  const [tracksCount, setTracksCount] = useState(0)
  const [playlistsCount, setPlaylistsCount] = useState(0)
  const [historyCount, setHistoryCount] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [removedMessage, setRemovedMessage] = useState(null)
  const [ready, setReady] = useState(false)

  // Brief skeleton when opening the page (count load stays separate)
  useEffect(() => {
    const timer = window.setTimeout(() => setReady(true), 300)
    return () => window.clearTimeout(timer)
  }, [])

  // Load counts - placed inside component to access setters via callback pattern
  const loadCounts = async (setCountFn, listFn) => {
    try {
      const data = await listFn()
      setCountFn(data.length)
    } catch (e) {
      console.error('Failed to load storage counts:', e)
      setError('Failed to load storage counts')
    }
  }

  // Refresh counts after clearing
  const refreshCounts = async () => {
    setError(null)
    setLoading(true)
    try {
      await Promise.all([
        loadCounts(setTracksCount, listTracks),
        loadCounts(setPlaylistsCount, listPlaylists),
        loadCounts(setHistoryCount, listHistory),
      ])
    } catch {
      setError('Failed to refresh counts')
    } finally {
      setLoading(false)
    }
  }

  // Remove duplicate tracks
  const handleRemoveDuplicates = async () => {
    const confirmed = window.confirm(
      'Remove duplicate tracks? Extra copies of the same file will be deleted. Cannot be undone.'
    )
    if (!confirmed) return

    setLoading(true)
    setError(null)
    try {
      const removed = await removeDuplicateTracks()
      setRemovedMessage(
        removed > 0 ? `Removed ${removed} duplicate track${removed === 1 ? '' : 's'}` : 'No duplicates found'
      )
      await refreshCounts()
    } catch (e) {
      console.error('Failed to remove duplicates:', e)
      setError('Failed to remove duplicates')
    } finally {
      setLoading(false)
    }
  }

  // Estimate storage size (rough estimate based on track count)
  const estimateStorageSize = () => {
    const avgTrackSize = 5 // MB per track (conservative estimate for local files)
    const totalMB = tracksCount * avgTrackSize + (playlistsCount * 0.01) + (historyCount * 0.001)
    if (totalMB < 1024) return `${totalMB.toFixed(1)} MB`
    return `${(totalMB / 1024).toFixed(1)} GB`
  }

  // Load counts on mount using useEffect with proper async pattern
  // This is safe: we're initializing state on mount, not in a dependency cycle
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true)
    ;(async () => {
      try {
        const [tracks, playlists, history] = await Promise.all([
          listTracks(),
          listPlaylists(),
          listHistory(),
        ])
        setTracksCount(tracks.length)
        setPlaylistsCount(playlists.length)
        setHistoryCount(history.length)
      } catch (e) {
        console.error('Failed to load storage counts:', e)
        setError('Failed to load storage counts')
      } finally {
        setLoading(false)
      }
    })()
  }, [])

  // Clear all data
  const handleClearAllData = async () => {
    const confirmed = window.confirm(
      'Clear all data? This will delete all tracks, playlists, and history. Cannot be undone.'
    )
    if (!confirmed) return

    setLoading(true)
    setError(null)
    try {
      // Clear tracks
      const allTracks = await listTracks()
      for (const track of allTracks) {
        await deleteTrack(track.id)
      }

      // Clear playlists
      const allPlaylists = await listPlaylists()
      for (const playlist of allPlaylists) {
        await deletePlaylist(playlist.id)
      }

      // Clear history
      await clearHistory()

      await refreshCounts()
    } catch (e) {
      console.error('Failed to clear data:', e)
      setError('Failed to clear some data. Try again.')
    } finally {
      setLoading(false)
    }
  }

  // Export library
  const handleExportLibrary = async () => {
    try {
      const [tracks, playlists, history] = await Promise.all([
        listTracks(),
        listPlaylists(),
        listHistory(),
      ])

      const exportData = {
        exportedAt: new Date().toISOString(),
        tracks: tracks.map((t) => ({
          id: t.id,
          title: t.title,
          artist: t.artist,
          album: t.album,
          duration: t.duration,
          sourceName: t.sourceName,
        })),
        playlists: playlists,
        history: history.map((h) => ({
          trackId: h.trackId,
          title: h.title,
          artist: h.artist,
          playCount: h.playCount,
          lastPlayed: h.lastPlayed,
        })),
      }

      const json = JSON.stringify(exportData, null, 2)
      const blob = new Blob([json], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `vybe-library-export-${new Date().toISOString().split('T')[0]}.json`
      a.click()
      URL.revokeObjectURL(url)
    } catch (e) {
      console.error('Failed to export library:', e)
      setError('Failed to export library')
    }
  }

  if (!ready) {
    return (
      <>
        <SkeletonHeader staggerDelay={0} />
        <div className="space-y-3 px-5">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="rounded-xl bg-panel2 px-4 py-4">
              <SkeletonBase className="h-4 w-1/3 rounded bg-edge" delay={100 + i * 100} />
              <SkeletonBase className="mt-3 h-3 w-2/3 rounded bg-edge" delay={150 + i * 100} />
            </div>
          ))}
        </div>
      </>
    )
  }

  return (
    <>
      <Header
        title="Storage"
        subtitle="Digital Frequency — Library management"
        signalDot
      />

      {/* Back button */}
      {onBack && (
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
      )}

      <div className="stagger space-y-3 px-5">
        {/* Storage Summary */}
        <div className="rounded-xl bg-panel2 px-4 py-4">
          <div className="flex items-center gap-3 mb-3">
            <DatabaseIcon />
            <h3 className="font-tech text-sm text-bright uppercase tracking-wider">Library</h3>
          </div>
          <div className="text-center py-2">
            <p className="font-tech text-lg font-semibold text-bright">{estimateStorageSize()}</p>
            <div className="flex justify-center items-center gap-6 mt-2 text-sm">
              <span className="font-tech text-pulse">
                <span className="font-bold text-glow">{tracksCount}</span> tracks
              </span>
              <span className="font-tech text-pulse">
                <span className="font-bold text-glow">{playlistsCount}</span> playlists
              </span>
              <span className="font-tech text-pulse">
                <span className="font-bold text-glow">{historyCount}</span> history
              </span>
            </div>
          </div>
        </div>

        {/* Music and Audio Permission Section */}
        <div className="rounded-xl bg-panel2 px-4 py-4">
          <div className="flex items-center gap-3 mb-3">
            <MusicPermissionIcon />
            <h3 className="font-tech text-sm text-bright uppercase tracking-wider">Music Access</h3>
          </div>
          <p className="font-tech text-xs text-pulse/90 mb-3">
            enable "music and audio" permission to scan device tracks
          </p>
          <button
            type="button"
            onClick={() => {
              if (window.Android && window.Android.openAppSettings) {
                window.Android.openAppSettings()
              } else {
                alert('Open app settings from device settings')
              }
            }}
            className="flex items-center justify-center gap-2 rounded-lg bg-glow px-3 py-2 font-tech uppercase tracking-wider text-night glow-neon transition-all w-full whitespace-nowrap"
          >
            <span>open settings</span>
          </button>
        </div>

        {/* Clear Cache Section */}
        <div className="rounded-xl bg-panel2 px-4 py-4">
          <div className="flex items-center gap-3 mb-3">
            <HardDriveIcon />
            <h3 className="font-tech text-sm text-bright uppercase tracking-wider">Clear Cache</h3>
          </div>
          <p className="font-tech text-xs text-pulse/90 mb-3">
            Remove all downloaded tracks and cached audio
          </p>
          <button
            type="button"
            onClick={handleClearAllData}
            disabled={loading}
            className="flex items-center justify-center gap-2 rounded-lg bg-red-500/20 px-3 py-2 font-tech uppercase tracking-wider text-red-400 hover:bg-red-500/30 transition-colors disabled:opacity-50 disabled:cursor-not-allowed w-full"
          >
            <TrashIcon />
            clear all data
          </button>
        </div>

        {/* Export Library Section */}
        <div className="rounded-xl bg-panel2 px-4 py-4">
          <div className="flex items-center gap-3 mb-3">
            <DownloadIcon />
            <h3 className="font-tech text-sm text-bright uppercase tracking-wider">Export Library</h3>
          </div>
          <p className="font-tech text-xs text-pulse/90 mb-3">
            Save your tracks and playlists as a JSON file
          </p>
          <button
            type="button"
            onClick={handleExportLibrary}
            disabled={loading}
            className="flex items-center justify-center gap-2 rounded-lg bg-glow px-3 py-2 font-tech uppercase tracking-wider text-night glow-neon transition-all disabled:opacity-50 disabled:cursor-not-allowed w-full"
          >
            <DatabaseIcon />
            export to file
          </button>
        </div>

        {/* Remove Duplicates Section */}
        {tracksCount > 0 && (
          <div className="rounded-xl bg-panel2 px-4 py-4">
            <div className="flex items-center gap-3 mb-3">
              <TrashIcon />
              <h3 className="font-tech text-sm text-bright uppercase tracking-wider">Remove Duplicates</h3>
            </div>
            <p className="font-tech text-xs text-pulse/90 mb-3">
              Delete extra copies of the same audio file
            </p>
            <button
              type="button"
              onClick={handleRemoveDuplicates}
              disabled={loading}
              className="flex items-center justify-center gap-2 rounded-lg border border-red-400/30 bg-transparent px-3 py-2 font-tech uppercase tracking-wider text-red-400 hover:bg-red-500/10 transition-colors disabled:opacity-50 disabled:cursor-not-allowed w-full"
            >
              remove duplicates
            </button>
            {removedMessage && (
              <p className="font-tech text-xs text-glow mt-3">{removedMessage}</p>
            )}
          </div>
        )}

        {/* Storage Info */}
        <div className="rounded-xl bg-panel2 px-4 py-4">
          <div className="flex items-center gap-3 mb-3">
            <InfoIcon />
            <h3 className="font-tech text-sm text-bright uppercase tracking-wider">Storage Info</h3>
          </div>
          <ul className="font-tech text-xs text-pulse/90 space-y-1">
            <li>• Tracks are stored locally in IndexedDB</li>
            <li>• Export backups your library data</li>
            <li>• Clear cache removes all offline audio files</li>
          </ul>
        </div>

        {error && (
          <div className="rounded-xl bg-red-500/20 border border-red-400/30 px-4 py-3 mb-3">
            <p className="font-tech text-sm text-red-400">{error}</p>
          </div>
        )}
      </div>
    </>
  )
}

export default StorageSettingsPage