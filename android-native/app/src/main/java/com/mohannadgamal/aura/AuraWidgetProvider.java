package com.mohannadgamal.aura;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.os.Build;
import android.widget.RemoteViews;

/**
 * Interactive 4x2 / 4x3 Home Screen Widget for Aura.
 * Supports direct Prev / Play-Pause / Next / Favorite AND live Playlist browsing & switching
 * right from the Android home screen without opening the app.
 */
public class AuraWidgetProvider extends AppWidgetProvider {

    public static void updateAll(Context ctx) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
        int[] ids = mgr.getAppWidgetIds(new ComponentName(ctx, AuraWidgetProvider.class));
        if (ids != null && ids.length > 0) {
            for (int id : ids) {
                updateSingle(ctx, mgr, id);
            }
        }
    }

    private static PendingIntent serviceAction(Context ctx, String action, int reqCode) {
        Intent i = new Intent(ctx, AuraMediaService.class).setAction(action);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT
            | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            return PendingIntent.getForegroundService(ctx, reqCode, i, flags);
        }
        return PendingIntent.getService(ctx, reqCode, i, flags);
    }

    private static void updateSingle(Context ctx, AppWidgetManager mgr, int appWidgetId) {
        AuraPlaybackState st = AuraPlaybackState.get(ctx);
        RemoteViews rv = new RemoteViews(ctx.getPackageName(), R.layout.aura_widget);

        rv.setTextViewText(R.id.widget_title, st.title);
        rv.setTextViewText(R.id.widget_artist, st.artist);
        rv.setTextViewText(R.id.widget_playlist_name, st.activePlaylistName);

        Bitmap art = st.loadArtworkBitmap(ctx);
        if (art != null) {
            rv.setImageViewBitmap(R.id.widget_art, art);
        }

        int pct = st.durationMs > 0
            ? (int) Math.max(0, Math.min(100, (st.positionMs * 100L) / st.durationMs))
            : 0;
        rv.setProgressBar(R.id.widget_progress, 100, pct, false);

        rv.setImageViewResource(
            R.id.widget_btn_play,
            st.isPlaying ? R.drawable.ic_widget_pause : R.drawable.ic_widget_play
        );
        rv.setImageViewResource(
            R.id.widget_btn_fav,
            st.isFavorite ? R.drawable.ic_widget_heart_filled : R.drawable.ic_widget_heart
        );

        // Open Aura when tapping artwork or title
        Intent openApp = new Intent(ctx, MainActivity.class);
        openApp.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT
            | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0);
        PendingIntent launch = PendingIntent.getActivity(ctx, 200, openApp, flags);
        rv.setOnClickPendingIntent(R.id.widget_art, launch);
        rv.setOnClickPendingIntent(R.id.widget_title, launch);

        // Direct interactive controls
        rv.setOnClickPendingIntent(R.id.widget_btn_prev, serviceAction(ctx, AuraMediaService.ACTION_PREV, 201));
        rv.setOnClickPendingIntent(R.id.widget_btn_play, serviceAction(ctx, AuraMediaService.ACTION_PLAY_PAUSE, 202));
        rv.setOnClickPendingIntent(R.id.widget_btn_next, serviceAction(ctx, AuraMediaService.ACTION_NEXT, 203));
        rv.setOnClickPendingIntent(R.id.widget_btn_fav, serviceAction(ctx, AuraMediaService.ACTION_FAV, 204));
        rv.setOnClickPendingIntent(R.id.widget_btn_pl_prev, serviceAction(ctx, AuraMediaService.ACTION_PREV_PLAYLIST, 205));
        rv.setOnClickPendingIntent(R.id.widget_btn_pl_next, serviceAction(ctx, AuraMediaService.ACTION_NEXT_PLAYLIST, 206));
        rv.setOnClickPendingIntent(R.id.widget_playlist_pill, serviceAction(ctx, AuraMediaService.ACTION_NEXT_PLAYLIST, 207));

        mgr.updateAppWidget(appWidgetId, rv);
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        for (int id : appWidgetIds) {
            updateSingle(context, appWidgetManager, id);
        }
    }
}
