// Library grouping helpers: artists and albums from track metadata.
// Normalizes and groups tracks with graceful fallbacks for missing data.

const UNKNOWN_ARTIST = 'Unsorted'
const UNKNOWN_ALBUM = 'Singles'

function normalize(str) {
  return (str || '').trim()
}

export const SORT_OPTIONS = [
  { id: 'title-asc', label: 'Title A–Z' },
  { id: 'title-desc', label: 'Title Z–A' },
  { id: 'artist-asc', label: 'Artist A–Z' },
  { id: 'artist-desc', label: 'Artist Z–A' },
  { id: 'recent', label: 'Recently Added' },
  { id: 'duration', label: 'Duration' },
]

// Returns a new sorted array; the input list is never reordered.
export function sortTracks(tracks, sortId) {
  return [...tracks].sort(comparatorFor(sortId))
}

// Tracks matching the query in title, artist, or album, case-insensitive.
// Empty/whitespace query returns the input list unchanged.
export function filterTracks(tracks, query) {
  const q = (query || '').trim().toLowerCase()
  if (!q) return tracks
  return tracks.filter(
    (t) =>
      String(t.title || '').toLowerCase().includes(q) ||
      String(t.artist || '').toLowerCase().includes(q) ||
      String(t.album || '').toLowerCase().includes(q)
  )
}

function comparatorFor(sortId) {
  switch (sortId) {
    case 'title-asc': return byString((t) => t.title, (t) => t.artist)
    case 'title-desc': return reverse(byString((t) => t.title, (t) => t.artist))
    case 'artist-asc': return byString((t) => t.artist, (t) => t.title)
    case 'artist-desc': return reverse(byString((t) => t.artist, (t) => t.title))
    case 'recent': return (a, b) => asTime(b.addedAt) - asTime(a.addedAt)
    case 'duration': return durationComparator
    default: return () => 0
  }
}

function byString(pick, tieBreak) {
  return (a, b) => {
    const cmp = String(pick(a) || '').localeCompare(String(pick(b) || ''), undefined, { sensitivity: 'base' })
    if (cmp !== 0) return cmp
    return String(tieBreak(a) || '').localeCompare(String(tieBreak(b) || ''), undefined, { sensitivity: 'base' })
  }
}

function reverse(cmp) {
  return (a, b) => cmp(b, a)
}

// addedAt is an ISO string for picked files and an epoch number for
// MediaStore tracks; Date.parse handles strings, numbers pass through.
function asTime(value) {
  const n = typeof value === 'number' ? value : Date.parse(value)
  return Number.isFinite(n) ? n : 0
}

// Longest first; unknown durations always last.
function durationComparator(a, b) {
  if (a.duration == null && b.duration == null) return 0
  if (a.duration == null) return 1
  if (b.duration == null) return -1
  return b.duration - a.duration
}

function groupByArtist(tracks) {
  const map = new Map()

  for (const track of tracks) {
    const artist = normalize(track.artist) || UNKNOWN_ARTIST
    const key = artist.toLowerCase()
    const existing = map.get(key)
    if (existing) {
      existing.tracks.push(track)
      existing.trackCount++
    } else {
      map.set(key, { name: artist, trackCount: 1, tracks: [track] })
    }
  }

  return Array.from(map.values()).sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
  )
}

function groupByAlbum(tracks) {
  const map = new Map()

  for (const track of tracks) {
    const artist = normalize(track.artist) || UNKNOWN_ARTIST
    // Missing album metadata: name the album after its artist instead.
    const album = normalize(track.album) || artist
    const key = `${artist.toLowerCase()}|${album.toLowerCase()}`

    const existing = map.get(key)
    if (existing) {
      existing.tracks.push(track)
      existing.trackCount++
    } else {
      map.set(key, {
        name: album,
        artist,
        trackCount: 1,
        tracks: [track],
      })
    }
  }

  return Array.from(map.values()).sort((a, b) => {
    const artistCompare = a.artist.localeCompare(b.artist, undefined, { sensitivity: 'base' })
    if (artistCompare !== 0) return artistCompare
    return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
  })
}

export function getArtists(tracks) {
  return groupByArtist(tracks)
}

export function getAlbums(tracks) {
  return groupByAlbum(tracks)
}

export { UNKNOWN_ARTIST, UNKNOWN_ALBUM }