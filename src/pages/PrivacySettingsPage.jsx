import Header from '../components/Header.jsx'
import { SkeletonBase, SkeletonHeader } from '../components/Skeleton.jsx'
import { useEffect, useState } from 'react'
import { clearHistory, listTracks, listHistory } from '../lib/db.js'

// Shield icon (privacy/security)
const ShieldIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
    <path strokeLinecap="round" strokeLinejoin="round" d="M12 22s8-2 8-6V6l-8-3-8 3v10c0 4 8 6 8 6z" />
  </svg>
)

// History icon (clock)
const HistoryIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
    <circle cx="12" cy="12" r="10" />
    <path strokeLinecap="round" strokeLinejoin="round" d="M12 7v3l2 2" />
    <path strokeLinecap="round" strokeLinejoin="round" d="M7 11h10" />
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

// Eye icon (data visibility)
const EyeIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
    <path strokeLinecap="round" strokeLinejoin="round" d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
)

function PrivacySettingsPage({ onBack }) {
  const [dataCount, setDataCount] = useState({ tracks: 0, history: 0 })
  const [error, setError] = useState(null)
  const [ready, setReady] = useState(false)

  // Brief skeleton when opening the page (count load stays separate)
  useEffect(() => {
    const timer = window.setTimeout(() => setReady(true), 300)
    return () => window.clearTimeout(timer)
  }, [])

  // Load data counts on mount
  useEffect(() => {
    const loadDataCounts = async () => {
      try {
        const [tracks, history] = await Promise.all([
          listTracks(),
          listHistory(),
        ])
        setDataCount({
          tracks: tracks.length,
          history: history.length,
        })
      } catch (e) {
        console.error('Failed to load privacy data counts:', e)
      }
    }
    loadDataCounts()
  }, [])

  const handleClearHistory = async () => {
    const confirmed = window.confirm(
      'Clear playback history? Recent plays and counts will be removed. Cannot be undone.'
    )
    if (!confirmed) return

    try {
      await clearHistory()
      const history = await listHistory()
      setDataCount(prev => ({ ...prev, history: history.length }))
    } catch (e) {
      console.error('Failed to clear history:', e)
      setError('Failed to clear history')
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
        title="Privacy"
        subtitle="Digital Frequency — Data & privacy settings"
        signalDot
      />

      {/* Back button - positioned absolutely for mobile access */}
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
        {/* Data Summary */}
        <div className="rounded-xl bg-panel2 px-4 py-4">
          <div className="flex items-center gap-3 mb-3">
            <EyeIcon />
            <h3 className="font-tech text-sm text-bright uppercase tracking-wider">Data Summary</h3>
          </div>
          <div className="font-tech text-sm text-pulse/90 space-y-1">
            <div className="flex justify-between">
              <span>Your tracks</span>
              <span className="text-bright">{dataCount.tracks}</span>
            </div>
            <div className="flex justify-between">
              <span>Play history</span>
              <span className="text-bright">{dataCount.history}</span>
            </div>
          </div>
        </div>

        {/* History Section */}
        <div className="rounded-xl bg-panel2 px-4 py-4">
          <div className="flex items-center gap-3 mb-3">
            <HistoryIcon />
            <h3 className="font-tech text-sm text-bright uppercase tracking-wider">Clear History</h3>
          </div>
          <p className="font-tech text-xs text-pulse/90 mb-3">
            Remove all playback history and play counts
          </p>
          <button
            type="button"
            onClick={handleClearHistory}
                        className="flex items-center justify-center gap-2 rounded-lg bg-red-500/20 px-3 py-2 font-tech uppercase tracking-wider text-red-400 hover:bg-red-500/30 transition-colors disabled:opacity-50 disabled:cursor-not-allowed w-full"
          >
            <HistoryIcon />
            clear history
          </button>
        </div>

        {/* Storage Info Section */}
        <div className="rounded-xl bg-panel2 px-4 py-4">
          <div className="flex items-center gap-3 mb-3">
            <DatabaseIcon />
            <h3 className="font-tech text-sm text-bright uppercase tracking-wider">Library Info</h3>
          </div>
          <ul className="font-tech text-xs text-pulse/90 space-y-1">
            <li>• Tracks and playlists are stored locally on your device</li>
            <li>• No data is sent to servers or shared with third parties</li>
            <li>• All data remains private and offline only</li>
          </ul>
        </div>

        {/* Offline Access Section */}
        <div className="rounded-xl bg-panel2 px-4 py-4">
          <div className="flex items-center gap-3 mb-3">
            <ShieldIcon />
            <h3 className="font-tech text-sm text-bright uppercase tracking-wider">Offline Access</h3>
          </div>
          <ul className="font-tech text-xs text-pulse/90 space-y-1">
            <li>• Works completely offline once music is added</li>
            <li>• No internet connection required for playback</li>
            <li>• Export backups via Storage settings</li>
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

export default PrivacySettingsPage