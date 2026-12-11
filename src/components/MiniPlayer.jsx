// Compact now-playing bar, fixed between the page content and the bottom nav.
// Hidden until a track is playing.
import { usePlayer } from '../lib/PlayerContext.jsx'
import { formatDuration } from '../lib/metadata.js'

function MiniPlayer() {
  const { queue, currentIndex, isPlaying, currentTime, duration, playError, togglePlay, next, previous, seek } = usePlayer()
  const track = queue[currentIndex]

  // Nothing loaded yet — no player.
  if (!track) return null

  return (
    <div className="safe-bottom fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-20 border-t border-edge bg-panel">
      {playError && (
        <p className="px-4 pt-2 text-center text-xs text-mute">Couldn't play this track</p>
      )}

      <div className="flex items-center gap-3 px-4 py-2.5">
        <div className="h-10 w-10 shrink-0 rounded-md bg-gradient-to-br from-panel2 to-edge" />

        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-bright">{track.title}</p>
          <div className="mt-1 flex items-center gap-2">
            <span className="text-[10px] text-mute">{formatDuration(Math.floor(currentTime))}</span>
            <input
              type="range"
              min="0"
              max={Math.floor(duration) || 0}
              value={Math.floor(currentTime)}
              onChange={(event) => seek(Number(event.target.value))}
              className="h-1 min-w-0 flex-1 accent-glow"
              aria-label="Seek"
            />
            <span className="text-[10px] text-mute">{formatDuration(Math.floor(duration) || 0)}</span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={previous}
            aria-label="Previous track"
            className="p-2 text-mute"
          >
            <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5">
              <path d="M6 5h2v14H6zM20 5v14L9 12z" />
            </svg>
          </button>
          <button
            type="button"
            onClick={togglePlay}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="p-2 text-bright"
          >
            {isPlaying ? (
              <svg viewBox="0 0 24 24" fill="currentColor" className="h-6 w-6">
                <path d="M7 5h4v14H7zM13 5h4v14h-4z" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" fill="currentColor" className="h-6 w-6">
                <path d="M8 5v14l11-7z" />
              </svg>
            )}
          </button>
          <button
            type="button"
            onClick={next}
            aria-label="Next track"
            className="p-2 text-mute"
          >
            <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5">
              <path d="M16 5h2v14h-2zM4 5v14l11-7z" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  )
}

export default MiniPlayer
