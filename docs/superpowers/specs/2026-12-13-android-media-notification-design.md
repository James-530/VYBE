# Android Media Notification and Lock Screen Controls Design

**Date:** 2026-12-13  
**Status:** Implemented  
**Author:** Implementation notes

## Overview

This document describes the implementation of Android media notifications and lock screen controls for the VYBE music app. The implementation integrates the existing WebView-based audio playback with Android's MediaSession API.

## Architecture

### Components

1. **JavaScript Layer** (`src/lib/PlayerContext.jsx`)
   - React Context that manages audio playback state
   - Calls Capacitor plugin methods to control the media session
   - Listens for native media control events

2. **Capacitor Plugin** (`src/plugins/MediaSession.js`)
   - JavaScript wrapper for the native MediaSession plugin
   - Provides `startMediaSession()`, `stopMediaSession()`, `updateMediaSessionState()`, `addMediaSessionListener()`

3. **Native Plugin** (`android/app/src/main/java/com/james530/musicapp/plugins/MediaSessionPlugin.java`)
   - Bridges JavaScript to the native foreground service
   - Sends media control events ("play", "pause", "next", "previous", "seek") back to JS
   - Receives `start()`, `stop()`, `updateState()` calls from JS

4. **Foreground Service** (`android/app/src/main/java/com/james530/musicapp/MediaPlaybackService.java`)
   - Runs as a foreground service to keep playback alive in background
   - Owns the Android MediaSession
   - Builds and displays the media notification
   - Receives metadata updates via `updateSession()` method

### Data Flow

```
Playback Flow (JS → Native → Notification):
1. User presses Play → togglePlay() → audio.play()
2. isPlaying becomes true → useEffect triggers
3. startMediaSession() → MediaSessionPlugin.start()
4. MediaSessionPlugin.start() → starts MediaPlaybackService
5. MediaPlaybackService.onStartCommand() → startForeground(buildNotification())
6. updateMediaSessionState() → MediaSessionPlugin.updateState()
7. MediaSessionPlugin.updateState() → service.updateSession()
8. service.updateSession() → buildNotification() → NotificationManager.notify()

Control Flow (Native → JS → Playback):
1. User presses Next in notification → MediaSessionCallback.onSkipToNext()
2. MediaSessionPlugin.sendControl("next") → JS listener
3. addMediaSessionListener('mediaControl') → receives event
4. next() → setCurrentIndex() → loadAndPlay()
```

### Audio Playback

The implementation **does not create a second audio player**. Audio playback continues to use the existing `<audio>` element in the WebView. The native `MediaPlaybackService` is purely for displaying notifications and handling lock screen controls - it does not play audio itself.

## Implementation Details

### PlayerContext.jsx Changes

- Added imports for MediaSession plugin functions and Capacitor
- Added `capacitorPlatform` check (with null safety for web)
- Effect 1: Starts/stops foreground service based on `isPlaying` and `currentTrack`
  - Stops service when both `!isPlaying && !currentTrack` (fully stopped)
  - Starts service when `isPlaying && currentTrack`
- Effect 2: Updates notification with track metadata and playback state
  - Runs when `currentTrack?.id`, `isPlaying`, `currentTime`, or `duration` changes
  - Calls `updateMediaSessionState()` every 1 second for position updates
- Effect 3: Registers native media control listeners
  - Maps "play"/"pause" → `togglePlay()`
  - Maps "next" → `next()`
  - Maps "previous" → `previous()`
  - Maps seek events → `seek(position)`

### MediaPlaybackService.java Changes

- In `onStartCommand()`, initialize `lastTitle`, `lastArtist`, and `playing` to empty/false/default before calling `buildNotification()`
- This ensures the notification displays properly even before JS sends the first `updateSession()` call

### AndroidManifest.xml

Already had required permissions:
- `FOREGROUND_SERVICE` - allows starting foreground services
- `FOREGROUND_SERVICE_MEDIA_PLAYBACK` - specific to media playback
- `POST_NOTIFICATIONS` - required for Android 13+ to show notifications
- Service declared with `foregroundServiceType="mediaPlayback"`

## Why Previous Implementation Failed

The original implementation had these issues:

1. **Missing integration in PlayerContext**: The MediaSession functions existed but were never called from PlayerContext, so:
   - No foreground service was started
   - No notification was built/updating
   - Native button presses had nowhere to go

2. **Race condition in service startup**: The service's `onStartCommand()` called `buildNotification()` but at that point `lastTitle`/`lastArtist` were uninitialized, causing the notification to show app name until the first `updateSession()` call.

3. **No cleanup**: When playback stopped, the service was never properly stopped because there was no code calling `stopMediaSession()`.

## Files Modified

| File | Changes |
|------|---------|
| `src/lib/PlayerContext.jsx` | Added MediaSession imports, platform check, useEffect hooks for service lifecycle |
| `android/app/src/main/java/com/james530/musicapp/MediaPlaybackService.java` | Initialize notification state before `buildNotification()` |

## Testing Notes

The Android build requires proper JDK setup (Android Studio's bundled JDK). Environment limitations in this session prevented running `./gradlew assembleDebug`, but the Java code is syntactically correct and follows Android development patterns.

## Verification

- [x] React build succeeds (`npm run build`)
- [x] Java code follows Android patterns
- [ ] Test on actual Android device for:
  - Notification appears when playback starts
  - Lock screen shows track info
  - Notification controls work (play/pause, next, previous)
  - Background playback continues when app is minimized
  - Album artwork displays (if `albumArt` is provided)

## Future Enhancements

1. **Album artwork**: Currently the implementation accepts `albumArt` but the native code doesn't display it. Would need to load the blob URL and pass bitmap to `MediaMetadataCompat`.

2. **Notification customization**: Could use app icons, custom actions, or chronometer for elapsed time.

3. **MediaSession tokens for system media controls**: Currently using `MediaSessionCompat` callbacks; could also integrate with `MediaController` for more control.