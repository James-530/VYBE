package com.james530.musicapp;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.os.Build;
import android.os.Bundle;
import android.os.IBinder;
import android.widget.RemoteViews;
import android.support.v4.media.MediaMetadataCompat;
import android.support.v4.media.session.MediaSessionCompat;
import android.support.v4.media.session.PlaybackStateCompat;
import androidx.core.app.NotificationCompat;
import androidx.media.app.NotificationCompat.MediaStyle;
import com.james530.musicapp.plugins.MediaSessionPlugin;

/**
 * Foreground service that keeps the app process alive while music plays.
 * It does not play audio itself: the WebView audio element keeps playing.
 * The service owns the MediaSession and the media notification, so Android
 * shows lock-screen controls and does not kill the app in the background.
 */
public class MediaPlaybackService extends Service {

    public static final String CHANNEL_ID = "vybe_playback";
    public static final int NOTIFICATION_ID = 1;
    public static final String ACTION_STOP = "com.james530.musicapp.STOP_PLAYBACK";

    // Custom action constants for notification buttons
    public static final String ACTION_PLAY = "com.james530.musicapp.ACTION_PLAY";
    public static final String ACTION_PAUSE = "com.james530.musicapp.ACTION_PAUSE";
    public static final String ACTION_NEXT = "com.james530.musicapp.ACTION_NEXT";
    public static final String ACTION_PREVIOUS = "com.james530.musicapp.ACTION_PREVIOUS";
    public static final String ACTION_SHUFFLE = "com.james530.musicapp.ACTION_SHUFFLE";
    public static final String ACTION_REPEAT = "com.james530.musicapp.ACTION_REPEAT";

    private MediaSessionCompat mediaSession;
    private BroadcastReceiver mediaButtonReceiver;

    // Flag to ignore auto-triggered MediaSession callbacks
    private boolean ignoreCallbacks = false;

    // Latest state pushed from JavaScript (set by MediaSessionPlugin).
    String lastTitle;
    String lastArtist;
    boolean playing = false;
    boolean isShuffled = false;
    String repeatMode = "off"; // "off", "all", "one"

    // Playback position and duration for notification progress
    long currentPositionMs = 0;
    long currentDurationMs = 0;

    @Override
    public void onCreate() {
        super.onCreate();
        createNotificationChannel();

        mediaSession = new MediaSessionCompat(this, "VYBE");
        mediaSession.setCallback(new MediaSessionCallback());
        mediaSession.setActive(true);

        // Let the plugin reach this service while it runs.
        MediaSessionPlugin.ServiceHolder.instance = this;

        // Register MediaButtonReceiver to receive notification action broadcasts
        IntentFilter filter = new IntentFilter();
        filter.addAction(ACTION_PLAY);
        filter.addAction(ACTION_PAUSE);
        filter.addAction(ACTION_NEXT);
        filter.addAction(ACTION_PREVIOUS);
        filter.addAction(ACTION_SHUFFLE);
        filter.addAction(ACTION_REPEAT);
        mediaButtonReceiver = new MediaButtonReceiver();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            registerReceiver(mediaButtonReceiver, filter, Context.RECEIVER_NOT_EXPORTED);
        } else {
            registerReceiver(mediaButtonReceiver, filter);
        }
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent != null ? intent.getAction() : null;

        if (ACTION_STOP.equals(action)) {
            stopForeground(true);
            stopSelf();
            return START_NOT_STICKY;
        }

