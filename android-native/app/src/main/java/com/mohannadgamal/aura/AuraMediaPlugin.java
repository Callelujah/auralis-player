package com.mohannadgamal.aura;

import android.Manifest;
import android.app.Activity;
import android.app.PendingIntent;
import android.app.RecoverableSecurityException;
import android.content.ContentResolver;
import android.content.ContentUris;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.media.MediaMetadataRetriever;
import android.net.Uri;
import android.os.Build;
import android.provider.MediaStore;
import android.provider.Settings;
import android.util.Base64;
import android.util.Size;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.InputStream;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(
    name = "AuraMedia",
    permissions = {
        @Permission(alias = "audio", strings = { Manifest.permission.READ_MEDIA_AUDIO }),
        @Permission(alias = "video", strings = { Manifest.permission.READ_MEDIA_VIDEO }),
        @Permission(alias = "storage", strings = { Manifest.permission.READ_EXTERNAL_STORAGE }),
        @Permission(alias = "writeStorage", strings = { Manifest.permission.WRITE_EXTERNAL_STORAGE })
    }
)
public class AuraMediaPlugin extends Plugin {

    private final ExecutorService executor = Executors.newFixedThreadPool(2);

    // Folders/album names that Android MediaStore frequently assigns shared/wrong album art to
    private static final Set<String> GENERIC_NAMES = new HashSet<>(Arrays.asList(
        "", "<unknown>", "unknown", "unknown album", "single / unknown album",
        "download", "downloads", "music", "audio", "sounds", "recordings",
        "voice recorder", "whatsapp audio", "whatsapp voice notes", "media",
        "telegram", "telegram audio", "received", "dcim", "movies", "video",
        "videos", "0", "emulated", "storage", "sdcard", "files", "misc"
    ));

    private static final String[] COVER_FILENAMES = new String[] {
        "cover.jpg", "cover.jpeg", "cover.png",
        "folder.jpg", "folder.jpeg", "folder.png",
        "album.jpg", "album.png", "front.jpg", "artwork.jpg"
    };

    private boolean isGenericName(String s) {
        if (s == null) return true;
        return GENERIC_NAMES.contains(s.trim().toLowerCase(Locale.ROOT));
    }

