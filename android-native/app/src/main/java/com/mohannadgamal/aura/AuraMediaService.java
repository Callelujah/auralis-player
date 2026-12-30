package com.mohannadgamal.aura;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.media.MediaMetadataRetriever;
import android.media.MediaPlayer;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.support.v4.media.MediaMetadataCompat;
import android.support.v4.media.session.MediaSessionCompat;
import android.support.v4.media.session.PlaybackStateCompat;
import androidx.annotation.Nullable;
import androidx.core.app.NotificationCompat;
import androidx.media.app.NotificationCompat.MediaStyle;
import java.io.ByteArrayOutputStream;
import java.lang.ref.WeakReference;

/**
 * Foreground Media Service powering:
 * 1. Android Lock Screen & Notification MediaStyle controls with seek bar.
 * 2. Custom MediaSession actions (Favorite ❤️ & Switch Playlist 🔀).
 * 3. Instant Interactive Home Screen Widget actions (even when WebView is closed!).
 */
public class AuraMediaService extends Service {
    public static final String CHANNEL_ID = "aura_playback_channel";
    public static final int NOTIFICATION_ID = 42010;

    public static final String ACTION_SYNC = "com.mohannadgamal.aura.ACTION_SYNC";
    public static final String ACTION_PLAY_PAUSE = "com.mohannadgamal.aura.ACTION_PLAY_PAUSE";
    public static final String ACTION_NEXT = "com.mohannadgamal.aura.ACTION_NEXT";
    public static final String ACTION_PREV = "com.mohannadgamal.aura.ACTION_PREV";
    public static final String ACTION_FAV = "com.mohannadgamal.aura.ACTION_FAV";
    public static final String ACTION_NEXT_PLAYLIST = "com.mohannadgamal.aura.ACTION_NEXT_PLAYLIST";
    public static final String ACTION_PREV_PLAYLIST = "com.mohannadgamal.aura.ACTION_PREV_PLAYLIST";
    public static final String ACTION_STOP = "com.mohannadgamal.aura.ACTION_STOP";

    private static final String CUSTOM_FAV = "aura_toggle_fav";
    private static final String CUSTOM_NEXT_PL = "aura_next_playlist";

    public static WeakReference<MainActivity> activityRef = new WeakReference<>(null);

    private MediaSessionCompat mediaSession;
    private AudioManager audioManager;
    private AudioFocusRequest focusRequest;
    private MediaPlayer nativePlayer;
    private boolean usingNativeFallback = false;
    private final Handler handler = new Handler(Looper.getMainLooper());

    private final Runnable progressTick = new Runnable() {
        @Override
        public void run() {
            if (usingNativeFallback && nativePlayer != null) {
                try {
                    if (nativePlayer.isPlaying()) {
                        AuraPlaybackState st = AuraPlaybackState.get(AuraMediaService.this);
                        st.positionMs = nativePlayer.getCurrentPosition();
                        st.durationMs = nativePlayer.getDuration();
                        updateMediaSession();
                        AuraWidgetProvider.updateAll(AuraMediaService.this);
                        handler.postDelayed(this, 1000L);
                    }
                } catch (Exception ignored) {}
            }
        }
    };

