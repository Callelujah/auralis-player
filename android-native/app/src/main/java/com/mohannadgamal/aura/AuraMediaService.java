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
import android.media.PlaybackParams;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.support.v4.media.MediaMetadataCompat;
import android.support.v4.media.session.MediaSessionCompat;
import android.support.v4.media.session.PlaybackStateCompat;
import androidx.annotation.Nullable;
import androidx.core.app.NotificationCompat;
import androidx.media.app.NotificationCompat.MediaStyle;
import java.io.ByteArrayOutputStream;
import java.lang.ref.WeakReference;

/**
 * Primary Native Android Background Playback Service.
 * Runs completely decoupled from MainActivity/WebView lifecycle:
 * - Holds the real MediaPlayer + PARTIAL_WAKE_LOCK + AudioFocus + MediaSessionCompat.
 * - Survives Activity destruction and Recents swipe-away on POCO F6 / HyperOS (stopWithTask="false").
 * - Notification isPlaying ALWAYS mirrors actual MediaPlayer.isPlaying().
 * - Syncs Home Screen Widget, Lock Screen controls, and Quick Settings Tile instantaneously.
 */
public class AuraMediaService extends Service {
    public static final String CHANNEL_ID = "aura_playback_channel";
    public static final int NOTIFICATION_ID = 42010;

    public static final String ACTION_SYNC = "com.mohannadgamal.aura.ACTION_SYNC";
    public static final String ACTION_PLAY_TRACK = "com.mohannadgamal.aura.ACTION_PLAY_TRACK";
    public static final String ACTION_PLAY = "com.mohannadgamal.aura.ACTION_PLAY";
    public static final String ACTION_PAUSE = "com.mohannadgamal.aura.ACTION_PAUSE";
    public static final String ACTION_PLAY_PAUSE = "com.mohannadgamal.aura.ACTION_PLAY_PAUSE";
    public static final String ACTION_SEEK = "com.mohannadgamal.aura.ACTION_SEEK";
    public static final String ACTION_SPEED = "com.mohannadgamal.aura.ACTION_SPEED";
    public static final String ACTION_VOLUME = "com.mohannadgamal.aura.ACTION_VOLUME";
    public static final String ACTION_NEXT = "com.mohannadgamal.aura.ACTION_NEXT";
    public static final String ACTION_PREV = "com.mohannadgamal.aura.ACTION_PREV";
    public static final String ACTION_FAV = "com.mohannadgamal.aura.ACTION_FAV";
    public static final String ACTION_NEXT_PLAYLIST = "com.mohannadgamal.aura.ACTION_NEXT_PLAYLIST";
    public static final String ACTION_PREV_PLAYLIST = "com.mohannadgamal.aura.ACTION_PREV_PLAYLIST";
    public static final String ACTION_STOP = "com.mohannadgamal.aura.ACTION_STOP";

    private static final String CUSTOM_FAV = "aura_toggle_fav";
    private static final String CUSTOM_NEXT_PL = "aura_next_playlist";

    public static WeakReference<MainActivity> activityRef = new WeakReference<>(null);
    private static volatile AuraMediaService activeInstance = null;

    private MediaSessionCompat mediaSession;
    private AudioManager audioManager;
    private AudioFocusRequest focusRequest;
    private PowerManager.WakeLock wakeLock;
    private MediaPlayer player;
    private boolean isPrepared = false;
    private boolean usingNativePrimary = false;
    private String loadedTag = "";
    private float currentSpeed = 1.0f;
    private float currentVolume = 1.0f;
    private long pendingSeekMs = 0L;
    private boolean autoStartOnPrepare = true;

    private final Handler handler = new Handler(Looper.getMainLooper());

    private final Runnable progressTick = new Runnable() {
        @Override
        public void run() {
            if (usingNativePrimary && player != null && isPrepared) {
                try {
                    boolean playing = player.isPlaying();
                    AuraPlaybackState st = AuraPlaybackState.get(AuraMediaService.this);
                    st.positionMs = player.getCurrentPosition();
                    st.durationMs = Math.max(st.durationMs, player.getDuration());
                    if (st.isPlaying != playing) {
                        st.isPlaying = playing;
                        st.saveState(AuraMediaService.this);
                        updateAllSurfaces(playing);
                    } else {
                        updateMediaSession();
                        AuraWidgetProvider.updateAll(AuraMediaService.this);
                    }
                    if (playing) {
                        handler.postDelayed(this, 850L);
                    }
                } catch (Exception ignored) {}
            }
        }
    };

