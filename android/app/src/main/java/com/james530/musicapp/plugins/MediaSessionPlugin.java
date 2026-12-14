package com.james530.musicapp.plugins;

import android.content.Intent;
import android.os.Build;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.james530.musicapp.MediaPlaybackService;

/**
 * Bridge between the JavaScript player and the native media session.
 * JavaScript calls updateState() to show song info on the notification,
 * and listens for "mediaControl" events to receive play/pause/next/previous.
 */
@CapacitorPlugin(name = "MediaSession")
public class MediaSessionPlugin extends Plugin {

    private static MediaSessionPlugin instance;

    @Override
    public void load() {
        instance = this;
    }

    @Override
    protected void handleOnDestroy() {
        instance = null;
    }

    /** Start the foreground service. Call when playback starts. */
    @PluginMethod
    public void start(PluginCall call) {
        Intent intent = new Intent(getContext(), MediaPlaybackService.class);
        ContextCompat.startForegroundService(getContext(), intent);
        call.resolve();
    }

    /** Stop the foreground service and remove the notification. */
    @PluginMethod
    public void stop(PluginCall call) {
        Intent intent = new Intent(getContext(), MediaPlaybackService.class);
        intent.setAction(MediaPlaybackService.ACTION_STOP);
        getContext().startService(intent);
        call.resolve();
    }

    /**
     * Push current playback state to the notification.
     * Expected data: title, artist, playing (bool), position (seconds), duration (seconds),
     * shuffled (bool), repeat (string).
     */
    @PluginMethod
    public void updateState(PluginCall call) {
        MediaPlaybackService service = getService();
        if (service == null) {
            call.resolve();
            return;
        }

        String title = call.getString("title", "");
        String artist = call.getString("artist", "");
        boolean playing = call.getBoolean("playing", false);
        double position = call.getDouble("position", 0.0);
        double duration = call.getDouble("duration", 0.0);
        boolean shuffled = call.getBoolean("shuffled", false);
        String repeat = call.getString("repeat", "off");

        service.updateSession(
                title, artist, playing,
                (long) (position * 1000), (long) (duration * 1000), shuffled, repeat);
        call.resolve();
    }

    static MediaPlaybackService getService() {
        // The service is only alive between start() and stop().
        return ServiceHolder.instance;
    }

    /** Send a lock-screen / notification button press to JavaScript. */
    public static void sendControl(String action) {
        if (instance != null) {
            JSObject data = new JSObject();
            data.put("action", action);
            instance.notifyListeners("mediaControl", data);
        }
    }

    /** Update the service's shuffle/repeat state from JavaScript. */
    @PluginMethod
    public void updatePlayerState(PluginCall call) {
        MediaPlaybackService service = getService();
        if (service != null) {
            boolean isShuffled = call.getBoolean("shuffled", false);
            String repeatMode = call.getString("repeat", "off");
            service.updatePlayerState(isShuffled, repeatMode);
        }
        call.resolve();
    }

    /** Send a seek (position in seconds) to JavaScript. */
    public static void sendSeek(double positionSeconds) {
        if (instance != null) {
            JSObject data = new JSObject();
            data.put("position", positionSeconds);
            instance.notifyListeners("mediaSeek", data);
        }
    }

    /** Holds the running service instance so the plugin can reach it. */
    public static class ServiceHolder {
        public static MediaPlaybackService instance;
    }
}
