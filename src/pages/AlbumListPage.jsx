import { useState, useMemo } from 'react'
import Header from '../components/Header.jsx'
import AlbumCard from '../components/AlbumCard.jsx'
import TrackListPage from './TrackListPage.jsx'
import { getAlbums } from '../lib/library.js'

function AlbumListPage({ tracks, loaded, storageError, showHeader = true, onTrackDeleted }) {
  const [selectedAlbumKey, setSelectedAlbumKey] = useState(null)

  // Compute albums from tracks - using useMemo avoids the set-state-in-effect lint error
  const albums = useMemo(() => {
    if (!tracks) return []
    return getAlbums(tracks)
  }, [tracks])

  // Derive the selected album from live data so deletes stay in sync
  const selectedAlbum = selectedAlbumKey
    ? albums.find((a) => `${a.artist}|${a.name}` === selectedAlbumKey)
    : null

  if (!loaded) {
    return (
      <>
        {showHeader && <Header title="Albums" subtitle="Digital Frequency — Your albums" signalDot />}
        <div className="flex flex-1 items-center justify-center p-5">
          <div className="w-8 h-8 animate-spin rounded-full border-2 border-glow border-t-transparent" />
        </div>
      </>
    )
  }

  if (storageError) {
    return (
      <>
        {showHeader && <Header title="Albums" subtitle="Digital Frequency — Your albums" signalDot />}
        <p className="px-4 pb-4 text-sm font-tech text-pulse/90 uppercase tracking-wider">storage not available</p>
      </>
    )
  }

  if (selectedAlbum) {
    return (
      <TrackListPage
        title={selectedAlbum.name}
        subtitle={selectedAlbum.artist}
        tracks={selectedAlbum.tracks}
        onTrackDeleted={onTrackDeleted}
        onBack={() => setSelectedAlbumKey(null)}
      />
    )
  }

  return (
    <>
      {showHeader ? <Header title="Albums" subtitle="Digital Frequency — Your albums" signalDot /> : (
        <header className="px-5 pt-3 pb-4">
          <h1 className="text-2xl font-bold tracking-tight text-bright">Albums</h1>
          <p className="mt-1 text-sm font-tech text-pulse/90 uppercase tracking-wider">Your albums</p>
        </header>
      )}
      <div className="space-y-8 px-4 min-w-0 overflow-x-hidden">
        {albums.length === 0 ? (
          <div className="flex flex-col items-center gap-4 pt-16">
            <p className="text-lg font-tech text-bright uppercase tracking-wider">no albums yet</p>
            <p className="text-center text-sm font-tech text-pulse/90 uppercase tracking-wider">
              add music to your library to see albums here
            </p>
          </div>
        ) : (
          <div className="scrollbar-cyan -mx-4 flex gap-4 overflow-x-auto px-4">
            {albums.map((album) => (
              <AlbumCard
                key={`${album.artist}|${album.name}`}
                title={album.name}
                artist={album.artist}
                trackCount={album.trackCount}
                onOpenPlayer={() => setSelectedAlbumKey(`${album.artist}|${album.name}`)}
              />
            ))}
          </div>
        )}
      </div>
    </>
  )
}

export default AlbumListPage