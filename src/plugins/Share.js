// Web-side wrapper for the native Share plugin
// On Android, uses the native share sheet with file sharing.
// On web, falls back to Web Share API or downloads the file.
import { Capacitor } from '@capacitor/core'

// Register the plugin with Capacitor
// Native: shares via Android's share sheet with file support
// Web: downloads the file
const SharePlugin = Capacitor.Plugins?.Share
  ? Capacitor.Plugins.Share
  : Capacitor.registerPlugin('Share', {
      web: () =>
        Promise.resolve({
          share: () => {},
          shareLibraryExport: () => {}
        })
    })

function getPlugin() {
  return SharePlugin
}

// Share a message via Android's native share sheet
export async function share(message, options = {}) {
  const plugin = getPlugin()
  if (!plugin) return

  const { title = 'Share library', ...shareOptions } = options

  try {
    await plugin.share({ title, message, ...shareOptions })
    return { success: true }
  } catch (e) {
    console.error('[VYBE] Share failed:', e)
    return { success: false, error: e.message }
  }
}

// Share library export as a JSON file via native share sheet
export async function shareLibraryExport(exportData) {
  const plugin = getPlugin()
  if (!plugin) return

  const jsonData = JSON.stringify(exportData, null, 2)
  const fileName = `vybe-library-export-${new Date().toISOString().split('T')[0]}.json`
  const message = `My VYBE music library exported on ${new Date().toLocaleString()}
Tracks: ${exportData.tracks?.length || 0}
Playlists: ${exportData.playlists?.length || 0}

Import this JSON file in another VYBE app to restore your library.`

  try {
    // On native, use the file-sharing method
    const isNative = window.Capacitor?.isNativePlatform?.() ?? false
    if (isNative) {
      await plugin.shareLibraryExport({
        title: 'VYBE Library Export',
        message,
        jsonData,
        fileName
      })
      return { success: true }
    }

    // Web fallback: trigger download
    const blob = new Blob([jsonData], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = fileName
    a.click()
    URL.revokeObjectURL(url)
    return { success: true }
  } catch (e) {
    console.error('[VYBE] Share library export failed:', e)
    return { success: false, error: e.message }
  }
}