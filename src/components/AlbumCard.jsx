/* Small square artwork placeholder + text, used in horizontal rows */
function AlbumCard({ title, artist, trackCount, track, onOpenPlayer }) {
  const handleClick = () => {
    if (onOpenPlayer) {
      onOpenPlayer(track)
    }
  }
  return (
    <button
      type="button"
      onClick={handleClick}
      className="w-36 shrink-0 text-left focus-visible:ring-2 focus-visible:ring-glow rounded-xl hover:bg-panel2/50 transition-colors duration-150 disabled:opacity-50 disabled:cursor-not-allowed"
      disabled={!onOpenPlayer}
      aria-label={`Open ${title} by ${artist} in full player`}
    >
      <div className="aspect-square w-full bg-gradient-to-br from-panel2 to-edge" />
      <p className="mt-2 truncate text-sm font-semibold text-bright">{title}</p>
      <p className="font-tech truncate text-[11px] text-mute">{artist}</p>
      {trackCount !== undefined && (
        <p className="font-tech truncate text-[11px] text-pulse/80">
          {trackCount} {trackCount === 1 ? 'track' : 'tracks'}
        </p>
      )}
    </button>
  )
}

export default AlbumCard
