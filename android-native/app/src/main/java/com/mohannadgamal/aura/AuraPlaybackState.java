package com.mohannadgamal.aura;

import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.File;
import java.io.FileOutputStream;
import java.util.ArrayList;
import java.util.List;

/**
 * Thread-safe persistent store shared between AuraMediaPlugin (WebView),
 * AuraMediaService (MediaSession / Lock Screen), AuraWidgetProvider (Home Screen Widget),
 * and AuraTileService (Quick Settings Tile).
 */
public final class AuraPlaybackState {
    private static final String PREFS = "aura_native_state";
    private static final String KEY_STATE = "playback_json";
    private static final String KEY_PLAYLISTS = "playlists_json";
    private static final String KEY_TRACKS = "tracks_json";
    private static final String KEY_ACTIVE_PL_IDX = "active_pl_idx";
    private static final String ART_FILE = "aura_widget_art.jpg";

    public static class TrackSnapshot {
        public String id = "";
        public String title = "Aura";
        public String artist = "Mohannad Gamal";
        public String album = "";
        public String contentUri = "";
        public String dataPath = "";
        public long durationMs = 0L;
        public boolean favorite = false;
    }

    public static class PlaylistSnapshot {
        public String id = "";
        public String name = "All Songs";
        public List<String> trackIds = new ArrayList<>();
    }

    public String currentTrackId = "";
    public String title = "Aura Player";
    public String artist = "Tap to play music";
    public String album = "";
    public String contentUri = "";
    public String dataPath = "";
    public long durationMs = 0L;
    public long positionMs = 0L;
    public boolean isPlaying = false;
    public boolean isFavorite = false;
    public int activePlaylistIndex = 0;
    public String activePlaylistName = "All Songs";
    public List<PlaylistSnapshot> playlists = new ArrayList<>();
    public JSONObject tracksMap = new JSONObject();

    private static AuraPlaybackState instance;

    public static synchronized AuraPlaybackState get(Context ctx) {
        if (instance == null) {
            instance = new AuraPlaybackState();
            instance.load(ctx.getApplicationContext());
        }
        return instance;
    }

    public synchronized void load(Context ctx) {
        SharedPreferences sp = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        try {
            String raw = sp.getString(KEY_STATE, "");
            if (!raw.isEmpty()) {
                JSONObject o = new JSONObject(raw);
                currentTrackId = o.optString("id", "");
                title = o.optString("title", title);
                artist = o.optString("artist", artist);
                album = o.optString("album", "");
                contentUri = o.optString("contentUri", "");
                dataPath = o.optString("dataPath", "");
                durationMs = o.optLong("durationMs", 0L);
                positionMs = o.optLong("positionMs", 0L);
                isPlaying = o.optBoolean("isPlaying", false);
                isFavorite = o.optBoolean("isFavorite", false);
            }
            activePlaylistIndex = sp.getInt(KEY_ACTIVE_PL_IDX, 0);
            String plRaw = sp.getString(KEY_PLAYLISTS, "[]");
            playlists = parsePlaylists(plRaw);
            String trRaw = sp.getString(KEY_TRACKS, "{}");
            tracksMap = new JSONObject(trRaw);
            clampPlaylistIndex();
        } catch (Exception ignored) {
        }
    }

    private List<PlaylistSnapshot> parsePlaylists(String json) {
        List<PlaylistSnapshot> out = new ArrayList<>();
        try {
            JSONArray arr = new JSONArray(json);
            for (int i = 0; i < arr.length(); i++) {
                JSONObject o = arr.getJSONObject(i);
                PlaylistSnapshot p = new PlaylistSnapshot();
                p.id = o.optString("id", "pl-" + i);
                p.name = o.optString("name", "Playlist");
                JSONArray ids = o.optJSONArray("trackIds");
                if (ids != null) {
                    for (int j = 0; j < ids.length(); j++) {
                        p.trackIds.add(ids.optString(j));
                    }
                }
                if (!p.trackIds.isEmpty()) out.add(p);
            }
        } catch (Exception ignored) {}
        return out;
    }

    private void clampPlaylistIndex() {
        if (playlists.isEmpty()) {
            activePlaylistIndex = 0;
            activePlaylistName = "All Songs";
        } else {
            if (activePlaylistIndex < 0) activePlaylistIndex = playlists.size() - 1;
            if (activePlaylistIndex >= playlists.size()) activePlaylistIndex = 0;
            activePlaylistName = playlists.get(activePlaylistIndex).name;
        }
    }

