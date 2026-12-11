import { useEffect, useState } from 'react'
import Header from '../components/Header.jsx'
import { listTracks } from '../lib/db.js'
import { formatDuration, trackFromMediaStore } from '../lib/metadata.js'
import { usePlayer } from '../lib/PlayerContext.jsx'
import { discoverAudioFiles } from '../plugins/AudioPicker.js'
import { addTrack } from '../lib/db.js'

// Wait for Capacitor native bridge to be ready (needed for Live Reload mode)
// In Live Reload, window.Capacitor.androidBridge isn't set until native bridge initializes
function waitForNativePlatform(timeoutMs = 3000) {
  return new Promise((resolve) => {
    const start = Date.now()

    const check = () => {
      const winCapacitor = window.Capacitor

      // Check for androidBridge (Android Live Reload) or webkit.messageHandlers.bridge (iOS Live Reload)
      const isNativeBridge = winCapacitor?.androidBridge !== undefined ||
                             winCapacitor?.webkit?.messageHandlers?.bridge !== undefined

      if (isNativeBridge) {
        console.log('[VYBE] Native platform bridge detected')
        return resolve(true)
      }

      if (Date.now() - start >= timeoutMs) {
        console.log('[VYBE] Timeout waiting for native platform bridge')
        return resolve(false)
      }

      setTimeout(check, 50)
    }

    check()
  })
}

function LibraryPage() {
  const [tracks, setTracks] = useState([])
  const [loaded, setLoaded] = useState(false)
  const [storageError, setStorageError] = useState(false)
  const [status, setStatus] = useState('')
  const { playTracks, currentIndex, queue } = usePlayer()

  useEffect(() => {
    listTracks()
      .then(setTracks)
      .catch(() => setStorageError(true))
      .finally(() => setLoaded(true))
  }, [])

  // Android only: discover device music via MediaStore and store any tracks
  // we don't have yet. Uses Capacitor.isNativePlatform() for detection.
  useEffect(() => {
    let cancelled = false

    async function init() {
      // Wait for native bridge in Live Reload mode
      console.log('[VYBE] Checking platform...')
      const isNative = await waitForNativePlatform()

      if (cancelled) return

      if (!isNative) {
        console.log('[VYBE] Not on native platform, skipping device discovery')
        return
      }

      const winCap = window.Capacitor
      console.log('[VYBE] Library discover: platform=', winCap.getPlatform?.(), 'isNative=', winCap.isNativePlatform?.())
      console.log('[VYBE] Plugins:', winCap.Plugins ? Object.keys(winCap.Plugins) : [])

      try {
        const result = await discoverAudioFiles()

        if (!result.granted) {
          setStatus('Allow "Music and audio" permission to see your device songs.')
          return
        }

        const existing = await listTracks()
        const known = new Set(existing.map(t => `${t.sourceName}:${t.size}`))
        let added = 0
        console.log('[VYBE] Processing', result.files.length, 'files')
        for (const item of result.files) {
          const track = trackFromMediaStore(item)
          if (known.has(`${track.sourceName}:${track.size}`)) continue
          try {
            await addTrack(track)
            added++
          } catch (error) {
            console.error('VYBE: failed to store discovered track', track.sourceName, error)
          }
        }
        console.log('[VYBE] Added', added, 'tracks')
        if (added > 0) {
          setTracks(await listTracks())
        }
      } catch (error) {
        console.error('[VYBE] device music discovery failed', error)
      }
    }

    init()

    document.addEventListener('visibilitychange', init)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', init)
    }
  }, [])

  const hasTracks = tracks.length > 0

  return (
    <>
      <Header title="Library" subtitle="Everything on your device" />

      {storageError && (
        <p className="px-5 pb-4 text-sm text-mute">Storage not available on this device.</p>
      )}

      {loaded && !storageError && !hasTracks && (
        <div className="flex flex-col items-center gap-4 px-5 pt-16">
          <p className="text-lg font-semibold text-bright">No music yet</p>
          <p className="text-center text-sm text-mute">
            Your library will show here once music is discovered on your device.
          </p>
        </div>
      )}

      {hasTracks && (
        <div className="px-5">
          {status && <p className="mb-4 text-sm text-mute">{status}</p>}

          <ul className="space-y-3">
            {tracks.map((track, index) => {
              // Highlight the row that is playing right now. The queue is the
              // list the user started from, matched by track id.
              const playingThis = queue[currentIndex]?.id === track.id
              return (
                <li key={track.id}>
                  <button
                    type="button"
                    onClick={() => playTracks(tracks, index)}
                    className="flex w-full items-center gap-3 text-left"
                  >
                    <div className="h-12 w-12 shrink-0 rounded-lg bg-gradient-to-br from-panel2 to-edge" />
                    <div className="min-w-0 flex-1">
                      <p className={`truncate text-sm font-semibold ${playingThis ? 'text-glow' : 'text-bright'}`}>
                        {track.title}
                      </p>
                      <p className="truncate text-xs text-mute">
                        {track.artist} · {track.album}
                      </p>
                    </div>
                    <span className="text-xs text-mute">{formatDuration(track.duration)}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </>
  )
}

export default LibraryPage