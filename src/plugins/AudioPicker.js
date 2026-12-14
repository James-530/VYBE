// Web-side wrapper for the native AudioPicker plugin
import { Capacitor } from '@capacitor/core'

// Prevent duplicate plugin registration during Vite HMR
// Check if already registered before defining
const AudioPickerPlugin = Capacitor.Plugins?.AudioPicker
  ? Capacitor.Plugins.AudioPicker
  : Capacitor.registerPlugin('AudioPicker', {
  web: () => Promise.resolve({
    pickAudioFiles: () => Promise.resolve({ files: [] }),
    discoverAudioFiles: () => Promise.resolve({ granted: false, files: [] }),
    readAudioUri: ({ uri }) => {
      console.log('[VYBE] readAudioUri: web fallback for', uri)
      return fetch(uri)
        .then(r => r.blob())
        .then(blob => {
          const reader = new FileReader()
          return new Promise((resolve, reject) => {
            reader.onload = () => {
              const base64 = reader.result.split(',')[1]
              const mimeType = blob.type || 'audio/mpeg'
              resolve({ data: base64, mimeType })
            }
            reader.onerror = () => reject(reader.error)
            reader.readAsDataURL(blob)
          })
        })
    }
  })
})

// Check if the native AudioPicker plugin is available.
// On Android APK, the plugin is registered via registerPlugin().
// On web or Live Reload, we have the web implementation.
async function hasNativePlugin() {
  // Check if the native plugin exists directly (works on Android APK)
  // Use Capacitor.Plugins.AudioPicker instead of isNativePlatform()
  // because isNativePlatform() can incorrectly return false on Android
  return !!window.Capacitor?.Plugins?.AudioPicker
}

export async function pickAudioFiles() {
  if (await hasNativePlugin()) {
    console.log('[VYBE] pickAudioFiles: using native plugin')
    return AudioPickerPlugin.pickAudioFiles()
  }

  // Fallback for web/desktop - use HTML file input
  return pickAudioFilesWeb()
}

// Android-only: discover device music via MediaStore. Web returns nothing.
export async function discoverAudioFiles() {
  if (await hasNativePlugin()) {
    console.log('[VYBE] Calling native discoverAudioFiles')
    try {
      const result = await AudioPickerPlugin.discoverAudioFiles()
      console.log('[VYBE] Native result:', result)
      return result
    } catch (e) {
      console.error('[VYBE] Native call failed:', e)
      throw e
    }
  }

  console.log('[VYBE] Not on native platform, returning empty')
  return { granted: false, files: [] }
}

// Open app settings page so user can enable "Music and audio" permission
// Returns true if successful, false if not available (web fallback)
export async function openAppSettings() {
  // Check if we're on a native platform that actually implements this method
  // hasNativePlugin() returns true for web fallback too, so we explicitly check platform
  const isNative = await hasNativePlugin() && window.Capacitor?.isNativePlatform()
  if (isNative) {
    console.log('[VYBE] Opening app settings')
    try {
      return await AudioPickerPlugin.openAppSettings()
    } catch (e) {
      console.error('[VYBE] openAppSettings failed:', e)
      return false
    }
  }
  console.log('[VYBE] openAppSettings: not on native platform or method unavailable')
  // On web or non-native platforms, show a user-friendly message
  if (typeof window !== 'undefined' && window.alert) {
    window.alert('To enable "Music and audio" permission:\n\nSettings → Apps → VYBE → Permissions → Music and audio')
  }
  return false
}

// Read a MediaStore content:// URI through the native bridge.
// WebView fetch() cannot access MediaStore URIs directly.
export async function readAudioUri(uri) {
  if (await hasNativePlugin()) {
    console.log('[VYBE] readAudioUri: using native plugin')
    try {
      const result = await AudioPickerPlugin.readAudioUri({ uri })
      console.log('[VYBE] readAudioUri: native result, data length:', result.data?.length ?? 'none', 'mimeType:', result.mimeType)
      return base64ToBlob(result.data, result.mimeType)
    } catch (error) {
      console.error('[VYBE] readAudioUri: native plugin failed', error)
      // Fall through to web fallback
    }
  }

  console.log('[VYBE] readAudioUri: using web fetch fallback')
  const response = await fetch(uri)
  const blob = await response.blob()
  console.log('[VYBE] readAudioUri: web blob result, size:', blob.size, 'type:', blob.type)
  return blob
}

function base64ToBlob(base64, mimeType) {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return new Blob([bytes], { type: mimeType })
}

async function pickAudioFilesWeb() {
  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = 'audio/*'
    input.multiple = true
    input.style.display = 'none'

    input.onchange = (event) => {
      const target = event.target
      const files = Array.from(target.files || []).map(file => ({
        name: file.name,
        type: file.type,
        size: file.size,
        uri: URL.createObjectURL(file)
      }))
      resolve({ files })
      document.body.removeChild(input)
    }

    input.oncancel = () => {
      resolve({ files: [] })
      document.body.removeChild(input)
    }

    document.body.appendChild(input)
    input.click()
  })
}

// Convert native URI to a File-like object for existing metadata extraction
export async function uriToFile(uri) {
  // Web: fetch from blob URL
  const response = await fetch(uri)
  const blob = await response.blob()
  const urlParts = uri.split('/')
  const name = urlParts[urlParts.length - 1] || 'audio'
  return new File([blob], name, { type: blob.type })
}