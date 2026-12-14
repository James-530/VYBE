// Compact now-playing bar, fixed between the page content and the bottom nav.
// Hidden until a track is playing.
import { usePlayer } from '../lib/PlayerContext.jsx'
import { formatDuration } from '../lib/metadata.js'
import { Shuffle, Repeat, Repeat1 } from 'lucide-react'

function MiniPlayer({ onMiniPlayerTap }) {
  const { queue, currentIndex, isPlaying, currentTime, duration, playError, togglePlay, next, previous, seek, isShuffled, toggleShuffle, repeatMode, toggleRepeat } = usePlayer()
  const track = queue[currentIndex]

  // Nothing loaded yet — no player.
  if (!track) return null

  return (
    <div
      onClick={onMiniPlayerTap}
      className="fixed inset-x-0 bottom-16 z-20 border-t border-edge bg-panel cursor-pointer shadow-lg transition-all duration-200"
    >
      {/* Live-signal progress line across the top edge */}
      <div
        aria-hidden="true"
        className="h-px w-full bg-gradient-to-r from-glow/60 via-pulse/40 to-transparent"
        style={{ opacity: isPlaying ? 1 : 0.3 }}
      />
      {playError && (
        <p className="px-4 pt-2 text-center text-xs text-mute">Couldn't play this track</p>
      )}

      <div className="flex items-center gap-3 px-4 py-2.5">
        <div className="relative h-10 w-10 shrink-0 rounded-md bg-gradient-to-br from-panel2 to-edge">
          {/* 3-bar equalizer over the artwork when playing */}
          {isPlaying && (
            <div aria-hidden="true" className="absolute inset-0 flex items-end justify-center gap-0.5 pb-1.5">
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  className="animate-eq w-1 rounded-sm bg-glow"
                  style={{ height: '60%', animationDelay: `${i * 0.18}s` }}
                />
              ))}
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-bright">{track.title}</p>
          <div className="mt-1 flex items-center gap-2">
            <span className="font-tech text-[10px] text-pulse/90">{formatDuration(Math.floor(currentTime))}</span>
            <input
              type="range"
              min="0"
              max={Math.floor(duration) || 0}
              value={Math.floor(currentTime)}
              onChange={(event) => seek(Number(event.target.value))}
              className="h-1 min-w-0 flex-1 accent-glow cursor-pointer"
              aria-label="Seek"
            />
            <span className="font-tech text-[10px] text-mute">{formatDuration(Math.floor(duration) || 0)}</span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              toggleShuffle()
            }}
            aria-label={isShuffled ? 'Shuffle on' : 'Shuffle off'}
            className={`rounded-full p-2 hover:bg-edge focus-visible:ring-2 focus-visible:ring-glow focus-visible:outline-none ${isShuffled ? 'text-glow' : 'text-mute'}`}
          >
            <Shuffle className={isShuffled ? 'fill-current' : 'stroke-current'} />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              previous()
            }}
            aria-label="Previous track"
            className="rounded-full p-2 text-mute hover:bg-edge focus-visible:ring-2 focus-visible:ring-glow focus-visible:outline-none"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 5h2v14H6zM20 5v14L9 12z" />
            </svg>
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              togglePlay()
            }}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="rounded-full p-2 text-bright hover:bg-edge focus-visible:ring-2 focus-visible:ring-glow focus-visible:outline-none"
          >
            {isPlaying ? (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-6 w-6">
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
            onClick={(e) => {
              e.stopPropagation()
              next()
            }}
            aria-label="Next track"
            className="rounded-full p-2 text-mute hover:bg-edge focus-visible:ring-2 focus-visible:ring-glow focus-visible:outline-none"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M16 5h2v14h-2zM4 5v14l11-7z" />
            </svg>
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              toggleRepeat()
            }}
            aria-label={repeatMode === 'one' ? 'Repeat one' : repeatMode === 'all' ? 'Repeat all' : 'Repeat off'}
            className={`rounded-full p-2 hover:bg-edge focus-visible:ring-2 focus-visible:ring-glow focus-visible:outline-none ${repeatMode !== 'off' ? 'text-glow' : 'text-mute'}`}
          >
            {repeatMode === 'all' && <Repeat />}
            {repeatMode === 'one' && <Repeat1 />}
            {repeatMode === 'off' && <Repeat />}
          </button>
        </div>
      </div>
    </div>
  )
}

export default MiniPlayer