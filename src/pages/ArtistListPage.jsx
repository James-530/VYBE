import { useState, useMemo } from 'react'
import Header from '../components/Header.jsx'
import TrackListPage from './TrackListPage.jsx'
import { SkeletonBase } from '../components/Skeleton.jsx'
import { getArtists } from '../lib/library.js'

function ArtistListPage({ tracks, loaded, storageError, showHeader = true, onTrackDeleted }) {
  const [selectedArtistName, setSelectedArtistName] = useState(null)

  // Compute artists from tracks - using useMemo avoids the set-state-in-effect lint error
  const artists = useMemo(() => {
    if (!tracks) return []
    return getArtists(tracks)
  }, [tracks])

  // Derive the selected artist from live data so deletes stay in sync
  const selectedArtist = selectedArtistName
    ? artists.find((a) => a.name === selectedArtistName)
    : null

  if (!loaded) {
    return (
      <>
        {showHeader && <Header title="Artists" subtitle="Digital Frequency — Your artists" signalDot />}
        <ul className="space-y-2 px-4 min-w-0">
          {[0, 1, 2, 3, 4].map((i) => (
            <li key={i} className="flex w-full items-center gap-3 rounded-xl bg-panel2 px-4 py-3">
              <SkeletonBase className="h-12 w-12 shrink-0 rounded-lg bg-edge" delay={i * 100} />
              <div className="min-w-0 flex-1">
                <SkeletonBase className="h-4 w-1/2 rounded bg-edge" delay={50 + i * 100} />
                <SkeletonBase className="mt-2 h-3 w-1/4 rounded bg-edge" delay={100 + i * 100} />
              </div>
            </li>
          ))}
        </ul>
      </>
    )
  }

  if (storageError) {
    return (
      <>
        {showHeader && <Header title="Artists" subtitle="Digital Frequency — Your artists" signalDot />}
        <p className="px-4 text-sm font-tech text-pulse/90 uppercase tracking-wider">
          storage not available
        </p>
      </>
    )
  }

  if (selectedArtist) {
    return (
      <div className="min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden" data-library-scroll="true">
        <TrackListPage
          title={selectedArtist.name}
          subtitle={`${selectedArtist.trackCount} ${selectedArtist.trackCount === 1 ? 'track' : 'tracks'}`}
          tracks={selectedArtist.tracks}
          onTrackDeleted={onTrackDeleted}
          onBack={() => setSelectedArtistName(null)}
        />
      </div>
    )
  }

  return (
    <>
      {showHeader ? <Header title="Artists" subtitle="Digital Frequency — Your artists" signalDot /> : (
        <header className="shrink-0 px-5 pt-3 pb-4">
          <h1 className="text-2xl font-bold tracking-tight text-bright">Artists</h1>
          <p className="mt-1 text-sm font-tech text-pulse/90 uppercase tracking-wider">Your artists</p>
        </header>
      )}
      <div className="min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden" data-library-scroll="true">
        <div className="space-y-3 px-4 min-w-0 overflow-x-hidden">
          {artists.length === 0 ? (
            <div className="flex flex-col items-center gap-4 pt-16">
              <p className="text-lg font-tech text-bright uppercase tracking-wider">no artists yet</p>
              <p className="text-center text-sm font-tech text-pulse/90 uppercase tracking-wider">
                add music to your library to see artists here
              </p>
            </div>
          ) : (
            <ul className="stagger space-y-2 min-w-0">
              {artists.map((artist) => (
                <li key={artist.name} className="flex w-full items-center gap-3 rounded-xl bg-panel2 px-4 py-3 min-w-0 overflow-x-hidden">
                  <button
                    type="button"
                    onClick={() => setSelectedArtistName(artist.name)}
                    className="flex-1 flex items-center gap-3 text-left min-w-0"
                  >
                    <div className="relative flex-none h-12 w-12 shrink-0 rounded-lg bg-gradient-to-br from-panel2 to-edge overflow-hidden">
                      <div className="absolute inset-0 grid-texture opacity-20" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-base font-semibold text-bright">
                        {artist.name}
                      </p>
                      <p className="truncate text-xs font-tech text-pulse/90 uppercase tracking-wider">
                        {artist.trackCount} {artist.trackCount === 1 ? 'track' : 'tracks'}
                      </p>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </>
  )
}

export default ArtistListPage