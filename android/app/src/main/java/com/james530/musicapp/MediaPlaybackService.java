package com.james530.musicapp;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.os.Build;
import android.os.IBinder;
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

    private MediaSessionCompat mediaSession;

    // Latest state pushed from JavaScript (set by MediaSessionPlugin).
    String lastTitle;
    String lastArtist;
    boolean playing = false;

    @Override
    public void onCreate() {
        super.onCreate();
        createNotificationChannel();

        mediaSession = new MediaSessionCompat(this, "VYBE");
        mediaSession.setCallback(new MediaSessionCallback());
        // Notification buttons and lock-screen controls route through this session.
        mediaSession.setActive(true);

        // Let the plugin reach this service while it runs.
        com.james530.musicapp.plugins.MediaSessionPlugin.ServiceHolder.instance = this;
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
        startForeground(NOTIFICATION_ID, buildNotification());
        return START_STICKY;
    }

    @Override
    public void onDestroy() {
        if (mediaSession != null) {
            mediaSession.release();
            mediaSession = null;
        }
        com.james530.musicapp.plugins.MediaSessionPlugin.ServiceHolder.instance = null;
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null; // Not a bound service.
    }

    /** Called by MediaSessionPlugin whenever JavaScript pushes new playback state. */
    public void updateSession(String title, String artist, boolean playing,
                              long positionMs, long durationMs) {
        this.lastTitle = title != null ? title : "";
        this.lastArtist = artist != null ? artist : "";
        this.playing = playing;

        if (mediaSession == null) return;

        mediaSession.setMetadata(new MediaMetadataCompat.Builder()
                .putString(MediaMetadataCompat.METADATA_KEY_TITLE, this.lastTitle)
                .putString(MediaMetadataCompat.METADATA_KEY_ARTIST, this.lastArtist)
                .putLong(MediaMetadataCompat.METADATA_KEY_DURATION, durationMs)
                .build());

        long playPauseBits = playing
                ? PlaybackStateCompat.ACTION_PAUSE | PlaybackStateCompat.ACTION_PLAY_PAUSE
                : PlaybackStateCompat.ACTION_PLAY | PlaybackStateCompat.ACTION_PLAY_PAUSE;

        mediaSession.setPlaybackState(new PlaybackStateCompat.Builder()
                .setActions(
                        playPauseBits
                                | PlaybackStateCompat.ACTION_SKIP_TO_NEXT
                                | PlaybackStateCompat.ACTION_SKIP_TO_PREVIOUS
                                | PlaybackStateCompat.ACTION_SEEK_TO)
                .setState(playing
                                ? PlaybackStateCompat.STATE_PLAYING
                                : PlaybackStateCompat.STATE_PAUSED,
                        positionMs, 1f)
                .build());

        // Redraw the notification with the new title, artist and button states.
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        nm.notify(NOTIFICATION_ID, buildNotification());
    }

    private class MediaSessionCallback extends MediaSessionCompat.Callback {
        @Override
        public void onPlay() {
            MediaSessionPlugin.sendControl("play");
        }

        @Override
        public void onPause() {
            MediaSessionPlugin.sendControl("pause");
        }

        @Override
        public void onSkipToNext() {
            MediaSessionPlugin.sendControl("next");
        }

        @Override
        public void onSkipToPrevious() {
            MediaSessionPlugin.sendControl("previous");
        }

        @Override
        public void onSeekTo(long pos) {
            MediaSessionPlugin.sendSeek(pos / 1000.0);
        }
    }

    private Notification buildNotification() {
        Intent openApp = new Intent(this, MainActivity.class);
        PendingIntent openPending = PendingIntent.getActivity(
                this, 0, openApp,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        // Media buttons go through the session, so its callbacks fire.
        // (Sending a session token to MediaStyle makes the system media
        // controller handle play/pause/prev/next for us.)
        NotificationCompat.Builder builder =
                new NotificationCompat.Builder(this, CHANNEL_ID)
                        .setContentTitle(lastTitle != null && !lastTitle.isEmpty()
                                ? lastTitle : getString(R.string.app_name))
                        .setContentText(lastArtist != null ? lastArtist : "")
                        .setSmallIcon(android.R.drawable.ic_media_play)
                        .setContentIntent(openPending)
                        .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                        .setOnlyAlertOnce(true)
                        .setOngoing(true)
                        .setStyle(new MediaStyle()
                                .setMediaSession(mediaSession.getSessionToken())
                                .setShowActionsInCompactView(0, 1, 2))
                        .addAction(android.R.drawable.ic_media_previous, "Previous",
                                mediaButtonPendingIntent(
                                        android.view.KeyEvent.KEYCODE_MEDIA_PREVIOUS))
                        .addAction(playing
                                        ? android.R.drawable.ic_media_pause
                                        : android.R.drawable.ic_media_play,
                                playing ? "Pause" : "Play",
                                mediaButtonPendingIntent(playing
                                        ? android.view.KeyEvent.KEYCODE_MEDIA_PAUSE
                                        : android.view.KeyEvent.KEYCODE_MEDIA_PLAY))
                        .addAction(android.R.drawable.ic_media_next, "Next",
                                mediaButtonPendingIntent(
                                        android.view.KeyEvent.KEYCODE_MEDIA_NEXT));

        return builder.build();
    }

    private PendingIntent mediaButtonPendingIntent(int keyCode) {
        Intent mediaButton = new Intent(Intent.ACTION_MEDIA_BUTTON);
        mediaButton.setPackage(getPackageName());
        android.os.Bundle extras = new android.os.Bundle();
        extras.putParcelable(Intent.EXTRA_KEY_EVENT,
                new android.view.KeyEvent(android.view.KeyEvent.ACTION_DOWN, keyCode));
        mediaButton.putExtras(extras);
        return PendingIntent.getBroadcast(
                this, keyCode, mediaButton,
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
