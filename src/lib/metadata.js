// "Artist - Title" separator used by both extraction and correction.
const TITLE_SEPARATOR = /\s+[-–]\s+/

// Treat empty strings, "N/A" and similar placeholders as missing metadata.
// Also invalid: the app's current fallbacks ("Unsorted", "Singles",
// "Unknown Track") and old ones ("Unknown Artist/Album") so stored
// records get migrated to the new names.
function isValidMetadataValue(value) {
  if (typeof value !== 'string') return false
  const trimmed = value.trim()
  if (!trimmed) return false
  return !/^(n\/?a|unknown(\s+(artist|album|track))?|unsorted|singles|untitled|none|null|track|artist|album)$/i.test(trimmed)
}

// True when a string plausibly names an artist: word-like, short, not
// mostly digits (track numbers like "01" are not artist names).
function looksLikeName(value) {
  if (!isValidMetadataValue(value)) return false
  const trimmed = value.trim()
  if (trimmed.length < 2 || trimmed.length > 60) return false
  const digits = (trimmed.match(/\d/g) || []).length
  return digits * 2 < trimmed.length
}

// Cleanup title: trim, drop trailing separators and common promotional
// labels ("Official Music Video", "Official Audio", "Lyrics") when they
// are clearly just trailing suffixes — bare after a separator, or
// wrapped in brackets at the end. Never returns empty for non-empty
// input: if stripping leaves nothing, the original stays.
const PROMO_LABEL = /(official\s+(music\s+)?video|official\s+audio|lyrics?(\s+video)?)/i
function cleanTitle(title) {
  const trimmed = title.trim()
  const cleaned = trimmed
    .replace(new RegExp(`\\s*[-–|]\\s*${PROMO_LABEL.source}\\s*$`, 'i'), '')
    .replace(new RegExp(`\\s*[\\[(]${PROMO_LABEL.source}[\\])]\\s*$`, 'i'), '')
    .replace(/\s*[-–|]\s*$/, '')
    .trim()
  return cleaned || trimmed
}

// Splits "Artist - Title" or "Title - Artist" when the artist metadata is
// missing. Conservative: requires exactly one " - " separator, both parts
// plausible, and never overwrites a valid existing artist. The two
// formats are told apart with knownArtists (artist names already trusted
// in the library): a part matching one of them wins. Without a match,
// the first part is taken as the artist (the dominant convention).
// Uncertain matches keep the original (unsplit) title.
function splitTitle(fullTitle, currentArtist, knownArtists) {
  const title = cleanTitle(fullTitle)
  if (isValidMetadataValue(currentArtist)) return { title, artist: currentArtist.trim() }

  const parts = title.split(TITLE_SEPARATOR)
  if (parts.length !== 2) return { title, artist: 'Unsorted' }

  const p1 = parts[0].trim()
  const p2 = parts[1].trim()
  if (!looksLikeName(p1) || !looksLikeName(p2)) return { title, artist: 'Unsorted' }

  const known = knownArtists || new Set()
  if (known.has(p2.toLowerCase())) return { title: cleanTitle(p1), artist: p2 }
  return { title: cleanTitle(p2), artist: p1 }
}

// Reads song metadata from an audio File, with filename fallbacks
// when tags are missing or unreadable.
import { parseBlob } from 'music-metadata'

const SUPPORTED_EXTENSIONS = ['mp3', 'm4a', 'wav', 'flac', 'ogg']

export function isSupportedFile(file) {
  const extension = file.name.split('.').pop().toLowerCase()
  return SUPPORTED_EXTENSIONS.includes(extension)
}

// The audio element needs a real audio MIME type on the Blob to pick its
// decoder, but Android pickers often report m4a (and others) with an empty
// or generic type. The extension is reliable for our supported list, so
// resolve the type from it.
const AUDIO_MIME_BY_EXTENSION = {
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  wav: 'audio/wav',
  flac: 'audio/flac',
  ogg: 'audio/ogg',
}

// Best MIME type for a filename; returns fallback when unknown.
export function audioMimeForName(name, fallback = '') {
  const extension = name.split('.').pop().toLowerCase()
  return AUDIO_MIME_BY_EXTENSION[extension] || fallback
}

// Builds a track record from a picked File.
// Tags are the first choice; the filename is the fallback.
// A file with unusable tags is still imported, with "Artist - Title"
// style filenames split conservatively (see splitTitle).
export async function readTrackFromFile(file) {
  const filenameTitle = file.name.replace(/\.[^.]+$/, '')
  let title = filenameTitle
  let artist = 'Unsorted'
  let album = 'Singles'
  let duration = null
  let tagsRead = false

  try {
    const metadata = await parseBlob(file)
    const common = metadata.common
    if (isValidMetadataValue(common.title)) {
      title = common.title.trim()
      tagsRead = true
    }
    if (isValidMetadataValue(common.artist)) artist = common.artist.trim()
    if (isValidMetadataValue(common.album)) album = common.album.trim()
    if (metadata.format.duration) {
      duration = Math.round(metadata.format.duration)
    }
  } catch (e) {
    console.error('VYBE: parseBlob failed', e)
    // Unreadable tags: keep the filename-based values above.
  }

  // Embedded title first; when it is unusable, fall back to the filename
  // (extension stripped). The split only runs when no valid artist exists.
  const extracted = tagsRead
    ? splitTitle(title, artist)
    : splitTitle(filenameTitle, artist)

  const track = {
    id: crypto.randomUUID(),
    title: extracted.title,
    artist: extracted.artist,
    album,
    duration,
    mimeType: audioMimeForName(file.name, file.type),
    size: file.size,
    sourceName: file.name,
    sourceLastModified: file.lastModified,
    addedAt: new Date().toISOString(),
    blob: file,
  }
  return track
}

