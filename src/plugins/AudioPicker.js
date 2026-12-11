// Web-side wrapper for the native AudioPicker plugin
// Uses window.Capacitor for Live Reload compatibility (native bridge injected directly)
const getWindowCapacitor = () => window.Capacitor

function getPlugins() {
  const winCap = getWindowCapacitor()
  return winCap?.Plugins ?? {}
}

// Check if the native AudioPicker plugin is available.
// On Android APK, the plugin is registered in Capacitor.Plugins immediately.
// On Live Reload, the plugin may appear later, so we also check the bridge.
async function hasNativePlugin() {
  const plugins = getPlugins()
  // Check if plugin is already registered (Android APK case)
  if (plugins?.AudioPicker) return true
  // Check for Live Reload bridge (plugin not yet registered but bridge is ready)
  const winCap = getWindowCapacitor()
  const hasBridge = !!(winCap?.androidBridge ?? winCap?.webkit?.messageHandlers?.bridge)
  return hasBridge
}

// Use the native plugin if available; otherwise fall back to web file picker.
// Does NOT wait for platform detection — uses plugin existence as the gate.
export async function pickAudioFiles() {
  if (await hasNativePlugin()) {
    const plugin = getPlugins().AudioPicker
    if (plugin) {
      return plugin.pickAudioFiles()
    }
  }

  // Fallback for web/desktop - use HTML file input
  return pickAudioFilesWeb()
}

// Android-only: discover device music via MediaStore. Web returns nothing.
export async function discoverAudioFiles() {
  // Check if native plugin is available immediately (Android APK case)
  const winCap = getWindowCapacitor()
  const plugins = winCap?.Plugins ?? {}
  if (plugins?.AudioPicker) {
    console.log('[VYBE] Calling native discoverAudioFiles (plugin available)')
    try {
      const result = await plugins.AudioPicker.discoverAudioFiles()
      console.log('[VYBE] Native result:', result)
      return result
    } catch (e) {
      console.error('[VYBE] Native call failed:', e)
      throw e
    }
  }

  // For Live Reload or desktop: wait for plugin or return empty
  const plugin = await getAudioPickerPlugin()
  if (plugin) {
    console.log('[VYBE] Calling native discoverAudioFiles (plugin loaded)')
    try {
      const result = await plugin.discoverAudioFiles()
      console.log('[VYBE] Native result:', result)
      return result
    } catch (e) {
      console.error('[VYBE] Native call failed:', e)
      throw e
    }
  }

  console.log('[VYBE] Not on native platform or plugin unavailable, returning empty')
  return { granted: false, files: [] }
}

// Wait for plugin to be available in Live Reload mode
async function getAudioPickerPlugin(maxWaitMs = 3000) {
  const start = Date.now()

  // First, check if we already have a native bridge (works even in Live Reload)
  if (await hasNativePlugin()) {
    return getPlugins().AudioPicker
  }

  // Poll for plugin availability in Live Reload mode
  while (Date.now() - start < maxWaitMs) {
    const plugin = getPlugins().AudioPicker
    if (plugin) {
      console.log('[VYBE] AudioPicker plugin available after', Date.now() - start, 'ms')
      return plugin
    }
    await new Promise(resolve => setTimeout(resolve, 50))
  }

  console.log('[VYBE] AudioPicker plugin not available after', maxWaitMs, 'ms')
  return null
}

// Read a MediaStore content:// URI through the native bridge.
// WebView fetch() cannot access MediaStore URIs directly.
export async function readAudioUri(uri) {
  // Use native plugin if available immediately (Android APK case)
  const winCap = getWindowCapacitor()
  const plugins = winCap?.Plugins ?? {}
  if (plugins?.AudioPicker) {
    console.log('[VYBE] readAudioUri: using native plugin (APK)')
    try {
      const result = await plugins.AudioPicker.readAudioUri({ uri })
      console.log('[VYBE] readAudioUri: native result, data length:', result.data?.length ?? 'none', 'mimeType:', result.mimeType)
      return base64ToBlob(result.data, result.mimeType)
    } catch (error) {
      console.error('[VYBE] readAudioUri: native plugin failed', error)
      // Fall through to web fallback
    }
  }

  // Fallback for web/desktop - use fetch (blob: URLs from file picker)
  // Or wait for Live Reload bridge then use native
  const native = await hasNativePlugin()
  if (native) {
    const plugin = getPlugins().AudioPicker
    if (plugin) {
      const result = await plugin.readAudioUri({ uri })
      console.log('[VYBE] readAudioUri: native result after wait, data length:', result.data?.length ?? 'none', 'mimeType:', result.mimeType)
      return base64ToBlob(result.data, result.mimeType)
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