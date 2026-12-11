import Header from '../components/Header.jsx'

const playlists = [
  { name: 'Workout Energy', count: 12 },
  { name: 'Late Night Focus', count: 8 },
  { name: 'Road Trip', count: 20 },
]

function PlaylistsPage() {
  return (
    <>
      <Header title="Playlists" subtitle="Your collections" />

      <div className="space-y-3 px-5">
        <button
          type="button"
          className="w-full rounded-xl border border-dashed border-edge py-4 font-semibold text-glow"
        >
          + New playlist
        </button>

        {playlists.map((pl) => (
          <button
            key={pl.name}
            type="button"
            className="flex w-full items-center gap-3 rounded-xl bg-panel px-4 py-4 text-left"
          >
            <div className="h-12 w-12 shrink-0 rounded-lg bg-gradient-to-br from-panel2 to-edge" />
            <div>
              <p className="font-semibold text-bright">{pl.name}</p>
              <p className="text-xs text-mute">{pl.count} songs</p>
            </div>
          </button>
        ))}
      </div>
    </>
  )
}

export default PlaylistsPage
