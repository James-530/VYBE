import { usePlayer } from '../lib/PlayerContext.jsx'
import { formatDuration } from '../lib/metadata.js'

function NowPlayingPage({ onBack }) {
  const { queue, currentIndex, isPlaying, currentTime, duration, togglePlay, next, previous, seek } = usePlayer()
  const track = queue[currentIndex]

  if (!track) {
    return (
      <div className="flex h-full items-center justify-center bg-night">
        <p className="text-mute">No track loaded</p>
      </div>
    )
  }

  const displayTime = formatDuration(Math.floor(currentTime))
  const totalTime = formatDuration(Math.floor(duration) || 0)

  return (
    <div className="flex h-full flex-col bg-night">
      {/* Header with back button */}
      <header className="safe-top flex items-center justify-between px-4 pt-3 pb-4">
        <button
          type="button"
          onClick={onBack}
          className="rounded-full p-2 text-bright hover:bg-edge focus:ring-2 focus:ring-glow focus:outline-none"
          aria-label="Back"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
            <path strokeLinecap="round" strokeLinejoin="round" d="M15.41 7L8.83 1l-1.42 1.42L12.57 7 7.17 12.43 5.75 11 6.17 11.58 11.58 6.17 12.17 6.58z" />
          </svg>
        </button>
        <span className="text-sm text-mute">Now Playing</span>
        <span className="h-5 w-5" />
      </header>

      {/* Album artwork */}
      <main className="flex-1 items-center justify-center px-4 py-8 text-center">
        <div className="mx-auto mb-8 aspect-square w-full max-w-sm rounded-2xl bg-gradient-to-br from-panel2 to-edge shadow-2xl" />

        {/* Track info */}
        <div className="mb-12">
          <h2 className="mb-1 truncate text-2xl font-bold text-bright">
            {track.title || 'Unknown Track'}
          </h2>
          <p className="mt-1 text-sm text-mute">{track.artist || 'Unknown Artist'}</p>
        </div>

        {/* Controls */}
        <div className="flex flex-col items-center gap-5">
          {/* Seek bar */}
          <div className="w-full max-w-sm space-y-2">
            <input
              type="range"
              min="0"
              max={Math.floor(duration) || 0}
              value={Math.floor(currentTime)}
              onChange={(e) => seek(Number(e.target.value))}
              className="w-full accent-glow"
              aria-label="Seek"
            />
            <div className="flex justify-between text-xs text-mute">
              <span>{displayTime}</span>
              <span>{totalTime}</span>
            </div>
          </div>

          {/* Playback controls */}
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={previous}
              className="rounded-full p-3 text-mute hover:bg-edge focus:ring-2 focus:ring-glow focus:outline-none"
              aria-label="Previous track"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-6 w-6">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 5h2v14H6zM20 5v14L9 12z" />
              </svg>
            </button>

            <button
              type="button"
              onClick={togglePlay}
              className="rounded-full p-4 text-bright hover:bg-edge focus:ring-2 focus:ring-glow focus:outline-none"
              aria-label={isPlaying ? 'Pause' : 'Play'}
            >
              {isPlaying ? (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-7 w-7">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M7 5h4v14H7zM13 5h4v14h-4z" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-6 w-6">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M8 5v14l11-7z" />
                </svg>
              )}
            </button>

            <button
              type="button"
              onClick={next}
              className="rounded-full p-3 text-mute hover:bg-edge focus:ring-2 focus:ring-glow focus:outline-none"
              aria-label="Next track"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-6 w-6">
                <path strokeLinecap="round" strokeLinejoin="round" d="M16 5h2v14h-2zM4 5v14l11-7z" />
              </svg>
            </button>
          </div>
        </div>
      </main>
    </div>
  )
}

export default NowPlayingPage