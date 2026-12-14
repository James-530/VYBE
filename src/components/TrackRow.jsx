import { usePlayer } from '../lib/PlayerContext.jsx'

/* Numbered track list item with square artwork placeholder */
function TrackRow({ number, title, artist, track, playlist }) {
  const { queue, currentIndex, playTracks } = usePlayer()

  const playingThis = track && queue[currentIndex]?.id === track.id

  const handlePlay = () => {
    if (!track) return
    const tracks = playlist || [track]
    const startIndex = tracks.findIndex(t => t.id === track.id)
    playTracks(tracks, startIndex >= 0 ? startIndex : 0)
  }

  return (
    <li>
      <button
        type="button"
        onClick={handlePlay}
        className="flex w-full items-center gap-3 rounded-xl border border-edge bg-panel2 px-3 py-3 hover:bg-panel3/50 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow"
      >
        {/* Rank position - electric lime for highlight */}
        <span className="flex-none w-6 text-center font-tech text-sm text-glow">{number}</span>
        <div className="relative flex-none h-12 w-12 shrink-0 rounded-lg bg-gradient-to-br from-panel2 to-edge overflow-hidden">
          <div className="absolute inset-0 grid-texture opacity-20" />
        </div>
        <div className="min-w-0 flex-1 text-left">
          <p className={`truncate text-sm font-semibold ${playingThis ? 'text-glow glow-neon' : 'text-bright'}`}>
            {title}
          </p>
          <p className="font-tech truncate text-[11px] text-pulse/90 uppercase tracking-wider">
            {artist}
          </p>
        </div>
      </button>
    </li>
  )
}

export default TrackRow