    public synchronized void saveState(Context ctx) {
        try {
            JSONObject o = new JSONObject();
            o.put("id", currentTrackId);
            o.put("title", title);
            o.put("artist", artist);
            o.put("album", album);
            o.put("contentUri", contentUri);
            o.put("dataPath", dataPath);
            o.put("durationMs", durationMs);
            o.put("positionMs", positionMs);
            o.put("isPlaying", isPlaying);
            o.put("isFavorite", isFavorite);
            ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
                .edit()
                .putString(KEY_STATE, o.toString())
                .putInt(KEY_ACTIVE_PL_IDX, activePlaylistIndex)
                .apply();
        } catch (Exception ignored) {}
    }

    public synchronized void saveLibrary(Context ctx, String playlistsJson, String tracksJson) {
        playlists = parsePlaylists(playlistsJson);
        try {
            tracksMap = new JSONObject(tracksJson);
        } catch (Exception ignored) {
            tracksMap = new JSONObject();
        }
        clampPlaylistIndex();
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_PLAYLISTS, playlistsJson)
            .putString(KEY_TRACKS, tracksJson)
            .putInt(KEY_ACTIVE_PL_IDX, activePlaylistIndex)
            .apply();
    }

    public synchronized void saveArtwork(Context ctx, byte[] jpegBytes) {
        File f = new File(ctx.getCacheDir(), ART_FILE);
        if (jpegBytes == null || jpegBytes.length == 0) {
            if (f.exists()) f.delete();
            return;
        }
        try (FileOutputStream fos = new FileOutputStream(f)) {
            fos.write(jpegBytes);
        } catch (Exception ignored) {}
    }

    public Bitmap loadArtworkBitmap(Context ctx) {
        File f = new File(ctx.getCacheDir(), ART_FILE);
        if (f.exists() && f.length() > 0) {
            try {
                return BitmapFactory.decodeFile(f.getAbsolutePath());
            } catch (Exception ignored) {}
        }
        return BitmapFactory.decodeResource(ctx.getResources(), R.mipmap.ic_launcher);
    }

    public synchronized PlaylistSnapshot getActivePlaylist() {
        if (playlists.isEmpty()) return null;
        clampPlaylistIndex();
        return playlists.get(activePlaylistIndex);
    }

    public synchronized TrackSnapshot getTrackById(String id) {
        if (id == null || !tracksMap.has(id)) return null;
        try {
            JSONObject o = tracksMap.getJSONObject(id);
            TrackSnapshot t = new TrackSnapshot();
            t.id = id;
            t.title = o.optString("title", "Unknown");
            t.artist = o.optString("artist", "Unknown Artist");
            t.album = o.optString("album", "");
            t.contentUri = o.optString("contentUri", "");
            t.dataPath = o.optString("dataPath", "");
            t.durationMs = o.optLong("durationMs", 0L);
            t.favorite = o.optBoolean("favorite", false);
            return t;
        } catch (Exception e) {
            return null;
        }
    }

    public synchronized TrackSnapshot switchPlaylist(Context ctx, int delta) {
        if (playlists.isEmpty()) return null;
        activePlaylistIndex = (activePlaylistIndex + delta + playlists.size()) % playlists.size();
        clampPlaylistIndex();
        PlaylistSnapshot pl = playlists.get(activePlaylistIndex);
        saveState(ctx);
        if (!pl.trackIds.isEmpty()) {
            return getTrackById(pl.trackIds.get(0));
        }
        return null;
    }

    public synchronized TrackSnapshot stepTrackInActivePlaylist(int delta) {
        PlaylistSnapshot pl = getActivePlaylist();
        if (pl == null || pl.trackIds.isEmpty()) return null;
        int idx = pl.trackIds.indexOf(currentTrackId);
        int nextIdx = idx < 0 ? 0 : (idx + delta + pl.trackIds.size()) % pl.trackIds.size();
        return getTrackById(pl.trackIds.get(nextIdx));
    }

    public synchronized void applyTrack(TrackSnapshot t) {
        if (t == null) return;
        currentTrackId = t.id;
        title = t.title;
        artist = t.artist;
        album = t.album;
        contentUri = t.contentUri;
        dataPath = t.dataPath;
        durationMs = t.durationMs;
        isFavorite = t.favorite;
        positionMs = 0L;
    }
}
