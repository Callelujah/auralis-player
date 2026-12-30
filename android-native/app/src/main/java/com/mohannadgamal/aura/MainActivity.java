package com.mohannadgamal.aura;

import android.os.Bundle;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Register Aura's native MediaStore & permissions plugin
        registerPlugin(AuraMediaPlugin.class);
        super.onCreate(savedInstanceState);
        AuraMediaService.activityRef = new java.lang.ref.WeakReference<>(this);

        // Route Android hardware/gesture Back press into Aura's navigation stack first.
        // Only minimize (keep music playing) when already on Home root with nothing open.
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (getBridge() != null && getBridge().getWebView() != null) {
                    getBridge().getWebView().evaluateJavascript(
                        "(function(){ try { return typeof window.__auraHandleBack === 'function' ? Boolean(window.__auraHandleBack()) : false; } catch(e){ return false; } })()",
                        result -> {
                            if (!"true".equals(result)) {
                                moveTaskToBack(true);
                            }
                        }
                    );
                } else {
                    moveTaskToBack(true);
                }
            }
        });
    }

    @Override
    public void onResume() {
        super.onResume();
        AuraMediaService.activityRef = new java.lang.ref.WeakReference<>(this);
    }
}
