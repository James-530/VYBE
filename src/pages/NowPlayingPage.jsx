import { usePlayer } from '../lib/PlayerContext.jsx'
import { useFavoritesContext } from '../lib/useFavorites.jsx'
import { formatDuration } from '../lib/metadata.js'
import { Shuffle, Repeat, Repeat1 } from 'lucide-react'

// Heart icon for favorites (outlined = not favorited)
const HeartIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
    <path strokeLinecap="round" strokeLinejoin="round" d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
  </svg>
)

// Heart icon for favorites (filled = favorited)
const HeartFilledIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5">
    <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
  </svg>
)

function NowPlayingPage({ onBack }) {
  const { queue, currentIndex, isPlaying, currentTime, duration, togglePlay, next, previous, seek, isShuffled, toggleShuffle, repeatMode, toggleRepeat } = usePlayer()
  const { isFavorite, toggleFavorite } = useFavoritesContext()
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
  const progress = duration > 0 ? Math.min(1, Math.max(0, currentTime / duration)) : 0
  const circumference = 2 * Math.PI * 45 // 2πr for r=45

  return (
    <div className="grid-texture flex h-full flex-col bg-night">
      {/* Header with back button */}
      <header className="safe-top flex items-center justify-between px-4 pt-3 pb-4">
        <button
          type="button"
          onClick={onBack}
          className="rounded-full p-2 text-bright hover:bg-edge focus-visible:ring-2 focus-visible:ring-glow"
          aria-label="Back"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 5l-7 7 7 7" />
          </svg>
        </button>
        <span className="font-tech text-[11px] uppercase tracking-[0.2em] text-pulse/90">
          Now Playing
        </span>
        <button
          type="button"
          onClick={() => toggleFavorite(track)}
          className={`rounded-full p-2 hover:bg-edge focus-visible:ring-2 focus-visible:ring-glow ${isFavorite(track.id) ? 'text-glow' : 'text-bright'}`}
          aria-label={isFavorite(track.id) ? 'Remove from favorites' : 'Add to favorites'}
          aria-pressed={isFavorite(track.id)}
        >
          {isFavorite(track.id) ? <HeartFilledIcon /> : <HeartIcon />}
        </button>
      </header>

      {/* Album artwork */}
      <main className="flex-1 items-center justify-center px-4 py-8 text-center">
        <div className="relative isolate mx-auto mb-8 aspect-square w-full max-w-sm overflow-hidden rounded-2xl bg-gradient-to-br from-panel2 to-edge shadow-2xl">
          {/* Cyan glow behind art (Now Playing ambience) */}
          <div
            aria-hidden="true"
            className="absolute inset-0 rounded-2xl bg-pulse/10"
            style={{ opacity: isPlaying ? 1 : 0.4 }}
          />
          {/* Live equalizer bars inside the art (7 bars) */}
          {isPlaying && (
            <div
              aria-hidden="true"
              className="absolute inset-0 flex items-end justify-center gap-1 pb-3 overflow-hidden"
              style={{ pointerEvents: 'none' }}
            >
              {[0, 1, 2, 3, 4, 5, 6].map((i) => (
                <span
                  key={i}
                  className="animate-eq w-1.5 rounded-full bg-pulse/70"
                  style={{
                    height: `${40 + (i % 3) * 20}%`,
                    animationDelay: `${i * 0.12}s`,
                  }}
                />
              ))}
            </div>
          )}
        </div>

        {/* Track info */}
        <div className="mb-8">
          <h2 className={`truncate text-2xl font-bold text-bright ${isPlaying ? 'text-glow-neon' : ''}`}>
            {track.title || 'Unknown Track'}
          </h2>
          <p className={`font-tech text-[11px] uppercase tracking-wider ${isPlaying ? 'text-glow' : 'text-pulse/80'}`}>
            {track.artist || 'Unknown Artist'}
          </p>
        </div>

        {/* Controls */}
        <div className="flex flex-col items-center gap-5">
          {/* Seek bar - static track with moving yellow fill */}
          <div className="w-full max-w-sm space-y-2">
            <div className="relative">
              {/* Static track - always visible */}
              <div className="absolute top-0 left-0 z-20 h-1 w-full rounded-full bg-edge" />
              {/* Progress fill - yellow bar (moves) */}
              <div
                aria-hidden="true"
                className="absolute top-0 left-0 z-20 h-1 rounded-full bg-glow transition-all duration-100"
                style={{ width: `${progress * 100}%` }}
              />
              {/* Range input - transparent track, visible thumb */}
              <input
                type="range"
                min="0"
                max={Math.floor(duration) || 0}
                value={Math.floor(currentTime)}
                onChange={(e) => seek(Number(e.target.value))}
                className="absolute top-0 left-0 z-30 h-1 w-full appearance-none cursor-pointer rounded-full bg-transparent [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-glow [&::-webkit-slider-thumb]:ring-2 [&::-webkit-slider-thumb]:ring-night [&::-webkit-slider-thumb]:z-40"
                aria-label="Seek"
              />
            </div>
            <div className="flex justify-between text-xs text-mute">
              <span className="font-tech">{displayTime}</span>
              <span className="font-tech">{totalTime}</span>
            </div>
          </div>

          {/* Playback controls */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={toggleShuffle}
              className={`rounded-full p-3 hover:bg-edge focus-visible:ring-2 focus-visible:ring-glow ${isShuffled ? 'text-glow' : 'text-mute'}`}
              aria-label={isShuffled ? 'Shuffle on' : 'Shuffle off'}
              aria-pressed={isShuffled}
            >
              <Shuffle className={isShuffled ? 'fill-current' : 'stroke-current'} />
            </button>

            <button
              type="button"
              onClick={previous}
              className="rounded-full p-3 text-mute hover:bg-edge focus-visible:ring-2 focus-visible:ring-glow"
              aria-label="Previous track"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-6 w-6">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 5h2v14H6zM20 5v14L9 12z" />
              </svg>
            </button>

            <button
              type="button"
              onClick={togglePlay}
              className="rounded-full p-4 text-bright hover:bg-edge focus-visible:ring-2 focus-visible:ring-glow"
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
              className="rounded-full p-3 text-mute hover:bg-edge focus-visible:ring-2 focus-visible:ring-glow"
              aria-label="Next track"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-6 w-6">
                <path strokeLinecap="round" strokeLinejoin="round" d="M16 5h2v14h-2zM4 5v14l11-7z" />
              </svg>
            </button>

            <button
              type="button"
              onClick={toggleRepeat}
              className={`rounded-full p-3 hover:bg-edge focus-visible:ring-2 focus-visible:ring-glow ${repeatMode !== 'off' ? 'text-glow' : 'text-mute'}`}
              aria-label={repeatMode === 'one' ? 'Repeat one' : repeatMode === 'all' ? 'Repeat all' : 'Repeat off'}
              aria-pressed={repeatMode !== 'off'}
            >
              {repeatMode === 'all' && <Repeat />}
              {repeatMode === 'one' && <Repeat1 />}
              {repeatMode === 'off' && <Repeat />}
            </button>
          </div>
        </div>
      </main>

      {/* Circular progress indicator at bottom */}
      <div className="relative isolate mx-auto mb-6 w-32 h-32">
        <svg viewBox="0 0 100 100" className="w-full h-full">
          {/* Background circle - light gray track */}
          <circle
            cx="50"
            cy="50"
            r="45"
            fill="none"
            stroke="rgba(139, 147, 167, 0.2)"
            strokeWidth="8"
          />
          {/* Progress circle - yellow fill */}
          <circle
            cx="50"
            cy="50"
            r="45"
            fill="none"
            stroke="#c8fa3d"
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={circumference * (1 - progress)}
            className="transition-all duration-100"
          />
          {/* Moving dot on circumference */}
          <circle
            cx="50"
            cy="50"
            r="45"
            fill="#c8fa3d"
            className="transition-all duration-100"
            style={{
              transform: `translate(${Math.cos(2 * Math.PI * progress - Math.PI / 2) * 45}px, ${Math.sin(2 * Math.PI * progress - Math.PI / 2) * 45}px)`,
            }}
          />
        </svg>
      </div>
    </div>
  )
}

export default NowPlayingPage