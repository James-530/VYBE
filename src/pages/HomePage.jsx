import Header from '../components/Header.jsx'
import AlbumCard from '../components/AlbumCard.jsx'
import TrackRow from '../components/TrackRow.jsx'

const recent = [
  { title: 'Midnight Drive', artist: 'Nova Waves' },
  { title: 'Paper Hearts', artist: 'Lumen' },
  { title: 'Gravity Falls', artist: 'Echo Park' },
  { title: 'Slow Motion', artist: 'Kite & Coast' },
  { title: 'Neon Rain', artist: 'Streetlight' },
  { title: 'Afterglow', artist: 'Mirabel' },
]

const topTracks = [
  { title: 'Midnight Drive', artist: 'Nova Waves' },
  { title: 'Paper Hearts', artist: 'Lumen' },
  { title: 'Gravity Falls', artist: 'Echo Park' },
  { title: 'Slow Motion', artist: 'Kite & Coast' },
]

function HomePage() {
  return (
    <>
      <Header title="VYBE" subtitle="Your music, your vibe" />

      <div className="space-y-8 px-5">
        <section>
          <h2 className="mb-3 text-lg font-bold text-bright">Recently played</h2>
          <div className="no-scrollbar -mx-5 flex gap-4 overflow-x-auto px-5">
            {recent.map((album) => (
              <AlbumCard key={album.title} {...album} />
            ))}
          </div>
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

export default HomePage
