/* Numbered track list item with square artwork placeholder */
function TrackRow({ number, title, artist }) {
  return (
    <li className="flex items-center gap-3">
      <div className="h-12 w-12 shrink-0 rounded-lg bg-gradient-to-br from-panel2 to-edge" />
      <div className="min-w-0 flex-1 text-left">
        <p className="truncate text-sm font-semibold text-bright">{title}</p>
        <p className="font-tech truncate text-[11px] text-mute">{artist}</p>
      </div>
      <span className="font-tech text-[11px] text-mute">{String(number).padStart(2, '0')}</span>
    </li>
  )
}

export default TrackRow
