import { useEffect, useState } from 'react'
import Header from '../components/Header.jsx'
import AlbumCard from '../components/AlbumCard.jsx'
import TrackRow from '../components/TrackRow.jsx'
import { listHistory, clearHistory } from '../lib/db.js'

async function loadRecentlyPlayed() {
  const history = await listHistory()
  // History entries already sorted newest-first; keep top 50
  return history.slice(0, 50).map((h) => ({
    title: h.title,
    artist: h.artist,
  }))
}

function HomePage() {
  const [recent, setRecent] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadRecentlyPlayed().then(setRecent).finally(() => setLoading(false))
  }, [])

  if (loading) {
    return (
      <div className="min-h-screen bg-night p-5">
        <p className="text-mute">Loading...</p>
      </div>
    )
  }

  return (
    <>
      <Header title="VYBE" subtitle="Your music, your vibe" />

      <div className="space-y-8 px-5">
        <section>
          <h2 className="mb-3 text-lg font-bold text-bright">Recently played</h2>
          {recent.length === 0 ? (
            <p className="text-mute">No played tracks yet</p>
          ) : (
            <div className="flex items-center space-x-3">
              {recent.map((track) => (
                <AlbumCard key={track.title} {...track} />
              ))}
              <button
                onClick={() => clearHistory().then(() => setRecent([]))}
                className="text-xs text-muted hover:text-bright focus-visible:ring-2 focus-visible:ring-glow px-2 py-1 rounded"
                aria-label="Clear history"
              >
                Clear
              </button>
            </div>
          )}
        </section>

        <section>
          <h2 className="mb-3 text-lg font-bold text-bright">Top tracks</h2>
          <ul className="space-y-3">
            {topTracks.map((track, i) => (
              <TrackRow key={track.title} number={i + 1} {...track} />
            ))}
          </ul>
        </section>
      </div>
    </>
  )
}

const topTracks = [
  { title: 'Midnight Drive', artist: 'Nova Waves' },
  { title: 'Paper Hearts', artist: 'Lumen' },
  { title: 'Gravity Falls', artist: 'Echo Park' },
  { title: 'Slow Motion', artist: 'Kite & Coast' },
]

export default HomePage
