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
// A file with unreadable tags is still imported.
export async function readTrackFromFile(file) {
  let title = file.name.replace(/\.[^.]+$/, '')
  let artist = 'Unknown Artist'
  let album = 'Unknown Album'
  let duration = null

  try {
    const metadata = await parseBlob(file)
    const common = metadata.common
    if (common.title) title = common.title
    if (common.artist) artist = common.artist
    if (common.album) album = common.album
    if (metadata.format.duration) {
      duration = Math.round(metadata.format.duration)
    }
  } catch (e) {
    console.error('VYBE: parseBlob failed', e)
    // Unreadable tags: keep the filename-based values above.
  }

  const track = {
    id: crypto.randomUUID(),
    title,
    artist,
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
// from the content URI at play time (see PlayerContext).
export function trackFromMediaStore(item) {
  const name = item.name || 'unknown'
  const title = item.title || name.replace(/\.[^.]+$/, '')
  return {
    id: `mediastore-${item.id}`,
    title,
    artist: item.artist || 'Unknown Artist',
    album: item.album || 'Unknown Album',
    duration: Math.round((item.duration || 0) / 1000),
    mimeType: AUDIO_MIME_BY_EXTENSION[name.split('.').pop()?.toLowerCase()] || 'audio/mpeg',
    size: item.size || 0,
    sourceName: name,
    sourceLastModified: (item.dateModified || 0) * 1000,
    sourceUri: item.uri,
    addedAt: Date.now(),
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
