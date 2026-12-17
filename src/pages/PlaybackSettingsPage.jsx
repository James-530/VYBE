import Header from '../components/Header.jsx'
import { SkeletonBase, SkeletonHeader } from '../components/Skeleton.jsx'
import { useEffect, useState } from 'react'
import { usePlayer } from '../lib/PlayerContext.jsx'

// Shuffle icon - two arrows in a circle
const ShuffleIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
    <path strokeLinecap="round" strokeLinejoin="round" d="M4 6 6 2 10 6M20 18 18 22 14 18M4 6 6 10 10 6M18 18 20 22" />
  </svg>
)

// Repeat icon
const RepeatIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
    <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h5M20 20v-5h-5M7 17a5 5 0 01-5-5v-2a5 5 0 015-5v2a3 3 0 003 3h2a3 3 0 003-3v-2a3 3 0 00-3-3h-2a5 5 0 00-5 5v2a5 5 0 005 5z" />
  </svg>
)

// Repeat one icon (single track repeat)
const RepeatOneIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
    <path d="M4 4v5h5M20 20v-5h-5M7 17a5 5 0 01-5-5v-2a5 5 0 015-5v2a3 3 0 003 3h2a3 3 0 003-3v-2a3 3 0 00-3-3h-2a5 5 0 00-5 5v2a5 5 0 005 5z" />
  </svg>
)

function PlaybackSettingsPage({ onBack }) {
  const { isShuffled, toggleShuffle, repeatMode, setRepeatMode } = usePlayer()
  const [ready, setReady] = useState(false)

  // Brief skeleton when opening the page
  useEffect(() => {
    const timer = window.setTimeout(() => setReady(true), 300)
    return () => window.clearTimeout(timer)
  }, [])

  const handleShuffleToggle = () => {
    const newValue = !isShuffled
    localStorage.setItem('vybe-shuffleDefault', newValue.toString())
    toggleShuffle()
  }

  const handleRepeatChange = (value) => {
    localStorage.setItem('vybe-repeatMode', value)
    setRepeatMode(value)
  }

  if (!ready) {
    return (
      <>
        <SkeletonHeader staggerDelay={0} />
        <div className="space-y-3 px-5">
          {[0, 1, 2].map((i) => (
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
        title="Playback"
        subtitle="Digital Frequency — Audio settings"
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
        {/* Shuffle Section */}
        <div className="rounded-xl bg-panel2 px-4 py-4">
          <div className="flex items-center gap-3 mb-3">
            <ShuffleIcon />
            <h3 className="font-tech text-sm text-bright uppercase tracking-wider">Shuffle</h3>
          </div>
          <p className="font-tech text-xs text-pulse/90 mb-3">
            Start playlists in shuffled order by default
          </p>
          <button
            type="button"
            onClick={handleShuffleToggle}
            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-glow focus:ring-offset-2 ${
              isShuffled ? 'bg-glow' : 'bg-edge/50'
            }`}
            aria-pressed={isShuffled}
          >
            <span
              className={`inline-block h-5 w-5 rounded-full bg-bright transition-transform duration-200 ${
                isShuffled ? 'translate-x-5' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        {/* Repeat Section */}
        <div className="rounded-xl bg-panel2 px-4 py-4">
          <div className="flex items-center gap-3 mb-3">
            <RepeatIcon />
            <h3 className="font-tech text-sm text-bright uppercase tracking-wider">Repeat Mode</h3>
          </div>
          <p className="font-tech text-xs text-pulse/90 mb-3">
            Control how playback loops after reaching the end
          </p>
          <div className="space-y-1">
            {[
              { value: 'off', label: 'Off', icon: RepeatIcon },
              { value: 'all', label: 'All', icon: RepeatIcon },
              { value: 'one', label: 'One', icon: RepeatOneIcon },
            ].map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => handleRepeatChange(option.value)}
                className={`w-full flex items-center gap-3 rounded-lg px-3 py-2 transition-colors duration-150 ${
                  repeatMode === option.value
                    ? 'bg-glow/20 ring-2 ring-glow'
                    : 'hover:bg-panel3/50'
                }`}
              >
                <option.icon className="h-5 w-5" />
                <span className="font-tech text-sm text-pulse/70">{option.label}</span>
                {repeatMode === option.value && (
                  <span className="font-tech text-xs text-glow">ON</span>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Current Settings Summary */}
        <div className="rounded-xl bg-panel2 px-4 py-4">
          <h3 className="font-tech text-sm text-mute uppercase tracking-wider mb-3">Current Settings</h3>
          <div className="flex items-center justify-between text-sm mb-2">
            <span className="font-tech text-pulse">Shuffle</span>
            <span className={`font-tech text-sm ${isShuffled ? 'text-glow' : 'text-pulse'}`}>
              {isShuffled ? 'ON' : 'OFF'}
            </span>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="font-tech text-pulse">Repeat</span>
            <span className="font-tech text-bright capitalize">{repeatMode}</span>
          </div>
        </div>
      </div>
    </>
  )
}

export default PlaybackSettingsPage