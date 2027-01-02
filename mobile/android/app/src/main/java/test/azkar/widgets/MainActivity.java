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
    private Uri studio;
    private void readRoute(Intent i) {
        pending=i.getStringExtra("kind");
        Uri u=i.getData();
        studio=u!=null && u.isHierarchical() && "azkartest".equals(u.getScheme()) &&
            "studio".equals(u.getHost()) && Widgets.types.containsKey(u.getLastPathSegment())?u:null;
    }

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
        readRoute(getIntent());
        web.loadUrl(ORIGIN+"/index.html");
    }
    private static boolean local(Uri u) {
        return "https".equals(u.getScheme()) && "appassets.androidplatform.net".equals(u.getAuthority())
            && u.getPath()!=null && u.getPath().matches("/(index.html|(icons|assets/immutable)/[A-Za-z0-9._-]+)");
    }
    private void route() {
        if (ready && studio!=null) {
            // Only allow preset names. No data or commands from the link are executed.
            JSONArray args=new JSONArray().put(studio.getLastPathSegment());
            for(String key:new String[]{"place","art","theme"}){
                String v=studio.getQueryParameter(key);
                args.put(v!=null && v.matches("[a-z]{1,12}")?v:"");
            }
            web.evaluateJavascript("window.openWidgetStudio(..."+args+")",null);
            studio=null;pending=null;
        } else if (ready && Widgets.types.containsKey(pending)) {
            web.evaluateJavascript("window.openAzkarWidget("+JSONObject.quote(pending)+")",null);
            pending=null;
        }
    }
    @Override protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        readRoute(i);
        route();
    }
    @Override protected void onDestroy() {
        web.removeJavascriptInterface("AzkarWidgets");
        web.destroy();
        super.onDestroy();
    }
    private String status(String message) {
        JSONArray installed=new JSONArray();
        AppWidgetManager manager=AppWidgetManager.getInstance(this);
        for(String kind:Widgets.types.keySet()){
            ComponentName provider=new ComponentName(this,Widgets.types.get(kind));
            for(int id:manager.getAppWidgetIds(provider)) {
                int host=manager.getAppWidgetOptions(id).getInt(AppWidgetManager.OPTION_APPWIDGET_HOST_CATEGORY);
                if(host==AppWidgetProviderInfo.WIDGET_CATEGORY_HOME_SCREEN)installed.put(kind+":home");
                if(host==AppWidgetProviderInfo.WIDGET_CATEGORY_KEYGUARD)installed.put(kind+":lock");
            }
        }
        try {
            return new JSONObject().put("installed",installed).put("running",PrayerNotice.active(this))
                .put("message",message).toString();
        } catch(JSONException e){return "{}";}
    }
    private void showStatus(String message) {
        web.postDelayed(()->{
            if(!isDestroyed())web.evaluateJavascript("window.azkarWidgetStatus("+status(message)+")",null);
        },350);
    }
    @Override public void onRequestPermissionsResult(int code,String[] permissions,int[] results){
        super.onRequestPermissionsResult(code,permissions,results);
        if(code==719)showStatus(results.length>0&&results[0]==0?PrayerNotice.start(this):"Доступ к уведомлениям не разрешён.");
    }
    @Override protected void onResume(){
        super.onResume();
        if(ready)showStatus("");
    }
    private final class Bridge {
        @JavascriptInterface public String widgetStatus(){return status("");}
        @JavascriptInterface public void lockTimer(boolean start) {
            runOnUiThread(()->{
                if(!start){PrayerNotice.stop(MainActivity.this);showStatus("Таймер остановлен.");return;}
                String permission=android.Manifest.permission.POST_NOTIFICATIONS;
                if(android.os.Build.VERSION.SDK_INT>=33 && checkSelfPermission(permission)!=0){
                    requestPermissions(new String[]{permission},719);
                    return;
                }
                showStatus(PrayerNotice.start(MainActivity.this));
            });
        }
        @JavascriptInterface public boolean canPin() {
            return AppWidgetManager.getInstance(MainActivity.this).isRequestPinAppWidgetSupported();
        }
        @JavascriptInterface public boolean pin(String kind) {
            if (!canPin() || !Widgets.types.containsKey(kind)) return false;
            try {
                int layout=switch(kind) {
                    case "prayer" -> R.layout.preview_prayer;
                    case "timer" -> R.layout.preview_timer;
                    case "morning" -> R.layout.preview_morning;
                    case "evening" -> R.layout.preview_evening;
                    case "zikr" -> R.layout.preview_zikr;
                    case "verse" -> R.layout.preview_verse;
                    case "reading" -> R.layout.preview_reading;
                    default -> R.layout.widget;
                };
                Bundle extras=new Bundle();
                extras.putParcelable(AppWidgetManager.EXTRA_APPWIDGET_PREVIEW,new android.widget.RemoteViews(getPackageName(),layout));
                return AppWidgetManager.getInstance(MainActivity.this).requestPinAppWidget(
                    new ComponentName(MainActivity.this,Widgets.types.get(kind)),extras,null);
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