    private boolean isAudioGranted() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            return ContextCompat.checkSelfPermission(getContext(), Manifest.permission.READ_MEDIA_AUDIO)
                == PackageManager.PERMISSION_GRANTED;
        }
        return ContextCompat.checkSelfPermission(getContext(), Manifest.permission.READ_EXTERNAL_STORAGE)
            == PackageManager.PERMISSION_GRANTED;
    }

    private boolean isVideoGranted() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            return ContextCompat.checkSelfPermission(getContext(), Manifest.permission.READ_MEDIA_VIDEO)
                == PackageManager.PERMISSION_GRANTED;
        }
        return ContextCompat.checkSelfPermission(getContext(), Manifest.permission.READ_EXTERNAL_STORAGE)
            == PackageManager.PERMISSION_GRANTED;
    }

    private JSObject buildPermissionState() {
        boolean audio = isAudioGranted();
        boolean video = isVideoGranted();
        JSObject ret = new JSObject();
        ret.put("audio", audio ? "granted" : "prompt");
        ret.put("video", video ? "granted" : "prompt");
        ret.put("granted", audio || video);
        ret.put("sdkInt", Build.VERSION.SDK_INT);
        return ret;
    }

    @PluginMethod
    public void checkAccess(PluginCall call) {
        call.resolve(buildPermissionState());
    }

    @PluginMethod
    public void requestAccess(PluginCall call) {
        if (isAudioGranted() && isVideoGranted()) {
            call.resolve(buildPermissionState());
            return;
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            requestPermissionForAliases(new String[] { "audio", "video" }, call, "onMediaPermissionResult");
        } else {
            requestPermissionForAlias("storage", call, "onMediaPermissionResult");
        }
    }

    @PermissionCallback
    private void onMediaPermissionResult(PluginCall call) {
        JSObject ret = buildPermissionState();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            boolean audioDenied = getPermissionState("audio") == PermissionState.DENIED;
            boolean videoDenied = getPermissionState("video") == PermissionState.DENIED;
            if (!isAudioGranted() && audioDenied) ret.put("audio", "denied");
            if (!isVideoGranted() && videoDenied) ret.put("video", "denied");
        } else if (!isAudioGranted() && getPermissionState("storage") == PermissionState.DENIED) {
            ret.put("audio", "denied");
            ret.put("video", "denied");
        }
        call.resolve(ret);
    }

    private String encodeCapacitorFileUrl(String path) {
        if (path == null || path.isEmpty()) return "";
        String base = getBridge().getLocalUrl();
        String[] parts = path.split("/");
        StringBuilder sb = new StringBuilder(base).append("/_capacitor_file_");
        for (int i = 0; i < parts.length; i++) {
            String part = parts[i];
            if (part.isEmpty()) {
                if (i == 0) continue;
            }
            sb.append('/').append(Uri.encode(part));
        }
        return sb.toString();
    }

    private String toContentBridgeUrl(Uri uri) {
        if (uri == null) return "";
        String raw = uri.toString();
        if (raw.startsWith("content://")) {
            return getBridge().getLocalUrl() + "/_capacitor_content_/" + raw.substring("content://".length());
        }
        return "";
    }

    private String getExtensionFromName(String name) {
        if (name == null) return "";
        int idx = name.lastIndexOf('.');
        return idx >= 0 && idx < name.length() - 1
            ? name.substring(idx + 1).toLowerCase(Locale.ROOT)
            : "";
    }

    private String getFolderName(String dataPath) {
        if (dataPath != null && !dataPath.isEmpty()) {
            File parent = new File(dataPath).getParentFile();
            if (parent != null && parent.getName() != null && !parent.getName().isEmpty()) {
                return parent.getName();
            }
        }
        return "Device Media";
    }

    @PluginMethod
    public void scanMedia(PluginCall call) {
        if (!isAudioGranted() && !isVideoGranted()) {
            call.reject("Storage permission not granted", "PERMISSION_DENIED");
            return;
        }

        executor.execute(() -> {
            JSArray tracks = new JSArray();
            JSArray videos = new JSArray();
            ContentResolver resolver = getContext().getContentResolver();

            // 1. Scan ALL Audio Files
            if (isAudioGranted()) {
                String[] audioCols = new String[] {
                    MediaStore.Audio.Media._ID,
                    MediaStore.Audio.Media.TITLE,
                    MediaStore.Audio.Media.ARTIST,
                    MediaStore.Audio.Media.ALBUM,
                    MediaStore.Audio.Media.DURATION,
                    MediaStore.Audio.Media.SIZE,
                    MediaStore.Audio.Media.DISPLAY_NAME,
                    MediaStore.Audio.Media.MIME_TYPE,
                    MediaStore.Audio.Media.DATE_ADDED,
                    MediaStore.Audio.Media.ALBUM_ID,
                    MediaStore.Audio.Media.DATA,
                    MediaStore.Audio.Media.IS_NOTIFICATION,
                    MediaStore.Audio.Media.IS_ALARM,
                    MediaStore.Audio.Media.IS_RINGTONE
                };

                try (Cursor cursor = resolver.query(
                    MediaStore.Audio.Media.EXTERNAL_CONTENT_URI,
                    audioCols,
                    null,
                    null,
                    MediaStore.Audio.Media.DATE_ADDED + " DESC"
                )) {
                    if (cursor != null) {
                        int idCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media._ID);
                        int titleCol = cursor.getColumnIndex(MediaStore.Audio.Media.TITLE);
                        int artistCol = cursor.getColumnIndex(MediaStore.Audio.Media.ARTIST);
                        int albumCol = cursor.getColumnIndex(MediaStore.Audio.Media.ALBUM);
                        int durCol = cursor.getColumnIndex(MediaStore.Audio.Media.DURATION);
                        int sizeCol = cursor.getColumnIndex(MediaStore.Audio.Media.SIZE);
                        int nameCol = cursor.getColumnIndex(MediaStore.Audio.Media.DISPLAY_NAME);
                        int mimeCol = cursor.getColumnIndex(MediaStore.Audio.Media.MIME_TYPE);
                        int dateCol = cursor.getColumnIndex(MediaStore.Audio.Media.DATE_ADDED);
                        int albumIdCol = cursor.getColumnIndex(MediaStore.Audio.Media.ALBUM_ID);
                        int dataCol = cursor.getColumnIndex(MediaStore.Audio.Media.DATA);
                        int notifCol = cursor.getColumnIndex(MediaStore.Audio.Media.IS_NOTIFICATION);
                        int alarmCol = cursor.getColumnIndex(MediaStore.Audio.Media.IS_ALARM);
                        int ringCol = cursor.getColumnIndex(MediaStore.Audio.Media.IS_RINGTONE);

                        while (cursor.moveToNext()) {
                            long size = sizeCol >= 0 ? cursor.getLong(sizeCol) : 0L;
                            long durMs = durCol >= 0 ? cursor.getLong(durCol) : 0L;
                            int isNotif = notifCol >= 0 ? cursor.getInt(notifCol) : 0;
                            int isAlarm = alarmCol >= 0 ? cursor.getInt(alarmCol) : 0;
                            int isRing = ringCol >= 0 ? cursor.getInt(ringCol) : 0;

                            if (size <= 0) continue;
                            if ((isNotif == 1 || isAlarm == 1 || isRing == 1) && durMs < 15000) continue;

                            long id = cursor.getLong(idCol);
                            String fileName = nameCol >= 0 ? cursor.getString(nameCol) : ("track_" + id);
                            if (fileName == null || fileName.isEmpty()) fileName = "track_" + id;
                            String ext = getExtensionFromName(fileName);
                            String dataPath = dataCol >= 0 ? cursor.getString(dataCol) : null;
                            String title = titleCol >= 0 ? cursor.getString(titleCol) : null;
                            String artist = artistCol >= 0 ? cursor.getString(artistCol) : null;
                            String album = albumCol >= 0 ? cursor.getString(albumCol) : null;
                            String mime = mimeCol >= 0 ? cursor.getString(mimeCol) : "audio/*";
                            long dateAddedSec = dateCol >= 0 ? cursor.getLong(dateCol) : 0L;
                            long albumId = albumIdCol >= 0 ? cursor.getLong(albumIdCol) : 0L;

                            if (title == null || title.trim().isEmpty()) {
                                int dot = fileName.lastIndexOf('.');
                                title = dot > 0 ? fileName.substring(0, dot) : fileName;
                            }
                            if (artist == null || artist.trim().isEmpty() || "<unknown>".equalsIgnoreCase(artist.trim())) {
                                artist = "Unknown Artist";
                            }
                            if (album == null || album.trim().isEmpty() || "<unknown>".equalsIgnoreCase(album.trim())) {
                                album = "Single / Unknown Album";
                            }

                            Uri contentUri = ContentUris.withAppendedId(
                                MediaStore.Audio.Media.EXTERNAL_CONTENT_URI, id
                            );
                            String playableUrl = "";
                            if (dataPath != null && !dataPath.isEmpty()) {
                                File f = new File(dataPath);
                                if (f.exists() && f.canRead()) {
                                    playableUrl = encodeCapacitorFileUrl(dataPath);
                                }
                            }
                            if (playableUrl.isEmpty()) {
                                playableUrl = toContentBridgeUrl(contentUri);
                            }

                            JSObject item = new JSObject();
                            item.put("id", String.valueOf(id));
                            item.put("title", title.trim());
                            item.put("artist", artist.trim());
                            item.put("album", album.trim());
                            item.put("duration", durMs / 1000.0);
                            item.put("fileSize", size);
                            item.put("fileName", fileName);
                            item.put("folderPath", getFolderName(dataPath));
                            item.put("dataPath", dataPath != null ? dataPath : "");
                            item.put("extension", ext.isEmpty() ? "audio" : ext);
                            item.put("mimeType", mime != null ? mime : "audio/*");
                            item.put("dateAdded", dateAddedSec > 0 ? dateAddedSec * 1000L : System.currentTimeMillis());
                            item.put("albumId", albumId > 0 ? String.valueOf(albumId) : "");
                            item.put("contentUri", contentUri.toString());
                            item.put("url", playableUrl);
                            tracks.put(item);
                        }
                    }
                } catch (Exception ignored) {
                }
            }

            // 2. Scan ALL Video Files
            if (isVideoGranted()) {
                String[] videoCols = new String[] {
                    MediaStore.Video.Media._ID,
                    MediaStore.Video.Media.TITLE,
                    MediaStore.Video.Media.DURATION,
                    MediaStore.Video.Media.SIZE,
                    MediaStore.Video.Media.DISPLAY_NAME,
                    MediaStore.Video.Media.MIME_TYPE,
                    MediaStore.Video.Media.DATE_ADDED,
                    MediaStore.Video.Media.WIDTH,
                    MediaStore.Video.Media.HEIGHT,
                    MediaStore.Video.Media.DATA
                };

                try (Cursor cursor = resolver.query(
                    MediaStore.Video.Media.EXTERNAL_CONTENT_URI,
                    videoCols,
                    null,
                    null,
                    MediaStore.Video.Media.DATE_ADDED + " DESC"
                )) {
                    if (cursor != null) {
                        int idCol = cursor.getColumnIndexOrThrow(MediaStore.Video.Media._ID);
                        int titleCol = cursor.getColumnIndex(MediaStore.Video.Media.TITLE);
                        int durCol = cursor.getColumnIndex(MediaStore.Video.Media.DURATION);
                        int sizeCol = cursor.getColumnIndex(MediaStore.Video.Media.SIZE);
                        int nameCol = cursor.getColumnIndex(MediaStore.Video.Media.DISPLAY_NAME);
                        int mimeCol = cursor.getColumnIndex(MediaStore.Video.Media.MIME_TYPE);
                        int dateCol = cursor.getColumnIndex(MediaStore.Video.Media.DATE_ADDED);
                        int wCol = cursor.getColumnIndex(MediaStore.Video.Media.WIDTH);
                        int hCol = cursor.getColumnIndex(MediaStore.Video.Media.HEIGHT);
                        int dataCol = cursor.getColumnIndex(MediaStore.Video.Media.DATA);

                        while (cursor.moveToNext()) {
                            long size = sizeCol >= 0 ? cursor.getLong(sizeCol) : 0L;
                            if (size <= 0) continue;

                            long id = cursor.getLong(idCol);
                            String fileName = nameCol >= 0 ? cursor.getString(nameCol) : ("video_" + id);
                            if (fileName == null || fileName.isEmpty()) fileName = "video_" + id;
                            String ext = getExtensionFromName(fileName);
                            String dataPath = dataCol >= 0 ? cursor.getString(dataCol) : null;
                            String title = titleCol >= 0 ? cursor.getString(titleCol) : null;
                            long durMs = durCol >= 0 ? cursor.getLong(durCol) : 0L;
                            String mime = mimeCol >= 0 ? cursor.getString(mimeCol) : "video/*";
                            long dateAddedSec = dateCol >= 0 ? cursor.getLong(dateCol) : 0L;
                            int w = wCol >= 0 ? cursor.getInt(wCol) : 0;
                            int h = hCol >= 0 ? cursor.getInt(hCol) : 0;

                            if (title == null || title.trim().isEmpty()) {
                                int dot = fileName.lastIndexOf('.');
                                title = dot > 0 ? fileName.substring(0, dot) : fileName;
                            }

                            Uri contentUri = ContentUris.withAppendedId(
                                MediaStore.Video.Media.EXTERNAL_CONTENT_URI, id
                            );
                            String playableUrl = "";
                            if (dataPath != null && !dataPath.isEmpty()) {
                                File f = new File(dataPath);
                                if (f.exists() && f.canRead()) {
                                    playableUrl = encodeCapacitorFileUrl(dataPath);
                                }
                            }
                            if (playableUrl.isEmpty()) {
                                playableUrl = toContentBridgeUrl(contentUri);
                            }

                            JSObject item = new JSObject();
                            item.put("id", String.valueOf(id));
                            item.put("title", title.trim());
                            item.put("fileName", fileName);
                            item.put("folderPath", getFolderName(dataPath));
                            item.put("dataPath", dataPath != null ? dataPath : "");
                            item.put("extension", ext.isEmpty() ? "video" : ext);
                            item.put("mimeType", mime != null ? mime : "video/*");
                            item.put("fileSize", size);
                            item.put("duration", durMs / 1000.0);
                            item.put("width", w);
                            item.put("height", h);
                            item.put("dateAdded", dateAddedSec > 0 ? dateAddedSec * 1000L : System.currentTimeMillis());
                            item.put("contentUri", contentUri.toString());
                            item.put("url", playableUrl);
                            videos.put(item);
                        }
                    }
                } catch (Exception ignored) {
                }
            }

            JSObject result = new JSObject();
            result.put("tracks", tracks);
            result.put("videos", videos);
            call.resolve(result);
        });
    }

    /**
     * Strict Authentic Artwork Resolution (fixes random/shared album art bug!):
     * Priority 1: File's own embedded artwork (MediaMetadataRetriever.getEmbeddedPicture).
     * Priority 2: Dedicated album cover image inside a NON-generic album folder (cover.jpg, folder.jpg...).
     * Priority 3: MediaStore albumart URI ONLY if the file belongs to a REAL non-generic album name.
     * Fallback: Returns empty dataUrl so UI renders the unified Aura default artwork.
     */
    @PluginMethod
    public void getThumbnail(PluginCall call) {
        String id = call.getString("id", "");
        String type = call.getString("type", "audio");
        String albumId = call.getString("albumId", "");
        String albumName = call.getString("albumName", "");
        String dataPath = call.getString("dataPath", "");
        String contentUriStr = call.getString("contentUri", "");

        if (id == null || id.isEmpty()) {
            call.resolve(new JSObject().put("dataUrl", ""));
            return;
        }

        executor.execute(() -> {
            Bitmap bmp = null;
            ContentResolver resolver = getContext().getContentResolver();
            try {
                Uri uri = !contentUriStr.isEmpty()
                    ? Uri.parse(contentUriStr)
                    : ContentUris.withAppendedId(
                        "video".equals(type)
                            ? MediaStore.Video.Media.EXTERNAL_CONTENT_URI
                            : MediaStore.Audio.Media.EXTERNAL_CONTENT_URI,
                        Long.parseLong(id)
                    );

                if ("video".equals(type)) {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                        try {
                            bmp = resolver.loadThumbnail(uri, new Size(256, 256), null);
                        } catch (Exception ignored) {}
                    }
                    if (bmp == null) {
                        MediaMetadataRetriever mmr = new MediaMetadataRetriever();
                        try {
                            mmr.setDataSource(getContext(), uri);
                            bmp = mmr.getFrameAtTime(1_000_000L, MediaMetadataRetriever.OPTION_CLOSEST_SYNC);
                        } catch (Exception ignored) {
                        } finally {
                            try { mmr.release(); } catch (Exception ignored) {}
                        }
                    }
                } else {
                    // Priority 1: Embedded artwork directly inside THIS exact audio file (ID3 / FLAC / M4A / OGG)
                    MediaMetadataRetriever mmr = new MediaMetadataRetriever();
                    try {
                        mmr.setDataSource(getContext(), uri);
                        byte[] pic = mmr.getEmbeddedPicture();
                        if (pic != null && pic.length > 0) {
                            bmp = BitmapFactory.decodeByteArray(pic, 0, pic.length);
                        }
                    } catch (Exception ignored) {
                        if (dataPath != null && !dataPath.isEmpty()) {
                            try {
                                mmr.setDataSource(dataPath);
                                byte[] pic = mmr.getEmbeddedPicture();
                                if (pic != null && pic.length > 0) {
                                    bmp = BitmapFactory.decodeByteArray(pic, 0, pic.length);
                                }
                            } catch (Exception ignored2) {}
                        }
                    } finally {
                        try { mmr.release(); } catch (Exception ignored) {}
                    }

                    // Priority 2: Folder cover ONLY if inside a dedicated non-generic album folder
                    if (bmp == null && dataPath != null && !dataPath.isEmpty()) {
                        try {
                            File parent = new File(dataPath).getParentFile();
                            if (parent != null && !isGenericName(parent.getName())) {
                                for (String fn : COVER_FILENAMES) {
                                    File candidate = new File(parent, fn);
                                    if (candidate.exists() && candidate.isFile() && candidate.canRead()) {
                                        bmp = BitmapFactory.decodeFile(candidate.getAbsolutePath());
                                        if (bmp != null) break;
                                    }
                                }
                            }
                        } catch (Exception ignored) {}
                    }

                    // Priority 3: MediaStore albumart ONLY for genuine non-generic album names
                    if (bmp == null && albumId != null && !albumId.isEmpty() && !isGenericName(albumName)) {
                        try {
                            Uri artUri = ContentUris.withAppendedId(
                                Uri.parse("content://media/external/audio/albumart"),
                                Long.parseLong(albumId)
                            );
                            try (InputStream is = resolver.openInputStream(artUri)) {
                                if (is != null) {
                                    bmp = BitmapFactory.decodeStream(is);
                                }
                            }
                        } catch (Exception ignored) {}
                    }
                }

                if (bmp != null) {
                    int w = bmp.getWidth();
                    int h = bmp.getHeight();
                    int maxDim = 256;
                    if (w > maxDim || h > maxDim) {
                        float scale = (float) maxDim / Math.max(w, h);
                        bmp = Bitmap.createScaledBitmap(
                            bmp,
                            Math.max(1, Math.round(w * scale)),
                            Math.max(1, Math.round(h * scale)),
                            true
                        );
                    }
                    ByteArrayOutputStream baos = new ByteArrayOutputStream();
                    bmp.compress(Bitmap.CompressFormat.JPEG, 78, baos);
                    String b64 = Base64.encodeToString(baos.toByteArray(), Base64.NO_WRAP);
                    call.resolve(new JSObject().put("dataUrl", "data:image/jpeg;base64," + b64));
                    return;
                }
            } catch (Exception ignored) {}
            call.resolve(new JSObject().put("dataUrl", ""));
        });
    }

    /**
     * Delete an audio or video file permanently from Android device storage.
     * - Android 11+ (API 30+): uses MediaStore.createDeleteRequest() system consent prompt.
     * - Android 10 (API 29): catches RecoverableSecurityException and launches system prompt.
     * - Android <= 9 (API <= 28): requests WRITE_EXTERNAL_STORAGE if missing, then deletes.
     */
    @PluginMethod
    public void deleteMedia(PluginCall call) {
        String id = call.getString("id", "");
        String type = call.getString("type", "audio");
        String contentUriStr = call.getString("contentUri", "");
        String dataPath = call.getString("dataPath", "");

        if (id == null || id.isEmpty()) {
            call.reject("Missing media ID");
            return;
        }

        Uri uri = !contentUriStr.isEmpty()
            ? Uri.parse(contentUriStr)
            : ContentUris.withAppendedId(
                "video".equals(type)
                    ? MediaStore.Video.Media.EXTERNAL_CONTENT_URI
                    : MediaStore.Audio.Media.EXTERNAL_CONTENT_URI,
                Long.parseLong(id)
            );

        ContentResolver resolver = getContext().getContentResolver();

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            try {
                PendingIntent pi = MediaStore.createDeleteRequest(resolver, Collections.singletonList(uri));
                getActivity().runOnUiThread(() -> {
                    try {
                        bridge.getActivity().startIntentSenderForResult(
                            pi.getIntentSender(),
                            DELETE_REQUEST_CODE,
                            null, 0, 0, 0
                        );
                        pendingDeleteCall = call;
                        call.setKeepAlive(true);
                    } catch (Exception e) {
                        call.resolve(new JSObject().put("deleted", false).put("error", e.getMessage()));
                    }
                });
            } catch (Exception e) {
                call.resolve(new JSObject().put("deleted", false).put("error", e.getMessage()));
            }
            return;
        }

        if (Build.VERSION.SDK_INT == Build.VERSION_CODES.Q) {
            try {
                int rows = resolver.delete(uri, null, null);
                call.resolve(new JSObject().put("deleted", rows > 0));
            } catch (RecoverableSecurityException rse) {
                try {
                    getActivity().runOnUiThread(() -> {
                        try {
                            bridge.getActivity().startIntentSenderForResult(
                                rse.getUserAction().getActionIntent().getIntentSender(),
                                DELETE_REQUEST_CODE,
                                null, 0, 0, 0
                            );
                            pendingDeleteCall = call;
                            pendingDeleteUri = uri;
                            call.setKeepAlive(true);
                        } catch (Exception ex) {
                            call.resolve(new JSObject().put("deleted", false).put("error", ex.getMessage()));
                        }
                    });
                } catch (Exception ex) {
                    call.resolve(new JSObject().put("deleted", false).put("error", ex.getMessage()));
                }
            } catch (Exception e) {
                call.resolve(new JSObject().put("deleted", false).put("error", e.getMessage()));
            }
            return;
        }

        // Android 9 and below: require WRITE_EXTERNAL_STORAGE
        if (ContextCompat.checkSelfPermission(getContext(), Manifest.permission.WRITE_EXTERNAL_STORAGE)
                != PackageManager.PERMISSION_GRANTED) {
            requestPermissionForAlias("writeStorage", call, "onWritePermissionForDelete");
            return;
        }

        performLegacyDelete(call, resolver, uri, dataPath);
    }

    private static final int DELETE_REQUEST_CODE = 42091;
    private PluginCall pendingDeleteCall = null;
    private Uri pendingDeleteUri = null;

    @PermissionCallback
    private void onWritePermissionForDelete(PluginCall call) {
        if (ContextCompat.checkSelfPermission(getContext(), Manifest.permission.WRITE_EXTERNAL_STORAGE)
                != PackageManager.PERMISSION_GRANTED) {
            call.resolve(new JSObject().put("deleted", false).put("needsPermission", true));
            return;
        }
        String id = call.getString("id", "");
        String type = call.getString("type", "audio");
        String contentUriStr = call.getString("contentUri", "");
        String dataPath = call.getString("dataPath", "");
        Uri uri = !contentUriStr.isEmpty()
            ? Uri.parse(contentUriStr)
            : ContentUris.withAppendedId(
                "video".equals(type)
                    ? MediaStore.Video.Media.EXTERNAL_CONTENT_URI
                    : MediaStore.Audio.Media.EXTERNAL_CONTENT_URI,
                Long.parseLong(id)
            );
        performLegacyDelete(call, getContext().getContentResolver(), uri, dataPath);
    }

    private void performLegacyDelete(PluginCall call, ContentResolver resolver, Uri uri, String dataPath) {
        try {
            int rows = resolver.delete(uri, null, null);
            boolean fileDeleted = false;
            if (dataPath != null && !dataPath.isEmpty()) {
                File f = new File(dataPath);
                if (f.exists()) fileDeleted = f.delete();
            }
            call.resolve(new JSObject().put("deleted", rows > 0 || fileDeleted));
        } catch (Exception e) {
            call.resolve(new JSObject().put("deleted", false).put("error", e.getMessage()));
        }
    }

    @Override
    protected void handleOnActivityResult(int requestCode, int resultCode, Intent data) {
        super.handleOnActivityResult(requestCode, resultCode, data);
        if (requestCode == DELETE_REQUEST_CODE && pendingDeleteCall != null) {
            PluginCall call = pendingDeleteCall;
            Uri retryUri = pendingDeleteUri;
            pendingDeleteCall = null;
            pendingDeleteUri = null;
            if (resultCode == Activity.RESULT_OK) {
                if (retryUri != null && Build.VERSION.SDK_INT == Build.VERSION_CODES.Q) {
                    try {
                        getContext().getContentResolver().delete(retryUri, null, null);
                    } catch (Exception ignored) {}
                }
                call.resolve(new JSObject().put("deleted", true));
            } else {
                call.resolve(new JSObject().put("deleted", false).put("cancelled", true));
            }
            call.setKeepAlive(false);
        }
    }

    @PluginMethod
    public void openAppSettings(PluginCall call) {
        try {
            Intent intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
            Uri uri = Uri.fromParts("package", getContext().getPackageName(), null);
            intent.setData(uri);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            call.reject("Could not open app settings");
        }
    }

    @PluginMethod
    public void minimizeApp(PluginCall call) {
        if (getActivity() != null) {
            getActivity().runOnUiThread(() -> getActivity().moveTaskToBack(true));
        }
        call.resolve();
    }

    /**
     * Sync active track metadata, progress, playing/favorite status & artwork
     * to AuraMediaService (Lock Screen MediaSession, Notification, Quick Settings Tile & Widget).
     */
    @PluginMethod
    public void syncPlaybackState(PluginCall call) {
        try {
            AuraPlaybackState st = AuraPlaybackState.get(getContext());
            st.currentTrackId = call.getString("id", st.currentTrackId);
            st.title = call.getString("title", st.title);
            st.artist = call.getString("artist", st.artist);
            st.album = call.getString("album", st.album);
            st.contentUri = call.getString("contentUri", st.contentUri);
            st.dataPath = call.getString("dataPath", st.dataPath);
            st.durationMs = Math.round(call.getDouble("duration", 0.0) * 1000.0);
            st.positionMs = Math.round(call.getDouble("position", 0.0) * 1000.0);
            st.isPlaying = Boolean.TRUE.equals(call.getBoolean("isPlaying", false));
            st.isFavorite = Boolean.TRUE.equals(call.getBoolean("favorite", false));

            String plName = call.getString("playlistName", "");
            if (plName != null && !plName.isEmpty()) {
                st.activePlaylistName = plName;
            }

            String artDataUrl = call.getString("artwork", null);
            if (artDataUrl != null) {
                if (artDataUrl.startsWith("data:image") && artDataUrl.contains(",")) {
                    try {
                        String b64 = artDataUrl.substring(artDataUrl.indexOf(',') + 1);
                        byte[] bytes = Base64.decode(b64, Base64.DEFAULT);
                        st.saveArtwork(getContext(), bytes);
                    } catch (Exception ignored) {
                        st.saveArtwork(getContext(), null);
                    }
                } else if (artDataUrl.isEmpty()) {
                    st.saveArtwork(getContext(), null);
                }
            }

            st.saveState(getContext());

            Intent svc = new Intent(getContext(), AuraMediaService.class)
                .setAction(AuraMediaService.ACTION_SYNC);
            if (st.isPlaying && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                getContext().startForegroundService(svc);
            } else {
                getContext().startService(svc);
            }
            call.resolve();
        } catch (Exception e) {
            call.resolve();
        }
    }

    /**
     * Sync playlists & track lookup map so Home Screen Widget & Lock Screen can browse/switch
     * playlists and skip tracks immediately even when the WebView is closed.
     */
    @PluginMethod
    public void syncLibrary(PluginCall call) {
        try {
            String playlistsJson = call.getString("playlistsJson", "[]");
            String tracksJson = call.getString("tracksJson", "{}");
            AuraPlaybackState.get(getContext()).saveLibrary(getContext(), playlistsJson, tracksJson);
            AuraWidgetProvider.updateAll(getContext());
            call.resolve();
        } catch (Exception e) {
            call.resolve();
        }
    }

    /**
     * Primary Native Background Playback APIs (decoupled from Activity/WebView lifecycle).
     * Audio keeps playing even when user swipes Aura away from Recents on POCO F6 / HyperOS!
     */
    @PluginMethod
    public void playNativeTrack(PluginCall call) {
        try {
            AuraPlaybackState st = AuraPlaybackState.get(getContext());
            st.currentTrackId = call.getString("id", st.currentTrackId);
            st.title = call.getString("title", st.title);
            st.artist = call.getString("artist", st.artist);
            st.album = call.getString("album", st.album);
            st.contentUri = call.getString("contentUri", "");
            st.dataPath = call.getString("dataPath", "");
            st.durationMs = Math.round(call.getDouble("duration", 0.0) * 1000.0);
            st.isFavorite = Boolean.TRUE.equals(call.getBoolean("favorite", false));

            String artDataUrl = call.getString("artwork", null);
            if (artDataUrl != null) {
                if (artDataUrl.startsWith("data:image") && artDataUrl.contains(",")) {
                    try {
                        byte[] bytes = Base64.decode(artDataUrl.substring(artDataUrl.indexOf(',') + 1), Base64.DEFAULT);
                        st.saveArtwork(getContext(), bytes);
                    } catch (Exception ignored) {
                        st.saveArtwork(getContext(), null);
                    }
                } else if (artDataUrl.isEmpty()) {
                    st.saveArtwork(getContext(), null);
                }
            }
            st.saveState(getContext());

            long startPosMs = Math.round(call.getDouble("startPosition", 0.0) * 1000.0);
            boolean autoPlay = Boolean.TRUE.equals(call.getBoolean("autoPlay", true));

            Intent svc = new Intent(getContext(), AuraMediaService.class)
                .setAction(AuraMediaService.ACTION_PLAY_TRACK)
                .putExtra("startPosMs", startPosMs)
                .putExtra("autoPlay", autoPlay);
            if (autoPlay && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                getContext().startForegroundService(svc);
            } else {
                getContext().startService(svc);
            }
            call.resolve(new JSObject().put("ok", true));
        } catch (Exception e) {
            call.resolve(new JSObject().put("ok", false));
        }
    }

    @PluginMethod
    public void pauseNative(PluginCall call) {
        Intent svc = new Intent(getContext(), AuraMediaService.class)
            .setAction(AuraMediaService.ACTION_PAUSE);
        getContext().startService(svc);
        call.resolve();
    }

    @PluginMethod
    public void resumeNative(PluginCall call) {
        Intent svc = new Intent(getContext(), AuraMediaService.class)
            .setAction(AuraMediaService.ACTION_PLAY);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            getContext().startForegroundService(svc);
        } else {
            getContext().startService(svc);
        }
        call.resolve();
    }

    @PluginMethod
    public void seekNative(PluginCall call) {
        long posMs = Math.round(call.getDouble("position", 0.0) * 1000.0);
        Intent svc = new Intent(getContext(), AuraMediaService.class)
            .setAction(AuraMediaService.ACTION_SEEK)
            .putExtra("posMs", posMs);
        getContext().startService(svc);
        call.resolve();
    }

    @PluginMethod
    public void setNativeSpeed(PluginCall call) {
        float speed = call.getFloat("speed", 1.0f);
        Intent svc = new Intent(getContext(), AuraMediaService.class)
            .setAction(AuraMediaService.ACTION_SPEED)
            .putExtra("speed", speed);
        getContext().startService(svc);
        call.resolve();
    }

    @PluginMethod
    public void setNativeVolume(PluginCall call) {
        float vol = call.getFloat("volume", 1.0f);
        Intent svc = new Intent(getContext(), AuraMediaService.class)
            .setAction(AuraMediaService.ACTION_VOLUME)
            .putExtra("volume", vol);
        getContext().startService(svc);
        call.resolve();
    }

    @PluginMethod
    public void getNativePlaybackState(PluginCall call) {
        AuraPlaybackState st = AuraPlaybackState.get(getContext());
        AuraMediaService svc = AuraMediaService.getInstance();
        boolean playing = svc != null ? svc.isActuallyPlaying() : false;
        long posMs = svc != null ? svc.getActualPositionMs() : st.positionMs;
        long durMs = svc != null ? svc.getActualDurationMs() : st.durationMs;

        JSObject ret = new JSObject();
        ret.put("id", st.currentTrackId);
        ret.put("isPlaying", playing);
        ret.put("position", posMs / 1000.0);
        ret.put("duration", durMs / 1000.0);
        ret.put("favorite", st.isFavorite);
        ret.put("serviceActive", svc != null);
        call.resolve(ret);
    }
}
