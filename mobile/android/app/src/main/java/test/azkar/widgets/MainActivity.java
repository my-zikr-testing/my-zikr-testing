package test.azkar.widgets;

import android.app.*;
import android.appwidget.*;
import android.content.*;
import android.net.Uri;
import android.os.Bundle;
import android.view.*;
import android.webkit.*;
import java.io.*;
import java.util.*;
import org.json.*;

public final class MainActivity extends Activity {
    private static final String ORIGIN = "https://appassets.androidplatform.net";
    private WebView web;
    private boolean ready;
    private String pending;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        setContentView(web);
        if (android.os.Build.VERSION.SDK_INT >= 35) {
            ((View)web.getParent()).setOnApplyWindowInsetsListener((v, insets) -> {
                android.graphics.Insets bars = insets.getInsets(WindowInsets.Type.systemBars()
                    | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(bars.left,bars.top,bars.right,bars.bottom);
                return insets;
            });
        }
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView w, WebResourceRequest req) {
                return !local(req.getUrl());
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView w, WebResourceRequest req) {
                Uri u = req.getUrl();
                if (!req.isForMainFrame() && "https".equals(u.getScheme()) &&
                    "api.aladhan.com".equals(u.getAuthority())) return null;
                if (local(u)) {
                    String file = u.getPath().substring(1);
                    String ext = file.substring(file.lastIndexOf('.')+1);
                    String mime = MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext);
                    if ("woff2".equals(ext)) mime="font/woff2";
                    try {
                        return new WebResourceResponse(mime,"html".equals(ext)?"utf-8":null,
                            getAssets().open(file));
                    } catch(IOException ignored) {}
                }
                return new WebResourceResponse("text/plain","utf-8",404,"Not found",
                    Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));
            }
            @Override public void onPageFinished(WebView w, String url) {
                ready=true;
                route();
            }
        });
        web.addJavascriptInterface(new Bridge(),"AzkarWidgets");
        pending=getIntent().getStringExtra("kind");
        web.loadUrl(ORIGIN+"/index.html");
    }
    private static boolean local(Uri u) {
        return "https".equals(u.getScheme()) && "appassets.androidplatform.net".equals(u.getAuthority())
            && u.getPath()!=null && u.getPath().matches("/(index.html|(icons|assets/immutable)/[A-Za-z0-9._-]+)");
    }
    private void route() {
        if (ready && Widgets.types.containsKey(pending)) {
            web.evaluateJavascript("window.openAzkarWidget("+JSONObject.quote(pending)+")",null);
            pending=null;
        }
    }
    @Override protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        pending=i.getStringExtra("kind");
        route();
    }
    @Override protected void onDestroy() {
        web.removeJavascriptInterface("AzkarWidgets");
        web.destroy();
        super.onDestroy();
    }
    private final class Bridge {
        @JavascriptInterface public boolean canPin() {
            return AppWidgetManager.getInstance(MainActivity.this).isRequestPinAppWidgetSupported();
        }
        @JavascriptInterface public boolean pin(String kind) {
            if (!canPin() || !Widgets.types.containsKey(kind)) return false;
            try {
                return AppWidgetManager.getInstance(MainActivity.this).requestPinAppWidget(
                    new ComponentName(MainActivity.this,Widgets.types.get(kind)),null,null);
            } catch (IllegalStateException | SecurityException e) {return false;}
        }
        @JavascriptInterface public void sync(String json) {
            if(json.length()>16384) return;
            try { new JSONObject(json); } catch(JSONException e) {return;}
            getSharedPreferences("widgets",0).edit().putString("data",json).apply();
            Widgets.refresh(MainActivity.this);
        }
    }
}
