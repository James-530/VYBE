// Player state for the whole app: one <audio> element, one Blob URL at a time.
// The provider lives above the tab switch in App.jsx, so playback keeps
// running while the user navigates between pages.
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { readAudioUri } from '../plugins/AudioPicker.js'
import { sniffAudioFormat } from './metadata.js'
import { addTrackToHistory, incrementPlayCount } from './db.js'
import { startMediaSession, stopMediaSession, updateMediaSessionState, updatePlayerState, addMediaSessionListener } from '../plugins/MediaSession.js'
import { Capacitor } from '@capacitor/core'

const PlayerContext = createContext(null)

// Reads player state and controls from any component below PlayerProvider.
// eslint-disable-next-line react-refresh/only-export-components
export function usePlayer() {
  return useContext(PlayerContext)
}

export function PlayerProvider({ children }) {
  const audioRef = useRef(null)
  const urlRef = useRef(null)
  const positionRef = useRef({ queue: [], currentIndex: -1 })
  const loadAndPlayRef = useRef(null)
  const isShuffledRef = useRef(false)
  const repeatModeRef = useRef('off')

  const [queue, setQueue] = useState([])
  const [currentIndex, setCurrentIndex] = useState(-1)
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(null)
  const [playError, setPlayError] = useState(false)
  const [isShuffled, setIsShuffled] = useState(() => {
    const saved = localStorage.getItem('vybe-shuffleDefault')
    return saved === 'true'
  })
  const [repeatMode, setRepeatMode] = useState(() => {
    const saved = localStorage.getItem('vybe-repeatMode')
    return saved || 'off'
  })

  // MiniPlayer visibility: track is loaded (not null)
  const track = queue[currentIndex] || null
  const isMiniPlayerVisible = track !== null

  // Event listeners are attached once (below), so they read the latest
  // queue and index through this ref instead of a stale closure.
  // Updated in an effect when state changes.
  useEffect(() => {
    positionRef.current = { queue, currentIndex }
    isShuffledRef.current = isShuffled
    repeatModeRef.current = repeatMode
  }, [queue, currentIndex, isShuffled, repeatMode])

  // Listen for localStorage changes from other tabs/components
  useEffect(() => {
    const handleStorageChange = (e) => {
      if (e.key === 'vybe-shuffleDefault') {
        setIsShuffled(e.newValue === 'true')
      } else if (e.key === 'vybe-repeatMode') {
        setRepeatMode(e.newValue || 'off')
      }
    }

    window.addEventListener('storage', handleStorageChange)
    return () => window.removeEventListener('storage', handleStorageChange)
  }, [])

  // Track when we're intentionally transitioning tracks - used to delay
  // pause event handling during src changes
  const pendingPlayRef = useRef(false)
  // Guard to prevent overlapping track transitions from notification Next taps
  const isTransitioningRef = useRef(false)

  // Refs for callback functions to avoid re-registering effect on dependency changes
  const nextRef = useRef(null)
  const previousRef = useRef(null)
  const seekRef = useRef(null)

  async function loadAndPlay(track) {
    setPlayError(false)
    setCurrentTime(0)

    // Validate track object has required properties
    if (!track || typeof track !== 'object') {
      console.warn('VYBE loadAndPlay: invalid track object', track)
      setPlayError(true)
      return
    }

    // Validate track has at least some identifying info
    if (!track.id && !track.sourceUri && !track.uri && !track.blob) {
      console.warn('VYBE loadAndPlay: track missing all playback identifiers', {
        id: track.id,
        title: track.title,
        artist: track.artist,
        album: track.album,
        uri: track.uri,
        sourceUri: track.sourceUri,
        hasBlob: !!track.blob,
        allKeys: Object.keys(track).join(', ')
      })
      setPlayError(true)
      return
    }

    setDuration(track?.duration ?? null)

    if (!track?.blob) {
      // Try sourceUri first, then fall back to uri property (for MediaStore tracks)
      const playbackUri = track?.sourceUri || track?.uri
      if (playbackUri) {
        try {
          const blob = await readAudioUri(playbackUri)
          await playBlob(blob)
        } catch (error) {
          console.error('VYBE play: failed to read MediaStore URI', playbackUri, error)
          setPlayError(true)
        }
        return
      }
      // Log all track properties for debugging when missing blob and URI
      console.warn('VYBE play: track missing both blob and URI', {
        id: track?.id,
        title: track?.title,
        artist: track?.artist,
        album: track?.album,
        uri: track?.uri,
        sourceUri: track?.sourceUri,
        hasBlob: !!track?.blob,
        hasSourceUri: !!track?.sourceUri,
        allKeys: track ? Object.keys(track).join(', ') : 'no track'
      })
      setPlayError(true)
      return
    }

    try {
      await playBlob(track.blob)
    } catch (error) {
      console.error('VYBE loadAndPlay: playBlob failed', error)
      setPlayError(true)
    }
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

    // Pause current playback before changing src to avoid AbortError
    const wasPlaying = !audio.paused
    if (wasPlaying) {
      // Signal intent BEFORE pause so onPause handler knows we're transitioning
      pendingPlayRef.current = true
      audio.pause()
    }

    audio.src = url

    // Wait for loading to complete before playing to avoid race conditions
    await new Promise((resolve, reject) => {
      const onError = () => {
        audio.removeEventListener('error', onError)
        reject(new Error('Load error'))
      }
      const onLoad = () => {
        audio.removeEventListener('loadeddata', onLoad)
        resolve()
      }
      audio.addEventListener('loadeddata', onLoad)
      audio.addEventListener('error', onError)
      // Timeout fallback
      setTimeout(() => {
        audio.removeEventListener('loadeddata', onLoad)
        audio.removeEventListener('error', onError)
        resolve()
      }, 5000)
    })

    try {
      await audio.play()
      pendingPlayRef.current = false
      setIsPlaying(true)
    } catch (error) {
      console.error('VYBE playBlob: audio.play() rejected:', error.name, error.message)
      // AbortError occurs when src changes during play - expected for track switching, ignore
      if (error?.name !== 'AbortError') {
        pendingPlayRef.current = false
        setIsPlaying(false)
        setPlayError(true)
      }
    }
  }

  // Starts playback of the list Library shows, at the tapped row.
  function playTracks(tracks, startIndex) {
    if (!tracks || !Array.isArray(tracks) || startIndex < 0 || startIndex >= tracks.length) {
      console.warn('VYBE playTracks: invalid tracks or index', { tracks, startIndex })
      return
    }
    const track = tracks[startIndex]
    // Validate track has required playback data
    if (!track || !track.id) {
      console.warn('VYBE playTracks: track missing required id', { track })
      return
    }
    setQueue(tracks)
    setCurrentIndex(startIndex)
    loadAndPlay(track)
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

  function getNextTrackIndex() {
    const { queue, currentIndex } = positionRef.current
    if (queue.length === 0) return -1
    const mode = repeatModeRef.current
    const shuffled = isShuffledRef.current

    if (mode === 'one') {
      // Repeat one: stay on current track, replay
      return currentIndex
    }

    if (shuffled) {
      // In shuffle mode, pick a random different track
      const remainingIndices = queue.map((_, i) => i).filter(i => i !== currentIndex)
      if (remainingIndices.length === 0) return currentIndex
      return remainingIndices[Math.floor(Math.random() * remainingIndices.length)]
    }

    // Non-shuffle: advance sequentially
    let nextIndex = currentIndex + 1
    if (mode === 'all') {
      // Repeat all: loop back to start
      return nextIndex % queue.length
    }
    // Repeat off: stop at end
    if (nextIndex >= queue.length) return -1
    return nextIndex
  }

  const next = useCallback(() => {
    const nextIndex = getNextTrackIndex()
    if (nextIndex === -1) return Promise.resolve()
    const nextTrack = positionRef.current.queue[nextIndex]
    if (!nextTrack || !nextTrack.id) {
      console.warn('VYBE next: invalid track at index', nextIndex, { nextTrack, queueLength: positionRef.current.queue.length })
      return Promise.resolve()
    }
    setCurrentIndex(nextIndex)
    const promise = loadAndPlayRef.current?.(nextTrack)
    if (!promise || typeof promise.then !== 'function') {
      return Promise.resolve()
    }
    return promise.catch(() => {})
  }, [setCurrentIndex])

  // Store in ref for use in effect dependencies (avoids re-registering listeners)
  // eslint-disable-next-line react-hooks/refs
  nextRef.current = next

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
    const prevTrack = queue[prevIndex]
    if (!prevTrack || !prevTrack.id) {
      console.warn('VYBE previous: invalid track at index', prevIndex, { prevTrack, queueLength: queue.length })
      return
    }
    setCurrentIndex(prevIndex)
    loadAndPlayRef.current?.(prevTrack)
  }, [setCurrentIndex, setCurrentTime])

  // Store in ref for use in effect dependencies (avoids re-registering listeners)
  // eslint-disable-next-line react-hooks/refs
  previousRef.current = previous

  const seek = useCallback((seconds) => {
    const audio = audioRef.current
    if (!audio || !Number.isFinite(audio.duration)) return
    audio.currentTime = seconds
    setCurrentTime(seconds)
  }, [setCurrentTime])

  // Store in ref for use in effect dependencies (avoids re-registering listeners)
  // eslint-disable-next-line react-hooks/refs
  seekRef.current = seek

  const toggleShuffle = useCallback(() => setIsShuffled((s) => !s), [setIsShuffled])

  const toggleRepeat = useCallback(() => setRepeatMode((m) => (m === 'off' ? 'all' : m === 'all' ? 'one' : 'off')), [setRepeatMode])

  const setRepeatModeCallback = useCallback((value) => setRepeatMode(value), [setRepeatMode])

  // Counter for throttling onTimeUpdate calls
  const timeUpdateCountRef = useRef(0)

  // Guard to prevent duplicate play count increments per session
  const playCountIncrementedRef = useRef(false)

  // Reset position counter when track changes (via currentIndex)
  useEffect(() => {
    timeUpdateCountRef.current = 0
    playCountIncrementedRef.current = false
  }, [currentIndex])

  // Track last-played timestamp for each track in IndexedDB
  useEffect(() => {
    if (currentIndex >= 0 && queue[currentIndex]) {
      const track = queue[currentIndex]
      addTrackToHistory(track)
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
      // Don't update state if we're about to resume playback (track transition)
      if (!pendingPlayRef.current) {
        setIsPlaying(false)
      }
    }
    const onTimeUpdate = async () => {
      const { queue, currentIndex } = positionRef.current
      setCurrentTime(audio.currentTime)

      // Check if we should increment play count for top tracks
      if (playCountIncrementedRef.current) return

      const currentTrack = queue[currentIndex]
      if (!currentTrack || !currentTrack.id) return

      // Threshold: 30 seconds or 90% of track duration (whichever is less)
      const threshold = Math.min(30000, (audio.duration || 0) * 0.9)
      if (audio.currentTime >= threshold) {
        playCountIncrementedRef.current = true
        incrementPlayCount(currentTrack.id, currentTrack)
          .catch((err) => console.error('VYBE: failed to increment play count', err))
      }
    }
    const onLoadedMetadata = () => {
      if (Number.isFinite(audio.duration)) setDuration(audio.duration)
    }
    const onEnded = () => {
      const { queue, currentIndex } = positionRef.current

      // Increment play count when track finishes naturally
      // (Android WebView may throttle timeupdate events, missing threshold check)
      if (!playCountIncrementedRef.current && currentIndex >= 0 && queue[currentIndex]?.id) {
        playCountIncrementedRef.current = true
        incrementPlayCount(queue[currentIndex].id, queue[currentIndex])
          .catch((err) => console.error('VYBE: failed to increment play count', err))
      }

      // Don't auto-next if we're in the middle of a manual track transition
      if (!pendingPlayRef.current) {
        next()
      }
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
  }, [])

  // Media session integration: sync with Android notification and lock screen.
  // Listens for native media control events and updates the notification display.
  const currentTrack = queue[currentIndex] || null
  const isNativePlatform = typeof Capacitor !== 'undefined' && Capacitor.getPlatform && Capacitor.getPlatform() === 'android'

  // Handle play/pause state changes for notification
  useEffect(() => {
    if (!isNativePlatform) return

    if (isPlaying && currentTrack) {
      startMediaSession().catch(err => console.warn('VYBE MediaSession start failed:', err))
    } else if (!isPlaying && !currentTrack) {
      // Stop service when playback fully stops (not just paused)
      stopMediaSession().catch(err => console.warn('VYBE MediaSession stop failed:', err))
    }
  }, [isPlaying, currentTrack, isNativePlatform])

  // Update media session notification when track changes (immediate metadata update)
  useEffect(() => {
    if (!isNativePlatform || !currentTrack) return

    updateMediaSessionState({
      title: currentTrack.title || '',
      artist: currentTrack.artist || '',
      albumArt: currentTrack.albumArt || null,
      playing: isPlaying,
      position: currentTime,
      duration: duration || 0,
      shuffled: isShuffled,
      repeat: repeatMode
    }).catch(err => console.warn('VYBE MediaSession updateState failed:', err))
  }, [currentTrack?.id, isNativePlatform, isPlaying, isShuffled, repeatMode, currentTime, duration])

  // Update position every 500ms for smooth notification progress
  useEffect(() => {
    if (!isNativePlatform || !currentTrack || !isPlaying) return

    const interval = setInterval(() => {
      updateMediaSessionState({
        title: currentTrack.title || '',
        artist: currentTrack.artist || '',
        albumArt: currentTrack.albumArt || null,
        playing: isPlaying,
        position: currentTime,
        duration: duration || 0,
        shuffled: isShuffled,
        repeat: repeatMode
      }).catch(() => {})
    }, 500)
    return () => clearInterval(interval)
  }, [currentTime, isNativePlatform, currentTrack?.id])

  // Set up native media control listeners once
  // Using refs for callbacks to avoid re-registering when stable functions change
  useEffect(() => {
    if (!isNativePlatform) return

    const mediaControlHandler = addMediaSessionListener('mediaControl', (event) => {
      const action = event.action
      if (action === 'play') {
        if (audioRef.current?.paused) {
          audioRef.current.play().catch((error) => {
            console.error('VYBE mediaControl play failed:', error.name, error.message)
            setPlayError(true)
          })
        }
      } else if (action === 'pause') {
        if (audioRef.current && !audioRef.current.paused) {
          audioRef.current.pause()
        }
      } else if (action === 'next') {
        // Prevent overlapping transitions from notification taps
        if (isTransitioningRef.current) return
        isTransitioningRef.current = true
        nextRef.current?.()
          .catch((error) => {
            console.error('VYBE notification Next failed:', error)
          })
          .finally(() => {
            isTransitioningRef.current = false
          })
      } else if (action === 'previous') previousRef.current?.()
      else if (action === 'shuffle') toggleShuffle()
      else if (action === 'repeat') toggleRepeat()
      // Notification updates handled by dedicated effects above
    }).catch(err => console.warn('VYBE mediaControl listener failed:', err))

    const mediaSeekHandler = addMediaSessionListener('mediaSeek', (event) => {
      seekRef.current?.(event.position)
    }).catch(err => console.warn('VYBE mediaSeek listener failed:', err))

    return () => {
      mediaControlHandler.remove?.()
      mediaSeekHandler.remove?.()
    }
  }, [isNativePlatform, toggleShuffle, toggleRepeat])

  // Sync shuffle/repeat state changes to native notification
  useEffect(() => {
    if (!isNativePlatform) return

    updatePlayerState(isShuffled, repeatMode).catch(err => console.warn('VYBE updatePlayerState failed:', err))
  }, [isNativePlatform, isShuffled, repeatMode])

  return (
    <PlayerContext.Provider
      value={{ queue, currentIndex, isPlaying, currentTime, duration, playError, playTracks, togglePlay, next, previous, seek, isShuffled, toggleShuffle, repeatMode, setRepeatMode: setRepeatModeCallback, toggleRepeat, getNextTrackIndex, isMiniPlayerVisible }}
    >
      {children}
    </PlayerContext.Provider>
  )
}

export default PlayerProvider