// Web-side wrapper for the native MediaSession plugin, which drives the
// Android foreground service behind background playback. On web every call
// is a harmless no-op, so PlayerContext needs no platform checks.
import { Capacitor } from '@capacitor/core'

// Register the plugin with Capacitor so the native bridge is available.
// This matches the classpath in capacitor.config.json.
const MediaSessionPlugin = Capacitor.registerPlugin('MediaSession', {
  web: () => Promise.resolve({
    start: () => Promise.resolve(),
    stop: () => Promise.resolve(),
    updateState: () => Promise.resolve(),
    updatePlayerState: () => Promise.resolve(),
    addListener: () => Promise.resolve({ remove: () => {} })
  })
})

function getPlugin() {
  return MediaSessionPlugin
}

// Start the foreground service that keeps the process alive in the background.
export async function startMediaSession() {
  const plugin = getPlugin()
  if (plugin) await plugin.start()
}

// Remove the media notification and stop the background service.
export async function stopMediaSession() {
  const plugin = getPlugin()
  if (plugin) await plugin.stop()
}

// Push title/artist/playing/position/duration to the lock screen controls.
export async function updateMediaSessionState(state) {
  const plugin = getPlugin()
  if (plugin) await plugin.updateState(state)
}

// Update shuffle/repeat state on the native plugin.
export async function updatePlayerState(isShuffled, repeatMode) {
  const plugin = getPlugin()
  if (plugin) await plugin.updatePlayerState({ shuffled: isShuffled, repeat: repeatMode })
}

// Listen for native controls ("mediaControl", "mediaSeek"). Returns a
// promise for a handle with .remove(), like Capacitor plugins do.
export function addMediaSessionListener(eventName, callback) {
  const plugin = getPlugin()
  if (plugin) return plugin.addListener(eventName, callback)
  return Promise.resolve({ remove: () => {} })
}
