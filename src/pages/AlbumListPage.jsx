import { useState, useEffect } from 'react'
import Header from '../components/Header.jsx'
import AlbumCard from '../components/AlbumCard.jsx'
import TrackListPage from './TrackListPage.jsx'
import { getAlbums } from '../lib/library.js'

function AlbumListPage({ tracks, loaded, storageError, showHeader = true }) {
  const [albums, setAlbums] = useState([])
  const [selectedAlbum, setSelectedAlbum] = useState(null)

  useEffect(() => {
    if (tracks) {
      setAlbums(getAlbums(tracks))
    }
  }, [tracks])

  if (!loaded) {
    return (
      <>
        {showHeader && <Header title="Albums" subtitle="Your albums" />}
        <div className="flex flex-1 items-center justify-center p-5">
          <div className="w-8 h-8 animate-spin rounded-full border-2 border-glow border-t-transparent" />
        </div>
      </>
    )
  }

  if (storageError) {
    return (
      <>
        {showHeader && <Header title="Albums" subtitle="Your albums" />}
        <p className="px-4 pb-4 text-sm text-mute">Storage not available on this device.</p>
      </>
    )
  }

  if (selectedAlbum) {
    return (
      <TrackListPage
        title={selectedAlbum.name}
        subtitle={selectedAlbum.artist}
        tracks={selectedAlbum.tracks}
        onBack={() => setSelectedAlbum(null)}
      />
    )
  }

  return (
    <>
      {showHeader ? <Header title="Albums" subtitle="Your albums" /> : (
        <header className="px-5 pt-3 pb-4">
          <h1 className="text-2xl font-bold tracking-tight text-bright">Albums</h1>
          <p className="mt-1 text-sm text-mute">Your albums</p>
        </header>
      )}
      <div className="space-y-8 px-4 min-w-0 overflow-x-hidden">
        {albums.length === 0 ? (
          <div className="flex flex-col items-center gap-4 pt-16">
            <p className="text-lg font-semibold text-bright">No albums yet</p>
            <p className="text-center text-sm text-mute">
              Add music to your library to see albums here.
            </p>
          </div>
        ) : (
          <div className="no-scrollbar -mx-4 flex gap-4 overflow-x-auto px-4">
            {albums.map((album) => (
              <AlbumCard
                key={`${album.artist}|${album.name}`}
                title={album.name}
                artist={album.artist}
                trackCount={album.trackCount}
                onPlay={() => setSelectedAlbum(album)}
              />
            ))}
          </div>
        )}
      </div>
    </>
  )
}

export default AlbumListPage