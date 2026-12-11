/* Numbered track list item with square artwork placeholder */
function TrackRow({ number, title, artist }) {
  return (
    <li className="flex items-center gap-3">
      <div className="h-12 w-12 shrink-0 rounded-lg bg-gradient-to-br from-panel2 to-edge" />
      <div className="min-w-0 flex-1 text-left">
        <p className="truncate text-sm font-semibold text-bright">{title}</p>
        <p className="truncate text-xs text-mute">{artist}</p>
      </div>
      <span className="text-xs text-mute">{number}</span>
    </li>
  )
}

export default TrackRow