        // Must be called within a few seconds of startForegroundService().
        // Set default state before building notification.
        this.lastTitle = "";
        this.lastArtist = "";
        this.playing = false;
        startForeground(NOTIFICATION_ID, buildNotification());
        return START_STICKY;
    }

    @Override
    public void onDestroy() {
        if (mediaSession != null) {
            mediaSession.release();
            mediaSession = null;
        }
        if (mediaButtonReceiver != null && MediaSessionPlugin.ServiceHolder.instance == this) {
            unregisterReceiver(mediaButtonReceiver);
            mediaButtonReceiver = null;
        }
        MediaSessionPlugin.ServiceHolder.instance = null;
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null; // Not a bound service.
    }

    /** Expose mediaSession for MediaButtonReceiver to use. */
    public static MediaSessionCompat getMediaSession() {
        return MediaSessionPlugin.ServiceHolder.instance != null
            ? MediaSessionPlugin.ServiceHolder.instance.mediaSession : null;
    }

    /** Called by MediaSessionPlugin whenever JavaScript pushes new playback state. */
    public void updateSession(String title, String artist, boolean playing,
                              long positionMs, long durationMs,
                              boolean isShuffled, String repeatMode) {
        this.lastTitle = title != null ? title : "";
        this.lastArtist = artist != null ? artist : "";
        this.playing = playing;
        this.isShuffled = isShuffled;
        this.repeatMode = repeatMode != null ? repeatMode : "off";
        this.currentPositionMs = positionMs >= 0 ? positionMs : 0;
        this.currentDurationMs = durationMs > 0 ? durationMs : 0;

        if (mediaSession == null) return;

        // Update metadata
        mediaSession.setMetadata(new MediaMetadataCompat.Builder()
                .putString(MediaMetadataCompat.METADATA_KEY_TITLE, this.lastTitle)
                .putString(MediaMetadataCompat.METADATA_KEY_ARTIST, this.lastArtist)
                .putLong(MediaMetadataCompat.METADATA_KEY_DURATION, durationMs)
                .build());

        // Update playback state with position for smooth notification progress
        updatePlaybackState(positionMs);

        // Redraw notification
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        nm.notify(NOTIFICATION_ID, buildNotification());
    }

    /** Update player state (shuffle/repeat) without changing track info. */
    public void updatePlayerState(boolean isShuffled, String repeatMode) {
        this.isShuffled = isShuffled;
        this.repeatMode = repeatMode != null ? repeatMode : "off";
        // Redraw notification to reflect toggled buttons
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        nm.notify(NOTIFICATION_ID, buildNotification());
    }

    private void updatePlaybackState(long positionMs) {
        // Ignore callbacks when we're programmatically updating state
        ignoreCallbacks = true;
        try {
            long playPauseBits = playing
                    ? PlaybackStateCompat.ACTION_PAUSE | PlaybackStateCompat.ACTION_PLAY_PAUSE
                    : PlaybackStateCompat.ACTION_PLAY | PlaybackStateCompat.ACTION_PLAY_PAUSE;

            // Build actions: include shuffle/repeat
            mediaSession.setPlaybackState(new PlaybackStateCompat.Builder()
                    .setActions(playPauseBits
                            | PlaybackStateCompat.ACTION_SKIP_TO_NEXT
                            | PlaybackStateCompat.ACTION_SKIP_TO_PREVIOUS
                            | PlaybackStateCompat.ACTION_SEEK_TO)
                    .setState(playing
                            ? PlaybackStateCompat.STATE_PLAYING
                            : PlaybackStateCompat.STATE_PAUSED,
                            positionMs, 1f)
                    .build());
        } finally {
            ignoreCallbacks = false;
        }
    }

    private class MediaSessionCallback extends MediaSessionCompat.Callback {
        @Override
        public void onPlay() {
            if (ignoreCallbacks) return;
            MediaSessionPlugin.sendControl("play");
        }

        @Override
        public void onPause() {
            if (ignoreCallbacks) return;
            MediaSessionPlugin.sendControl("pause");
        }

        @Override
        public void onSkipToNext() {
            if (ignoreCallbacks) return;
            MediaSessionPlugin.sendControl("next");
        }

        @Override
        public void onSkipToPrevious() {
            if (ignoreCallbacks) return;
            MediaSessionPlugin.sendControl("previous");
        }

        @Override
        public void onSeekTo(long pos) {
            if (ignoreCallbacks) return;
            MediaSessionPlugin.sendSeek(pos / 1000.0);
        }

        @Override
        public void onCustomAction(String action, Bundle args) {
            if (ignoreCallbacks) return;
            if (ACTION_SHUFFLE.equals(action)) {
                MediaSessionPlugin.sendControl("shuffle");
            } else if (ACTION_REPEAT.equals(action)) {
                MediaSessionPlugin.sendControl("repeat");
            }
            super.onCustomAction(action, args);
        }
    }

    private Notification buildNotification() {
        // Build custom RemoteViews for notification (shows all 5 buttons + progress with time)
        RemoteViews contentView = new RemoteViews(getPackageName(), R.layout.notification_media_player);

        // Set playing state icon
        int playPauseIcon = playing
                ? R.drawable.ic_pause_white
                : R.drawable.ic_play_white;
        contentView.setImageViewResource(R.id.notification_play_pause, playPauseIcon);

        // Set shuffle icon based on state (white when off, colored when active)
        int shuffleIcon = isShuffled
                ? R.drawable.ic_shuffle_active
                : R.drawable.ic_shuffle_white;
        contentView.setImageViewResource(R.id.notification_shuffle, shuffleIcon);

        // Set repeat icon based on state
        contentView.setImageViewResource(R.id.notification_repeat, getRepeatIcon());

        // Set progress and time labels
        long duration = currentDurationMs > 0 ? currentDurationMs : 0;
        long position = currentPositionMs >= 0 ? currentPositionMs : 0;
        int progress = duration > 0 ? (int) (position * 100 / duration) : 0;
        contentView.setProgressBar(R.id.notification_progress, 100, progress, false);
        contentView.setTextViewText(R.id.notification_elapsed_time, formatTime(position));
        contentView.setTextViewText(R.id.notification_total_time, formatTime(duration));

        // Update title text
        contentView.setTextViewText(R.id.notification_title,
                lastTitle != null && !lastTitle.isEmpty()
                        ? lastTitle : getString(R.string.app_name));

        // Set pending intents for all 5 buttons (order: Shuffle, Previous, Play/Pause, Next, Repeat)
        contentView.setOnClickPendingIntent(R.id.notification_shuffle, actionPendingIntent(ACTION_SHUFFLE));
        contentView.setOnClickPendingIntent(R.id.notification_previous, actionPendingIntent(ACTION_PREVIOUS));
        contentView.setOnClickPendingIntent(R.id.notification_play_pause, actionPendingIntent(playing ? ACTION_PAUSE : ACTION_PLAY));
        contentView.setOnClickPendingIntent(R.id.notification_next, actionPendingIntent(ACTION_NEXT));
        contentView.setOnClickPendingIntent(R.id.notification_repeat, actionPendingIntent(ACTION_REPEAT));

        // Build notification using setContent() with custom RemoteViews layout
        // This shows all 5 buttons, progress bar with time labels, and song title
        NotificationCompat.Builder builder =
                new NotificationCompat.Builder(this, CHANNEL_ID)
                        .setContentTitle(lastTitle != null && !lastTitle.isEmpty()
                                ? lastTitle : getString(R.string.app_name))
                        .setSmallIcon(android.R.drawable.ic_media_play)
                        .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                        .setOnlyAlertOnce(true)
                        .setOngoing(true)
                        .setContent(contentView);

        return builder.build();
    }

    /** Format milliseconds to MM:SS display. */
    private String formatTime(long ms) {
        if (ms < 0) ms = 0;
        long seconds = ms / 1000;
        long minutes = seconds / 60;
        seconds = seconds % 60;
        return String.format("%d:%02d", minutes, seconds);
    }

    private int getRepeatIcon() {
        if ("off".equals(repeatMode)) {
            return R.drawable.ic_repeat_off;
        }
        if ("one".equals(repeatMode)) {
            return R.drawable.ic_repeat_one_active;
        }
        return R.drawable.ic_repeat_all_active;
    }

    private String getRepeatLabel() {
        switch (repeatMode) {
            case "one": return "Repeat 1";
            case "all": return "Repeat All";
            default: return "Repeat";
        }
    }

    private PendingIntent actionPendingIntent(String action) {
        Intent intent = new Intent(this, MediaButtonReceiver.class);
        intent.setAction(action);
        return PendingIntent.getBroadcast(
                this, action.hashCode(), intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private PendingIntent getRepeatActionPendingIntent() {
        // Cycle through repeat modes: off -> all -> one -> off
        String nextMode = "off";
        if ("off".equals(repeatMode)) {
            nextMode = "all";
        } else if ("all".equals(repeatMode)) {
            nextMode = "one";
        }
        Intent intent = new Intent(this, MediaButtonReceiver.class);
        intent.setAction(ACTION_REPEAT);
        intent.putExtra("repeat_mode", nextMode);
        return PendingIntent.getBroadcast(
                this, ACTION_REPEAT.hashCode(), intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                    CHANNEL_ID, "Playback", NotificationManager.IMPORTANCE_LOW);
            channel.setDescription("Music playback controls");
            NotificationManager nm =
                    (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
            nm.createNotificationChannel(channel);
        }
    }
}