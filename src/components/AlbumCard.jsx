/* Small square artwork placeholder + text, used in horizontal rows */
function AlbumCard({ title, artist }) {
  return (
    <div className="w-36 shrink-0 text-left">
      <div className="aspect-square w-full rounded-xl bg-gradient-to-br from-panel2 to-edge" />
      <p className="mt-2 truncate text-sm font-semibold text-bright">{title}</p>
      <p className="truncate text-xs text-mute">{artist}</p>
    </div>
  )
}

export default AlbumCard
