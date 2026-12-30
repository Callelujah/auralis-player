package com.mohannadgamal.aura;

import android.content.Intent;
import android.os.Build;
import android.service.quicksettings.Tile;
import android.service.quicksettings.TileService;
import androidx.annotation.RequiresApi;

/**
 * Quick Settings Tile so users can launch/toggle Aura straight from the lock screen / shade.
 */
@RequiresApi(api = Build.VERSION_CODES.N)
public class AuraTileService extends TileService {
    @Override
    public void onStartListening() {
        super.onStartListening();
        Tile tile = getQsTile();
        if (tile == null) return;
        AuraPlaybackState st = AuraPlaybackState.get(this);
        tile.setLabel(st.title.isEmpty() ? "Aura" : st.title);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            tile.setSubtitle(st.isPlaying ? "Playing" : "Aura Player");
        }
        tile.setState(st.isPlaying ? Tile.STATE_ACTIVE : Tile.STATE_INACTIVE);
        tile.updateTile();
    }

    @Override
    public void onClick() {
        super.onClick();
        Intent svc = new Intent(this, AuraMediaService.class)
            .setAction(AuraMediaService.ACTION_PLAY_PAUSE);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            startForegroundService(svc);
        } else {
            startService(svc);
        }
        onStartListening();
    }
}
