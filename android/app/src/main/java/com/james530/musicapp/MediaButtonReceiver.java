package com.james530.musicapp;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import com.james530.musicapp.plugins.MediaSessionPlugin;

/**
 * Receives media button events from notification action buttons and routes
 * them to the MediaSession callback. Required for notification buttons to work.
 */
public class MediaButtonReceiver extends BroadcastReceiver {

    @Override
    public void onReceive(Context context, Intent intent) {
        String action = intent.getAction();
        if (action == null) return;

        // Handle all media control actions
        switch (action) {
            case MediaPlaybackService.ACTION_PLAY:
                MediaSessionPlugin.sendControl("play");
                break;
            case MediaPlaybackService.ACTION_PAUSE:
                MediaSessionPlugin.sendControl("pause");
                break;
            case MediaPlaybackService.ACTION_NEXT:
                MediaSessionPlugin.sendControl("next");
                break;
            case MediaPlaybackService.ACTION_PREVIOUS:
                MediaSessionPlugin.sendControl("previous");
                break;
            case MediaPlaybackService.ACTION_SHUFFLE:
                MediaSessionPlugin.sendControl("shuffle");
                break;
            case MediaPlaybackService.ACTION_REPEAT:
                MediaSessionPlugin.sendControl("repeat");
                break;
        }
    }
}