// Build a library track from a MediaStore item. No blob: audio streams
// from the content URI at play time (see PlayerContext). Titles follow
// the same extraction rules as picked files (splitTitle).
export function trackFromMediaStore(item) {
  const name = item.name || 'unknown'
  const filenameTitle = name.replace(/\.[^.]+$/, '')
  const embeddedTitle = isValidMetadataValue(item.title) ? item.title.trim() : filenameTitle
  const extracted = splitTitle(embeddedTitle, isValidMetadataValue(item.artist) ? item.artist.trim() : 'Unsorted')
  return {
    id: `mediastore-${item.id}`,
    title: extracted.title,
    artist: extracted.artist,
    album: isValidMetadataValue(item.album) ? item.album.trim() : 'Singles',
    duration: Math.round((item.duration || 0) / 1000),
    mimeType: AUDIO_MIME_BY_EXTENSION[name.split('.').pop()?.toLowerCase()] || 'audio/mpeg',
    size: item.size || 0,
    sourceName: name,
    sourceLastModified: (item.dateModified || 0) * 1000,
    sourceUri: item.uri,
    addedAt: Date.now(),
  }
}

// Metadata-only correction for existing track records. Preserves the
// id, blob, and every non-metadata field. Returns a NEW object per track;
// originals untouched. Fills invalid artist values from "Artist - Title"
// style titles, cleans promotional suffixes, and keeps valid artists.
// Also renames old "Unknown Artist/Album" fallbacks to "Unsorted"/"Singles".
// knownArtists (lowercase names already trusted in the library) lets
// "Title - Artist" files split correctly. Returns null when a track
// needs no fix.
export function correctTracks(tracks) {
  // Two passes: pass 1 fills missing artists, growing the set of trusted
  // names; pass 2 uses it to resolve "Title - Artist" files correctly.
  const knownArtists = new Set()
  for (const t of tracks) {
    if (isValidMetadataValue(t.artist)) knownArtists.add(t.artist.trim().toLowerCase())
  }

  // Pass 1: fill missing artists and grow knownArtists with discoveries.
  for (const t of tracks) {
    const fixed = correctTrack(t, knownArtists)
    if (fixed && isValidMetadataValue(fixed.artist)) knownArtists.add(fixed.artist.trim().toLowerCase())
  }

  // Pass 2 runs on ORIGINAL tracks with the expanded knownArtists set.
  return tracks.map((t) => correctTrack(t, knownArtists))

  function correctTrack(track, known) {
    if (!track || typeof track !== 'object') return null
    const before = JSON.stringify({ title: track.title, artist: track.artist, album: track.album })

    const extracted = splitTitle(
      isValidMetadataValue(track.title) ? track.title : (track.sourceName || '').replace(/\.[^.]+$/, ''),
      track.artist,
      known
    )
    const album = isValidMetadataValue(track.album) ? track.album.trim() : 'Singles'

    const corrected = {
      ...track,
      title: isValidMetadataValue(extracted.title) ? extracted.title : 'Unknown Track',
      artist: extracted.artist,
      album,
    }
    const after = JSON.stringify({ title: corrected.title, artist: corrected.artist, album: corrected.album })
    return after === before ? null : corrected
  }
}

// Reads the first bytes of a Blob and identifies the real container.
// Extensions and MIME types can lie (a WebM download saved as .mp3), so
// the bytes are the source of truth. Returns null MIME when unrecognized.
export async function sniffAudioFormat(blob) {
  const head = new Uint8Array(await blob.slice(0, 16).arrayBuffer())
  const text = (from, to) => String.fromCharCode(...head.slice(from, to))

  if (head[0] === 0x1a && head[1] === 0x45 && head[2] === 0xdf && head[3] === 0xa3) {
    return { mime: 'audio/webm', label: 'WebM/Matroska container' }
  }
  if (text(0, 3) === 'ID3') return { mime: 'audio/mpeg', label: 'MP3 with ID3 tag' }
  if (head[0] === 0xff && (head[1] & 0xe0) === 0xe0) return { mime: 'audio/mpeg', label: 'MP3 audio frame' }
  if (text(4, 8) === 'ftyp') return { mime: 'audio/mp4', label: `MP4/M4A container (brand: ${text(8, 12)})` }
  if (text(0, 4) === 'OggS') return { mime: 'audio/ogg', label: 'OGG container' }
  if (text(0, 4) === 'fLaC') return { mime: 'audio/flac', label: 'FLAC' }
  if (text(0, 4) === 'RIFF' && text(8, 12) === 'WAVE') return { mime: 'audio/wav', label: 'RIFF (WAV)' }

  return { mime: null, label: 'unrecognized' }
}

// Formats seconds as m:ss, or "—" when unknown.
export function formatDuration(seconds) {
  if (!seconds && seconds !== 0) return '—'
  const minutes = Math.floor(seconds / 60)
  const remaining = seconds % 60
  return `${minutes}:${String(remaining).padStart(2, '0')}`
}
