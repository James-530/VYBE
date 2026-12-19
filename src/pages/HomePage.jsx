import { useEffect, useState } from 'react'
import Header from '../components/Header.jsx'
import AlbumCard from '../components/AlbumCard.jsx'
import TrackRow from '../components/TrackRow.jsx'
import {
  SkeletonHeader,
  SkeletonSectionHeader,
  SkeletonAlbumRow,
  SkeletonTrackList,
  SkeletonButton
} from '../components/Skeleton.jsx'
import { listHistory, clearHistory, listTracks } from '../lib/db.js'
import { usePlayer } from '../lib/PlayerContext.jsx'

// Sort history entries by playCount descending, then by lastPlayed descending for ties
function sortTopTracks(history) {
  return [...history].sort((a, b) => {
    // Primary sort: playCount descending
    if ((b.playCount || 0) !== (a.playCount || 0)) {
      return (b.playCount || 0) - (a.playCount || 0)
    }
    // Secondary sort: lastPlayed descending (more recent wins ties)
    return b.lastPlayed - a.lastPlayed
  })
}

async function loadRecentlyPlayed() {
  const history = await listHistory()
  // History entries already sorted newest-first; keep top 50
  const historyTop50 = history.slice(0, 50)

  // Fetch all tracks to look up full track data by trackId
  const allTracks = await listTracks()
  const trackMap = new Map(allTracks.map(t => [t.id, t]))

  // Combine history with full track data where available
  return historyTop50.map((h) => {
    const track = trackMap.get(h.trackId)
    return {
      id: h.trackId,
      track: track || {
        id: h.trackId,
        title: h.title,
        artist: h.artist,
        blob: h.blob,
        duration: h.duration,
        sourceUri: h.sourceUri,
      },
      title: h.title,
      artist: h.artist,
    }
  })
}

async function loadTopTracks() {
  // Get all history entries
  const history = await listHistory()

  // Sort by play count descending, get top 10
  const sorted = sortTopTracks(history)
  const top10 = sorted.slice(0, 10)

  // Fetch all tracks to look up full track data by trackId
  const allTracks = await listTracks()
  const trackMap = new Map(allTracks.map(t => [t.id, t]))

  // Combine with full track data, filter out unavailable tracks (no blob)
  return top10
    .map((h) => {
      const track = trackMap.get(h.trackId)
      return {
        id: h.trackId,
        track: track || {
          id: h.trackId,
          title: h.title,
          artist: h.artist,
          blob: h.blob,
          duration: h.duration,
          sourceUri: h.sourceUri,
          sourceName: h.sourceName,
        },
        title: h.title,
        artist: h.artist,
        playCount: h.playCount || 0,
      }
    })
    .filter(item => item.track?.blob || item.track?.sourceUri)
}

function HomePage({ onOpenNowPlaying }) {
  const [recent, setRecent] = useState([])
  const [topTracks, setTopTracks] = useState([])
  const [loading, setLoading] = useState(true)
  const [ready, setReady] = useState(false)
  const { playTracks } = usePlayer()

  // 300ms skeleton gate (matches other pages)
  useEffect(() => {
    const timer = setTimeout(() => setReady(true), 300)
    return () => clearTimeout(timer)
  }, [])

  const handleOpenPlayer = (track) => {
    const trackArray = recent.map(item => item.track).filter(Boolean)
    const startIndex = trackArray.findIndex(t => t.id === track.id)
    playTracks(trackArray, startIndex >= 0 ? startIndex : 0)
    if (onOpenNowPlaying) {
      onOpenNowPlaying(track)
    }
  }

  
  useEffect(() => {
    Promise.all([loadRecentlyPlayed(), loadTopTracks()])
      .then(([recentList, topList]) => {
        setRecent(recentList)
        setTopTracks(topList)
        setLoading(false)
      })
      .catch((err) => {
        console.error('VYBE HomePage: failed to load home data', err)
        setLoading(false)
      })
  }, [])

  if (loading || !ready) {
    return (
      <>
        <div className="grid-texture space-y-8 px-5">
          <SkeletonHeader staggerDelay={0} />
          <section>
            <SkeletonSectionHeader staggerDelay={0} />
            <SkeletonAlbumRow count={5} staggerBase={150} />
          </section>

          <section>
            <SkeletonSectionHeader staggerDelay={0} />
            <SkeletonButton staggerDelay={0} />
            <SkeletonTrackList count={3} staggerBase={200} />
          </section>
        </div>
      </>
    )
  }

  return (
    <>
      <Header title="VYBE" subtitle="Digital Frequency — Your vibe, processed" />

      <div className="stagger grid-texture space-y-8 px-5">
        <section>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-lg font-bold text-bright">Recently played</h2>
            <div className="flex items-center gap-3">
              {recent.length > 0 && (
                <button
                  onClick={() => clearHistory().then(() => {
                    setRecent([])
                    setTopTracks([])
                  })}
                  className="font-tech text-[11px] text-mute hover:text-bright focus-visible:ring-2 focus-visible:ring-glow px-2 py-1 rounded uppercase tracking-wider"
                  aria-label="Clear history"
                >
                  Clear
                </button>
              )}
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 shrink-0 rounded-full bg-glow"
              />
            </div>
          </div>
          {recent.length === 0 ? (
            <p className="font-tech text-[11px] text-mute uppercase tracking-wider">
              No signal received yet
            </p>
          ) : (
            <div className="-mx-5 flex gap-4 overflow-x-auto overflow-y-clip px-5">
              {recent.map((item) => (
                <div key={item.id} className="w-36 shrink-0">
                  <AlbumCard
                    title={item.title}
                    artist={item.artist}
                    track={item.track}
                    onOpenPlayer={handleOpenPlayer}
                  />
                </div>
              ))}
            </div>
          )}
        </section>

        <section>
          <div className="flex items-center gap-2 mb-3">
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 shrink-0 rounded-full bg-pulse"
            />
            <h2 className="text-lg font-bold text-bright">Top tracks</h2>
          </div>
          {topTracks.length === 0 ? (
            <p className="font-tech text-[11px] text-mute uppercase tracking-wider">
              No top tracks yet
            </p>
          ) : (
            <ul className="space-y-3">
              {topTracks.map((item, i) => (
                <TrackRow
                  key={item.id}
                  number={i + 1}
                  track={item.track}
                  title={item.title}
                  artist={item.artist}
                  playlist={topTracks.map(t => t.track).filter(Boolean)}
                />
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  )
}

export default HomePage