// Player state for the whole app: one <audio> element, one Blob URL at a time.
// The provider lives above the tab switch in App.jsx, so playback keeps
// running while the user navigates between pages.
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { readAudioUri } from '../plugins/AudioPicker.js'
import { sniffAudioFormat } from './metadata.js'
import { openDb, updateTracks, addTrackToHistory } from './db.js'

const PlayerContext = createContext(null)

// Reads player state and controls from any component below PlayerProvider.
// eslint-disable-next-line react-refresh/only-export-components
export function usePlayer() {
  return useContext(PlayerContext)
}

export function PlayerProvider({ children }) {
  const audioRef = useRef(null)
  const urlRef = useRef(null)
  // Event listeners are attached once (below), so they read the latest
  // queue and index through this ref instead of a stale closure.
  const positionRef = useRef({ queue: [], currentIndex: -1 })
  const loadAndPlayRef = useRef(null)

  const [queue, setQueue] = useState([])
  const [currentIndex, setCurrentIndex] = useState(-1)
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(null)
  const [playError, setPlayError] = useState(false)

  // Event listeners are attached once (below), so they read the latest
  // queue and index through this ref instead of a stale closure.
  // Updated in an effect when state changes.
  useEffect(() => {
    positionRef.current = { queue, currentIndex }
  }, [queue, currentIndex])

  async function loadAndPlay(track) {
    setPlayError(false)
    setCurrentTime(0)
    setDuration(track?.duration ?? null)

    // Diagnostic: track has Blob?
    console.log('VYBE loadAndPlay: track has blob:', !!track?.blob, 'sourceUri:', !!track?.sourceUri)

    if (!track?.blob) {
      if (track?.sourceUri) {
        console.log('VYBE loadAndPlay: attempting readAudioUri for:', track.sourceUri)
        try {
          const blob = await readAudioUri(track.sourceUri)
          console.log('VYBE loadAndPlay: readAudioUri succeeded, blob size:', blob.size, 'type:', blob.type)
          await playBlob(blob)
        } catch (error) {
          console.error('VYBE play: failed to read MediaStore URI', track.sourceUri, error)
          setPlayError(true)
        }
        return
      }
      console.warn('VYBE play: track has no Blob', track)
      setPlayError(true)
      return
    }

    await playBlob(track.blob)
  }

  // Sync loadAndPlay ref so callbacks can call it without it in deps
  // eslint-disable-next-line react-hooks/refs
  loadAndPlayRef.current = loadAndPlay

  // Shared playback tail for both track kinds: sniffs the real container,
  // builds one Blob URL, hands it to the audio element.
  async function playBlob(rawBlob) {
    const sniffed = await sniffAudioFormat(rawBlob)
    const storedType = rawBlob.type || ''
    const needsMp4Relabel = sniffed.mime === 'audio/mp4' && storedType !== 'audio/mp4'

    // Chrome and Android: audio element doesn't reliably play 'audio/webm' MIME type.
    // Always convert to 'video/webm' for WebM containers - both platforms' audio element can play it.
    if (needsMp4Relabel) {
      rawBlob = new Blob([rawBlob], { type: 'audio/mp4' })
    } else if (sniffed.mime === 'audio/webm') {
      rawBlob = new Blob([rawBlob], { type: 'video/webm' })
    }

    // Free the previous Blob URL before creating a new one.
    if (urlRef.current) URL.revokeObjectURL(urlRef.current)
    const url = URL.createObjectURL(rawBlob)
    urlRef.current = url

    const audio = audioRef.current
    console.log('VYBE playBlob: assigning audio.src')
    audio.src = url
    console.log('VYBE playBlob: src assigned, calling audio.play()')
    audio.play().then(() => {
      console.log('VYBE playBlob: audio.play() resolved successfully')
    }).catch((error) => {
      console.error('VYBE playBlob: audio.play() rejected:', error.name, error.message)
      if (error?.name !== 'AbortError') {
        setIsPlaying(false)
        setPlayError(true)
      }
    })
  }

  // Starts playback of the list Library shows, at the tapped row.
  function playTracks(tracks, startIndex) {
    setQueue(tracks)
    setCurrentIndex(startIndex)
    loadAndPlay(tracks[startIndex])
  }

  function togglePlay() {
    const audio = audioRef.current
    if (!audio || !audio.src) return
    if (audio.paused) {
      audio.play().catch((error) => {
        console.error('VYBE togglePlay() failed:', error.name, error.message)
        setPlayError(true)
      })
    } else {
      audio.pause()
    }
  }

  const next = useCallback(() => {
    const { queue, currentIndex } = positionRef.current
    if (queue.length === 0) return
    const nextIndex = (currentIndex + 1) % queue.length
    setCurrentIndex(nextIndex)
    loadAndPlayRef.current?.(queue[nextIndex])
  }, [setCurrentIndex])

  const previous = useCallback(() => {
    const { queue, currentIndex } = positionRef.current
    if (queue.length === 0) return
    // Standard player behavior: restart the song first, then step back.
    if (audioRef.current && audioRef.current.currentTime > 3) {
      audioRef.current.currentTime = 0
      setCurrentTime(0)
      return
    }
    const prevIndex = (currentIndex - 1 + queue.length) % queue.length
    setCurrentIndex(prevIndex)
    loadAndPlayRef.current?.(queue[prevIndex])
  }, [setCurrentIndex, setCurrentTime])

  const seek = useCallback((seconds) => {
    const audio = audioRef.current
    if (!audio || !Number.isFinite(audio.duration)) return
    audio.currentTime = seconds
    setCurrentTime(seconds)
  }, [setCurrentTime])

  // Counter for throttling onTimeUpdate calls
  const timeUpdateCountRef = useRef(0)

  // Reset position counter when track changes (via currentIndex)
  useEffect(() => {
    timeUpdateCountRef.current = 0
  }, [currentIndex])

  // Track last-played timestamp for each track in IndexedDB
  useEffect(() => {
    if (currentIndex >= 0 && queue[currentIndex]) {
      const track = queue[currentIndex]
      const trackId = track.id || `${track.title}-${track.artist}`
      addTrackToHistory(trackId, track.title, track.artist, Date.now())
        .catch((err) => console.error('VYBE: failed to track history', err))
    }
  }, [currentIndex, queue])

  useEffect(() => {
    const audio = new Audio()
    audioRef.current = audio

    const onPlay = () => {
      setIsPlaying(true)
    }
    const onPause = () => {
      setIsPlaying(false)
    }
    const onTimeUpdate = () => {
      setCurrentTime(audio.currentTime)
    }
    const onLoadedMetadata = () => {
      if (Number.isFinite(audio.duration)) setDuration(audio.duration)
    }
    const onEnded = () => {
      next()
    }
    const onError = () => {
      const mediaError = audio.error
      console.error('VYBE audio error: code', mediaError?.code, 'message', mediaError?.message, 'src:', audio.src.slice(0, 60))
      setIsPlaying(false)
      setPlayError(true)
    }

    audio.addEventListener('play', onPlay)
    audio.addEventListener('pause', onPause)
    audio.addEventListener('timeupdate', onTimeUpdate)
    audio.addEventListener('loadedmetadata', onLoadedMetadata)
    audio.addEventListener('ended', onEnded)
    audio.addEventListener('error', onError)

    return () => {
      audio.removeEventListener('play', onPlay)
      audio.removeEventListener('pause', onPause)
      audio.removeEventListener('timeupdate', onTimeUpdate)
      audio.removeEventListener('loadedmetadata', onLoadedMetadata)
      audio.removeEventListener('ended', onEnded)
      audio.removeEventListener('error', onError)
      audio.pause()
      if (urlRef.current) URL.revokeObjectURL(urlRef.current)
    }
  }, [next])

  return (
    <PlayerContext.Provider
      value={{ queue, currentIndex, isPlaying, currentTime, duration, playError, playTracks, togglePlay, next, previous, seek }}
    >
      {children}
    </PlayerContext.Provider>
  )
}

export default PlayerProvider;