    public static AuraMediaService getInstance() {
        return activeInstance;
    }

    public boolean isActuallyPlaying() {
        if (usingNativePrimary && player != null && isPrepared) {
            try { return player.isPlaying(); } catch (Exception ignored) {}
        }
        return false;
    }

    public long getActualPositionMs() {
        if (usingNativePrimary && player != null && isPrepared) {
            try { return Math.max(0L, player.getCurrentPosition()); } catch (Exception ignored) {}
        }
        return AuraPlaybackState.get(this).positionMs;
    }

    public long getActualDurationMs() {
        if (usingNativePrimary && player != null && isPrepared) {
            try { return Math.max(0L, player.getDuration()); } catch (Exception ignored) {}
        }
        return AuraPlaybackState.get(this).durationMs;
    }

    @Override
    public void onCreate() {
        super.onCreate();
        activeInstance = this;
        audioManager = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
        PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
        if (pm != null) {
            wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "Aura::PlaybackWakeLock");
            wakeLock.setReferenceCounted(false);
        }
        createNotificationChannel();
        initMediaSession();
    }

    private void acquireWakeLock() {
        try {
            if (wakeLock != null && !wakeLock.isHeld()) {
                wakeLock.acquire(4 * 60 * 60 * 1000L);
            }
        } catch (Exception ignored) {}
    }

    private void releaseWakeLock() {
        try {
            if (wakeLock != null && wakeLock.isHeld()) wakeLock.release();
        } catch (Exception ignored) {}
    }

    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel ch = new NotificationChannel(
                CHANNEL_ID,
                "Aura Playback Controls",
                NotificationManager.IMPORTANCE_LOW
            );
            ch.setDescription("Lock screen & background playback controls for Aura");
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
            public void onPlay() { handleAction(ACTION_PLAY, true); }

            @Override
            public void onPause() { handleAction(ACTION_PAUSE, false); }

            @Override
            public void onSkipToNext() { handleAction(ACTION_NEXT, null); }

            @Override
            public void onSkipToPrevious() { handleAction(ACTION_PREV, null); }

            @Override
            public void onSeekTo(long pos) {
                seekNativeInternal(pos);
            }

            @Override
            public void onCustomAction(String action, android.os.Bundle extras) {
                if (CUSTOM_FAV.equals(action)) handleAction(ACTION_FAV, null);
                else if (CUSTOM_NEXT_PL.equals(action)) handleAction(ACTION_NEXT_PLAYLIST, null);
            }

            @Override
            public void onStop() {
                pauseNativeInternal();
                releaseWakeLock();
                stopForeground(STOP_FOREGROUND_DETACH);
            }
        });
        mediaSession.setActive(true);
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        activeInstance = this;
        String action = intent != null && intent.getAction() != null ? intent.getAction() : ACTION_SYNC;

        if (ACTION_STOP.equals(action)) {
            releaseNativePlayer();
            releaseWakeLock();
            stopForeground(STOP_FOREGROUND_REMOVE);
            stopSelf();
            return START_NOT_STICKY;
        }

        if (ACTION_PLAY_TRACK.equals(action)) {
            AuraPlaybackState st = AuraPlaybackState.get(this);
            long startPosMs = intent.getLongExtra("startPosMs", 0L);
            boolean autoPlay = intent.getBooleanExtra("autoPlay", true);
            startNativeTrack(st, startPosMs, autoPlay);
            return START_STICKY;
        }

        if (ACTION_SEEK.equals(action)) {
            long posMs = intent.getLongExtra("posMs", 0L);
            seekNativeInternal(posMs);
            return START_STICKY;
        }

        if (ACTION_SPEED.equals(action)) {
            currentSpeed = Math.max(0.5f, Math.min(2.5f, intent.getFloatExtra("speed", 1.0f)));
            applyPlaybackParams();
            updateMediaSession();
            return START_STICKY;
        }

        if (ACTION_VOLUME.equals(action)) {
            currentVolume = Math.max(0f, Math.min(1f, intent.getFloatExtra("volume", 1.0f)));
            if (player != null) {
                try { player.setVolume(currentVolume, currentVolume); } catch (Exception ignored) {}
            }
            return START_STICKY;
        }

        if (ACTION_SYNC.equals(action)) {
            AuraPlaybackState st = AuraPlaybackState.get(this);
            // If native MediaPlayer is actively running, keep its REAL playing state as source of truth
            if (usingNativePrimary && player != null && isPrepared) {
                try { st.isPlaying = player.isPlaying(); } catch (Exception ignored) {}
            }
            updateAllSurfaces(st.isPlaying);
        } else {
            handleAction(action, null);
        }
        return START_STICKY;
    }

    /**
     * Critical for POCO F6 / HyperOS:
     * When user swipes Aura away from Recents, DO NOT pause or kill playback!
     * Keep Foreground Service + MediaPlayer + Notification alive and synced.
     */
    @Override
    public void onTaskRemoved(Intent rootIntent) {
        if (isActuallyPlaying()) {
            acquireWakeLock();
            updateAllSurfaces(true);
        } else {
            super.onTaskRemoved(rootIntent);
        }
    }

    private void handleAction(String action, @Nullable Boolean forcePlay) {
        AuraPlaybackState st = AuraPlaybackState.get(this);

        if (ACTION_PLAY.equals(action)) {
            resumeOrStartNative(st);
        } else if (ACTION_PAUSE.equals(action)) {
            pauseNativeInternal();
        } else if (ACTION_PLAY_PAUSE.equals(action)) {
            boolean wantPlay = forcePlay != null ? forcePlay : !(usingNativePrimary ? isActuallyPlaying() : st.isPlaying);
            if (wantPlay) resumeOrStartNative(st);
            else pauseNativeInternal();
        } else if (ACTION_NEXT.equals(action)) {
            AuraPlaybackState.TrackSnapshot next = st.stepTrackInActivePlaylist(1);
            if (next != null) {
                applyAndPlayNative(st, next);
                dispatchToWeb("sync", 0);
            }
        } else if (ACTION_PREV.equals(action)) {
            if (getActualPositionMs() > 3000L && usingNativePrimary) {
                seekNativeInternal(0L);
                return;
            }
            AuraPlaybackState.TrackSnapshot prev = st.stepTrackInActivePlaylist(-1);
            if (prev != null) {
                applyAndPlayNative(st, prev);
                dispatchToWeb("sync", 0);
            }
        } else if (ACTION_FAV.equals(action)) {
            st.isFavorite = !st.isFavorite;
            st.saveState(this);
            updateAllSurfaces(usingNativePrimary ? isActuallyPlaying() : st.isPlaying);
            dispatchToWeb("favorite", 0);
        } else if (ACTION_NEXT_PLAYLIST.equals(action) || ACTION_PREV_PLAYLIST.equals(action)) {
            int delta = ACTION_NEXT_PLAYLIST.equals(action) ? 1 : -1;
            AuraPlaybackState.TrackSnapshot first = st.switchPlaylist(this, delta);
            if (first != null) {
                applyAndPlayNative(st, first);
                dispatchToWebPlaylist(st.getActivePlaylist() != null ? st.getActivePlaylist().id : "");
            }
        }
    }

    private void dispatchToWeb(String cmd, double val) {
        MainActivity act = activityRef.get();
        if (act == null || act.isDestroyed() || act.getBridge() == null || act.getBridge().getWebView() == null) return;
        String js = "if(typeof window.__auraNativeCommand==='function'){window.__auraNativeCommand('"
            + cmd + "'," + val + ");}";
        act.runOnUiThread(() -> {
            try { act.getBridge().getWebView().evaluateJavascript(js, null); } catch (Exception ignored) {}
        });
    }

    private void dispatchToWebPlaylist(String playlistId) {
        MainActivity act = activityRef.get();
        if (act == null || act.isDestroyed() || act.getBridge() == null || act.getBridge().getWebView() == null) return;
        String safe = playlistId.replace("'", "");
        String js = "if(typeof window.__auraNativeCommand==='function'){window.__auraNativeCommand('playlist','"
            + safe + "');}";
        act.runOnUiThread(() -> {
            try { act.getBridge().getWebView().evaluateJavascript(js, null); } catch (Exception ignored) {}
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
                        pauseNativeInternal();
                    }
                })
                .build();
            return audioManager.requestAudioFocus(focusRequest) == AudioManager.AUDIOFOCUS_REQUEST_GRANTED;
        }
        return audioManager.requestAudioFocus(null, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN)
            == AudioManager.AUDIOFOCUS_REQUEST_GRANTED;
    }

    private void applyPlaybackParams() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && player != null && isPrepared) {
            try {
                PlaybackParams params = player.getPlaybackParams();
                params.setSpeed(currentSpeed);
                player.setPlaybackParams(params);
            } catch (Exception ignored) {}
        }
    }

    private void applyAndPlayNative(AuraPlaybackState st, AuraPlaybackState.TrackSnapshot track) {
        st.applyTrack(track);
        extractAndSaveArtwork(track);
        st.saveState(this);
        startNativeTrack(st, 0L, true);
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

    private void resumeOrStartNative(AuraPlaybackState st) {
        if (usingNativePrimary && player != null && isPrepared) {
            if (!requestAudioFocus()) return;
            try {
                player.start();
                acquireWakeLock();
                st.isPlaying = true;
                st.saveState(this);
                handler.removeCallbacks(progressTick);
                handler.post(progressTick);
                updateAllSurfaces(true);
                return;
            } catch (Exception ignored) {}
        }
        startNativeTrack(st, st.positionMs, true);
    }

    private void startNativeTrack(AuraPlaybackState st, long startPosMs, boolean autoPlay) {
        String tag = (st.contentUri != null && !st.contentUri.isEmpty()) ? st.contentUri : st.dataPath;
        if (tag == null || tag.isEmpty()) return;

        // Immediately promote to foreground when playing so HyperOS never kills the service
        if (autoPlay) {
            if (!requestAudioFocus()) return;
            acquireWakeLock();
            updateAllSurfaces(true);
        }

        if (player != null && isPrepared && tag.equals(loadedTag)) {
            try {
                if (startPosMs >= 0 && startPosMs < player.getDuration()) {
                    player.seekTo((int) startPosMs);
                }
                if (autoPlay) {
                    player.start();
                    st.isPlaying = true;
                } else {
                    st.isPlaying = false;
                }
                st.positionMs = startPosMs;
                st.saveState(this);
                handler.removeCallbacks(progressTick);
                if (autoPlay) handler.post(progressTick);
                updateAllSurfaces(st.isPlaying);
                return;
            } catch (Exception ignored) {}
        }

        releaseNativePlayer();
        pendingSeekMs = Math.max(0L, startPosMs);
        autoStartOnPrepare = autoPlay;
        loadedTag = tag;
        usingNativePrimary = true;

        try {
            player = new MediaPlayer();
            player.setWakeMode(getApplicationContext(), PowerManager.PARTIAL_WAKE_LOCK);
            player.setAudioAttributes(new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_MEDIA)
                .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                .build());
            player.setVolume(currentVolume, currentVolume);

            if (st.contentUri != null && !st.contentUri.isEmpty()) {
                player.setDataSource(this, Uri.parse(st.contentUri));
            } else {
                player.setDataSource(st.dataPath);
            }

            player.setOnPreparedListener(mp -> {
                isPrepared = true;
                st.durationMs = Math.max(0L, mp.getDuration());
                if (pendingSeekMs > 0 && pendingSeekMs < mp.getDuration()) {
                    mp.seekTo((int) pendingSeekMs);
                }
                if (currentSpeed != 1.0f) applyPlaybackParams();

                if (autoStartOnPrepare) {
                    mp.start();
                    acquireWakeLock();
                    st.isPlaying = true;
                    handler.removeCallbacks(progressTick);
                    handler.post(progressTick);
                } else {
                    st.isPlaying = false;
                    releaseWakeLock();
                }
                st.positionMs = mp.getCurrentPosition();
                st.saveState(this);
                updateAllSurfaces(st.isPlaying);
            });

            player.setOnCompletionListener(mp -> {
                AuraPlaybackState.TrackSnapshot next = st.stepTrackInActivePlaylist(1);
                if (next != null) {
                    applyAndPlayNative(st, next);
                    dispatchToWeb("sync", 0);
                } else {
                    st.isPlaying = false;
                    st.positionMs = 0L;
                    releaseWakeLock();
                    st.saveState(this);
                    updateAllSurfaces(false);
                }
            });

            player.setOnErrorListener((mp, what, extra) -> {
                isPrepared = false;
                st.isPlaying = false;
                releaseWakeLock();
                st.saveState(this);
                updateAllSurfaces(false);
                return true;
            });

            player.prepareAsync();
        } catch (Exception ignored) {
            isPrepared = false;
            st.isPlaying = false;
            releaseWakeLock();
            updateAllSurfaces(false);
        }
    }

    private void pauseNativeInternal() {
        AuraPlaybackState st = AuraPlaybackState.get(this);
        if (player != null && isPrepared) {
            try {
                if (player.isPlaying()) player.pause();
                st.positionMs = player.getCurrentPosition();
            } catch (Exception ignored) {}
        }
        st.isPlaying = false;
        st.saveState(this);
        handler.removeCallbacks(progressTick);
        releaseWakeLock();
        updateAllSurfaces(false);
    }

    private void seekNativeInternal(long posMs) {
        AuraPlaybackState st = AuraPlaybackState.get(this);
        st.positionMs = Math.max(0L, posMs);
        if (player != null && isPrepared) {
            try { player.seekTo((int) st.positionMs); } catch (Exception ignored) {}
        }
        st.saveState(this);
        updateMediaSession();
        AuraWidgetProvider.updateAll(this);
    }

    private void releaseNativePlayer() {
        handler.removeCallbacks(progressTick);
        isPrepared = false;
        loadedTag = "";
        if (player != null) {
            try { player.stop(); } catch (Exception ignored) {}
            try { player.release(); } catch (Exception ignored) {}
            player = null;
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
        if (art != null) meta.putBitmap(MediaMetadataCompat.METADATA_KEY_ALBUM_ART, art);
        mediaSession.setMetadata(meta.build());

        long actions = PlaybackStateCompat.ACTION_PLAY
            | PlaybackStateCompat.ACTION_PAUSE
            | PlaybackStateCompat.ACTION_PLAY_PAUSE
            | PlaybackStateCompat.ACTION_SKIP_TO_NEXT
            | PlaybackStateCompat.ACTION_SKIP_TO_PREVIOUS
            | PlaybackStateCompat.ACTION_SEEK_TO
            | PlaybackStateCompat.ACTION_STOP;

        boolean realPlaying = usingNativePrimary ? isActuallyPlaying() : st.isPlaying;
        PlaybackStateCompat.Builder pb = new PlaybackStateCompat.Builder()
            .setActions(actions)
            .setState(
                realPlaying ? PlaybackStateCompat.STATE_PLAYING : PlaybackStateCompat.STATE_PAUSED,
                Math.max(0L, usingNativePrimary ? getActualPositionMs() : st.positionMs),
                realPlaying ? currentSpeed : 0.0f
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
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            return PendingIntent.getForegroundService(this, reqCode, i, flags);
        }
        return PendingIntent.getService(this, reqCode, i, flags);
    }

    private Notification buildNotification() {
        AuraPlaybackState st = AuraPlaybackState.get(this);
        Bitmap art = st.loadArtworkBitmap(this);
        boolean realPlaying = usingNativePrimary ? isActuallyPlaying() : st.isPlaying;

        Intent openApp = new Intent(this, MainActivity.class);
        openApp.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT
            | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0);
        PendingIntent contentIntent = PendingIntent.getActivity(this, 100, openApp, flags);

        return new NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_aura)
            .setLargeIcon(art)
            .setContentTitle(st.title)
            .setContentText(st.artist + " • " + st.activePlaylistName)
            .setSubText("Aura")
            .setContentIntent(contentIntent)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setOngoing(realPlaying)
            .setOnlyAlertOnce(true)
            .setShowWhen(false)
            .addAction(R.drawable.ic_widget_prev, "Prev", serviceIntent(ACTION_PREV, 1))
            .addAction(
                realPlaying ? R.drawable.ic_widget_pause : R.drawable.ic_widget_play,
                realPlaying ? "Pause" : "Play",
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
            )
            .build();
    }

    @Override
    public void onDestroy() {
        releaseNativePlayer();
        releaseWakeLock();
        activeInstance = null;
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