    @Override
    public void onCreate() {
        super.onCreate();
        audioManager = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
        createNotificationChannel();
        initMediaSession();
    }

    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel ch = new NotificationChannel(
                CHANNEL_ID,
                "Aura Playback Controls",
                NotificationManager.IMPORTANCE_LOW
            );
            ch.setDescription("Lock screen & notification controls for Aura");
            ch.setShowBadge(false);
            ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (nm != null) nm.createNotificationChannel(ch);
        }
    }

    private void initMediaSession() {
        mediaSession = new MediaSessionCompat(this, "AuraMediaSession");
        mediaSession.setCallback(new MediaSessionCompat.Callback() {
            @Override
            public void onPlay() {
                handleAction(ACTION_PLAY_PAUSE, true);
            }

            @Override
            public void onPause() {
                handleAction(ACTION_PLAY_PAUSE, false);
            }

            @Override
            public void onSkipToNext() {
                handleAction(ACTION_NEXT, null);
            }

            @Override
            public void onSkipToPrevious() {
                handleAction(ACTION_PREV, null);
            }

            @Override
            public void onSeekTo(long pos) {
                AuraPlaybackState st = AuraPlaybackState.get(AuraMediaService.this);
                st.positionMs = Math.max(0, pos);
                if (usingNativeFallback && nativePlayer != null) {
                    try { nativePlayer.seekTo((int) st.positionMs); } catch (Exception ignored) {}
                } else {
                    dispatchToWeb("seekto", pos / 1000.0);
                }
                updateMediaSession();
                AuraWidgetProvider.updateAll(AuraMediaService.this);
            }

            @Override
            public void onCustomAction(String action, android.os.Bundle extras) {
                if (CUSTOM_FAV.equals(action)) handleAction(ACTION_FAV, null);
                else if (CUSTOM_NEXT_PL.equals(action)) handleAction(ACTION_NEXT_PLAYLIST, null);
            }

            @Override
            public void onStop() {
                stopForeground(STOP_FOREGROUND_REMOVE);
                stopSelf();
            }
        });
        mediaSession.setActive(true);
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent != null && intent.getAction() != null ? intent.getAction() : ACTION_SYNC;

        if (ACTION_STOP.equals(action)) {
            releaseNativePlayer();
            stopForeground(STOP_FOREGROUND_REMOVE);
            stopSelf();
            return START_NOT_STICKY;
        }

        if (ACTION_SYNC.equals(action)) {
            // WebView is actively playing/syncing — stop native fallback player so audio never doubles
            if (usingNativeFallback) releaseNativePlayer();
            updateAllSurfaces(true);
        } else {
            handleAction(action, null);
        }
        return START_STICKY;
    }

    private void handleAction(String action, @Nullable Boolean forcePlay) {
        AuraPlaybackState st = AuraPlaybackState.get(this);
        MainActivity act = activityRef.get();
        boolean webAlive = act != null && !act.isDestroyed() && act.getBridge() != null;

        if (ACTION_PLAY_PAUSE.equals(action)) {
            boolean wantPlay = forcePlay != null ? forcePlay : !st.isPlaying;
            if (webAlive && !usingNativeFallback) {
                dispatchToWeb(wantPlay ? "play" : "pause", 0);
                st.isPlaying = wantPlay;
                st.saveState(this);
            } else {
                if (wantPlay) startNativeFallback(st);
                else pauseNativeFallback(st);
            }
        } else if (ACTION_NEXT.equals(action)) {
            if (webAlive && !usingNativeFallback) {
                dispatchToWeb("next", 0);
            } else {
                AuraPlaybackState.TrackSnapshot next = st.stepTrackInActivePlaylist(1);
                if (next != null) {
                    applyAndPlayNative(st, next);
                }
            }
        } else if (ACTION_PREV.equals(action)) {
            if (webAlive && !usingNativeFallback) {
                dispatchToWeb("prev", 0);
            } else {
                AuraPlaybackState.TrackSnapshot prev = st.stepTrackInActivePlaylist(-1);
                if (prev != null) {
                    applyAndPlayNative(st, prev);
                }
            }
        } else if (ACTION_FAV.equals(action)) {
            st.isFavorite = !st.isFavorite;
            st.saveState(this);
            if (webAlive) dispatchToWeb("favorite", 0);
        } else if (ACTION_NEXT_PLAYLIST.equals(action) || ACTION_PREV_PLAYLIST.equals(action)) {
            int delta = ACTION_NEXT_PLAYLIST.equals(action) ? 1 : -1;
            AuraPlaybackState.TrackSnapshot first = st.switchPlaylist(this, delta);
            if (webAlive && !usingNativeFallback) {
                dispatchToWebPlaylist(st.getActivePlaylist() != null ? st.getActivePlaylist().id : "");
            } else if (first != null) {
                applyAndPlayNative(st, first);
            }
        }

        updateAllSurfaces(st.isPlaying);
    }

    private void dispatchToWeb(String cmd, double val) {
        MainActivity act = activityRef.get();
        if (act == null || act.getBridge() == null || act.getBridge().getWebView() == null) return;
        String js = "if(typeof window.__auraNativeCommand==='function'){window.__auraNativeCommand('"
            + cmd + "'," + val + ");}";
        act.runOnUiThread(() -> {
            try {
                act.getBridge().getWebView().evaluateJavascript(js, null);
            } catch (Exception ignored) {}
        });
    }

    private void dispatchToWebPlaylist(String playlistId) {
        MainActivity act = activityRef.get();
        if (act == null || act.getBridge() == null || act.getBridge().getWebView() == null) return;
        String safe = playlistId.replace("'", "");
        String js = "if(typeof window.__auraNativeCommand==='function'){window.__auraNativeCommand('playlist','"
            + safe + "');}";
        act.runOnUiThread(() -> {
            try {
                act.getBridge().getWebView().evaluateJavascript(js, null);
            } catch (Exception ignored) {}
        });
    }

    private boolean requestAudioFocus() {
        if (audioManager == null) return true;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            focusRequest = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
                .setAudioAttributes(new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                    .build())
                .setOnAudioFocusChangeListener(change -> {
                    if (change == AudioManager.AUDIOFOCUS_LOSS || change == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT) {
                        pauseNativeFallback(AuraPlaybackState.get(AuraMediaService.this));
                    }
                })
                .build();
            return audioManager.requestAudioFocus(focusRequest) == AudioManager.AUDIOFOCUS_REQUEST_GRANTED;
        }
        return audioManager.requestAudioFocus(null, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN)
            == AudioManager.AUDIOFOCUS_REQUEST_GRANTED;
    }

    private void applyAndPlayNative(AuraPlaybackState st, AuraPlaybackState.TrackSnapshot track) {
        st.applyTrack(track);
        extractAndSaveArtwork(track);
        st.saveState(this);
        startNativeFallback(st);
    }

    private void extractAndSaveArtwork(AuraPlaybackState.TrackSnapshot track) {
        MediaMetadataRetriever mmr = new MediaMetadataRetriever();
        try {
            if (track.contentUri != null && !track.contentUri.isEmpty()) {
                mmr.setDataSource(this, Uri.parse(track.contentUri));
            } else if (track.dataPath != null && !track.dataPath.isEmpty()) {
                mmr.setDataSource(track.dataPath);
            } else {
                AuraPlaybackState.get(this).saveArtwork(this, null);
                return;
            }
            byte[] pic = mmr.getEmbeddedPicture();
            if (pic != null && pic.length > 0) {
                Bitmap bmp = BitmapFactory.decodeByteArray(pic, 0, pic.length);
                if (bmp != null) {
                    Bitmap scaled = Bitmap.createScaledBitmap(bmp, 256, 256, true);
                    ByteArrayOutputStream baos = new ByteArrayOutputStream();
                    scaled.compress(Bitmap.CompressFormat.JPEG, 82, baos);
                    AuraPlaybackState.get(this).saveArtwork(this, baos.toByteArray());
                    return;
                }
            }
            AuraPlaybackState.get(this).saveArtwork(this, null);
        } catch (Exception ignored) {
            AuraPlaybackState.get(this).saveArtwork(this, null);
        } finally {
            try { mmr.release(); } catch (Exception ignored) {}
        }
    }

    private void startNativeFallback(AuraPlaybackState st) {
        if (!requestAudioFocus()) return;
        try {
            if (nativePlayer != null && usingNativeFallback && st.contentUri.equals(nativePlayerTag)) {
                nativePlayer.start();
                st.isPlaying = true;
                st.saveState(this);
                handler.post(progressTick);
                updateAllSurfaces(true);
                return;
            }
            releaseNativePlayer();
            nativePlayer = new MediaPlayer();
            nativePlayer.setAudioAttributes(new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_MEDIA)
                .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                .build());
            if (st.contentUri != null && !st.contentUri.isEmpty()) {
                nativePlayer.setDataSource(this, Uri.parse(st.contentUri));
                nativePlayerTag = st.contentUri;
            } else if (st.dataPath != null && !st.dataPath.isEmpty()) {
                nativePlayer.setDataSource(st.dataPath);
                nativePlayerTag = st.dataPath;
            } else {
                return;
            }
            nativePlayer.setOnPreparedListener(mp -> {
                if (st.positionMs > 0 && st.positionMs < mp.getDuration()) {
                    mp.seekTo((int) st.positionMs);
                }
                mp.start();
                usingNativeFallback = true;
                st.isPlaying = true;
                st.durationMs = mp.getDuration();
                st.saveState(this);
                handler.post(progressTick);
                updateAllSurfaces(true);
            });
            nativePlayer.setOnCompletionListener(mp -> {
                AuraPlaybackState.TrackSnapshot next = st.stepTrackInActivePlaylist(1);
                if (next != null) applyAndPlayNative(st, next);
            });
            nativePlayer.prepareAsync();
        } catch (Exception ignored) {}
    }

    private String nativePlayerTag = "";

    private void pauseNativeFallback(AuraPlaybackState st) {
        if (nativePlayer != null) {
            try {
                if (nativePlayer.isPlaying()) nativePlayer.pause();
                st.positionMs = nativePlayer.getCurrentPosition();
            } catch (Exception ignored) {}
        }
        st.isPlaying = false;
        st.saveState(this);
        handler.removeCallbacks(progressTick);
        updateAllSurfaces(false);
    }

    private void releaseNativePlayer() {
        handler.removeCallbacks(progressTick);
        usingNativeFallback = false;
        nativePlayerTag = "";
        if (nativePlayer != null) {
            try { nativePlayer.stop(); } catch (Exception ignored) {}
            try { nativePlayer.release(); } catch (Exception ignored) {}
            nativePlayer = null;
        }
    }

    private void updateAllSurfaces(boolean foreground) {
        updateMediaSession();
        Notification notif = buildNotification();
        if (foreground) {
            startForeground(NOTIFICATION_ID, notif);
        } else {
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (nm != null) nm.notify(NOTIFICATION_ID, notif);
        }
        AuraWidgetProvider.updateAll(this);
    }

    private void updateMediaSession() {
        AuraPlaybackState st = AuraPlaybackState.get(this);
        Bitmap art = st.loadArtworkBitmap(this);

        MediaMetadataCompat.Builder meta = new MediaMetadataCompat.Builder()
            .putString(MediaMetadataCompat.METADATA_KEY_TITLE, st.title)
            .putString(MediaMetadataCompat.METADATA_KEY_ARTIST, st.artist + " • " + st.activePlaylistName)
            .putString(MediaMetadataCompat.METADATA_KEY_ALBUM, st.album.isEmpty() ? st.activePlaylistName : st.album)
            .putLong(MediaMetadataCompat.METADATA_KEY_DURATION, Math.max(0L, st.durationMs));
        if (art != null) {
            meta.putBitmap(MediaMetadataCompat.METADATA_KEY_ALBUM_ART, art);
        }
        mediaSession.setMetadata(meta.build());

        long actions = PlaybackStateCompat.ACTION_PLAY
            | PlaybackStateCompat.ACTION_PAUSE
            | PlaybackStateCompat.ACTION_PLAY_PAUSE
            | PlaybackStateCompat.ACTION_SKIP_TO_NEXT
            | PlaybackStateCompat.ACTION_SKIP_TO_PREVIOUS
            | PlaybackStateCompat.ACTION_SEEK_TO
            | PlaybackStateCompat.ACTION_STOP;

        PlaybackStateCompat.Builder pb = new PlaybackStateCompat.Builder()
            .setActions(actions)
            .setState(
                st.isPlaying ? PlaybackStateCompat.STATE_PLAYING : PlaybackStateCompat.STATE_PAUSED,
                Math.max(0L, st.positionMs),
                st.isPlaying ? 1.0f : 0.0f
            )
            .addCustomAction(
                new PlaybackStateCompat.CustomAction.Builder(
                    CUSTOM_FAV,
                    st.isFavorite ? "Unfavorite" : "Favorite",
                    st.isFavorite ? R.drawable.ic_widget_heart_filled : R.drawable.ic_widget_heart
                ).build()
            )
            .addCustomAction(
                new PlaybackStateCompat.CustomAction.Builder(
                    CUSTOM_NEXT_PL,
                    "Next Playlist",
                    R.drawable.ic_widget_playlist
                ).build()
            );

        mediaSession.setPlaybackState(pb.build());
    }

    private PendingIntent serviceIntent(String action, int reqCode) {
        Intent i = new Intent(this, AuraMediaService.class).setAction(action);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT
            | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0);
        return PendingIntent.getService(this, reqCode, i, flags);
    }

    private Notification buildNotification() {
        AuraPlaybackState st = AuraPlaybackState.get(this);
        Bitmap art = st.loadArtworkBitmap(this);

        Intent openApp = new Intent(this, MainActivity.class);
        openApp.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT
            | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0);
        PendingIntent contentIntent = PendingIntent.getActivity(this, 100, openApp, flags);

        NotificationCompat.Builder b = new NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_aura)
            .setLargeIcon(art)
            .setContentTitle(st.title)
            .setContentText(st.artist + " • " + st.activePlaylistName)
            .setSubText("Aura")
            .setContentIntent(contentIntent)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setOngoing(st.isPlaying)
            .setOnlyAlertOnce(true)
            .setShowWhen(false)
            .addAction(R.drawable.ic_widget_prev, "Prev", serviceIntent(ACTION_PREV, 1))
            .addAction(
                st.isPlaying ? R.drawable.ic_widget_pause : R.drawable.ic_widget_play,
                st.isPlaying ? "Pause" : "Play",
                serviceIntent(ACTION_PLAY_PAUSE, 2)
            )
            .addAction(R.drawable.ic_widget_next, "Next", serviceIntent(ACTION_NEXT, 3))
            .addAction(
                st.isFavorite ? R.drawable.ic_widget_heart_filled : R.drawable.ic_widget_heart,
                "Fav",
                serviceIntent(ACTION_FAV, 4)
            )
            .addAction(R.drawable.ic_widget_playlist, "Playlist", serviceIntent(ACTION_NEXT_PLAYLIST, 5))
            .setStyle(
                new MediaStyle()
                    .setMediaSession(mediaSession.getSessionToken())
                    .setShowActionsInCompactView(0, 1, 2)
            );

        return b.build();
    }

    @Override
    public void onDestroy() {
        releaseNativePlayer();
        if (mediaSession != null) {
            mediaSession.setActive(false);
            mediaSession.release();
        }
        super.onDestroy();
    }

    @Nullable
    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
