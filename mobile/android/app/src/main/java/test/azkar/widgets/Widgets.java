package test.azkar.widgets;

import android.app.*;
import android.appwidget.*;
import android.content.*;
import android.content.res.Configuration;
import android.graphics.Color;
import android.os.*;
import android.view.View;
import android.widget.RemoteViews;
import java.util.*;
import org.json.*;

public abstract class Widgets extends AppWidgetProvider {
    static final Map<String,Class<? extends Widgets>> types = new LinkedHashMap<>();
    static {
        types.put("prayer",Prayer.class);
        types.put("timer",Timer.class);
        types.put("morning",Morning.class);
        types.put("evening",Evening.class);
        types.put("zikr",Zikr.class);
        types.put("verse",Verse.class);
        types.put("reading",Reading.class);
    }
    public static final class Prayer extends Widgets {}
    public static final class Timer extends Widgets {}
    public static final class Morning extends Widgets {}
    public static final class Evening extends Widgets {}
    public static final class Zikr extends Widgets {}
    public static final class Verse extends Widgets {}
    public static final class Reading extends Widgets {}

    @Override public void onReceive(Context c,Intent intent) {
        super.onReceive(c,intent);
        refresh(c);
    }

    static synchronized void refresh(Context c) {
        JSONObject data;
        try {data = new JSONObject(c.getSharedPreferences("widgets",0).getString("data","{}"));}
        catch(JSONException e) {data = new JSONObject();}
        AppWidgetManager manager = AppWidgetManager.getInstance(c);
        long now = System.currentTimeMillis();
        long next = Long.MAX_VALUE;
        JSONObject event = null;
        JSONArray list = data.optJSONArray("events");
        for(int i=0;list!=null && i<list.length();i++) {
            JSONObject item=list.optJSONObject(i);
            if(item!=null && item.optLong("at")>now) {event=item;break;}
        }
        Scene scene=new Scene();
        for(String kind:types.keySet()) {
            ComponentName provider = new ComponentName(c,types.get(kind));
            for(int id:manager.getAppWidgetIds(provider)) {
                Bundle options=manager.getAppWidgetOptions(id);
                boolean lock=options.getInt(AppWidgetManager.OPTION_APPWIDGET_HOST_CATEGORY)
                    !=AppWidgetProviderInfo.WIDGET_CATEGORY_HOME_SCREEN;
                boolean wide=options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH)>=240;
                boolean dark=(c.getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK)
                    ==Configuration.UI_MODE_NIGHT_YES;
                JSONObject themes=data.optJSONObject("themes");
                String theme=themes==null?"auto":themes.optString(kind,"auto");
                if(!"auto".equals(theme))dark="dark".equals(theme);
                RemoteViews v=new RemoteViews(c.getPackageName(),R.layout.widget);
                int width=options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH,155);
                int height=options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT,150);
                v.setImageViewBitmap(R.id.scene,scene.render(c,data.optJSONObject("art"),kind,dark,width,height));
                v.setViewVisibility(R.id.brand,height<145?View.GONE:View.VISIBLE);
                int ink=Color.parseColor(dark?"#edf7ff":"#10335e");
                for(int view:new int[]{R.id.brand,R.id.title,R.id.value,R.id.detail,R.id.timer}) v.setTextColor(view,ink);
                AppWidgetProviderInfo info=manager.getAppWidgetInfo(id);
                if(info==null) continue;
                String title=info.loadLabel(c.getPackageManager()).toString();
                v.setTextViewText(R.id.title,height<145?"☾ "+title:title);
                String value="AZKAR", detail="Открыть приложение";
                boolean timer=false, bar=false;
                if(kind.equals("prayer") || kind.equals("timer")) {
                    if(event!=null) {
                        next=Math.min(next,event.optLong("at"));
                        value=event.optString("time");
                        detail=event.optString("label");
                        if(kind.equals("timer")) {
                            timer=true;
                            detail+=" · "+value;
                            v.setChronometerCountDown(R.id.timer,true);
                            v.setChronometer(R.id.timer,SystemClock.elapsedRealtime()+event.optLong("at")-now,null,true);
                        }
                    } else detail="Проверь расписание";
                } else if(kind.equals("verse")) {
                    if(wide && !lock && options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT)>=140 && data.has("verse")) {
                        value=data.optString("verse");
                        detail=data.optString("source");
                    } else {value="Аль-Бакара";detail="Аят 152";}
                } else {
                    JSONObject counts=data.optJSONObject("counts");
                    JSONObject count=counts==null?null:counts.optJSONObject(kind);
                    boolean reading=kind.equals("reading");
                    long end=data.optLong("dayEnd");
                    if(!reading && end>now)next=Math.min(next,end);
                    if(count!=null && (reading || end>now) && (!lock || data.optBoolean("reveal")) && count.optInt("max")>0) {
                        value=count.optInt("value")+" / "+count.optInt("max");
                        detail=reading?"страниц":kind.equals("zikr")?"повторений":"прочитано";
                        bar=!lock;
                        v.setProgressBar(R.id.bar,count.optInt("max"),count.optInt("value"),false);
                    }
                }
                if(height<115)bar=false;
                v.setViewVisibility(R.id.bar,bar?View.VISIBLE:View.GONE);
                v.setViewVisibility(R.id.timer,timer?View.VISIBLE:View.GONE);
                v.setViewVisibility(R.id.value,timer?View.GONE:View.VISIBLE);
                v.setTextViewText(R.id.value,value);
                v.setTextViewText(R.id.detail,detail);
                Intent open=new Intent(c,MainActivity.class).putExtra("kind",kind)
                    .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP);
                v.setOnClickPendingIntent(R.id.card,PendingIntent.getActivity(c,id,open,
                    PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT));
                manager.updateAppWidget(id,v);
            }
        }
        PrayerNotice.reconcile(c,event);
        AlarmManager alarms=c.getSystemService(AlarmManager.class);
        PendingIntent tick=PendingIntent.getBroadcast(c,0,new Intent(c,Prayer.class).setAction("test.azkar.TICK"),
            PendingIntent.FLAG_IMMUTABLE);
        if(next==Long.MAX_VALUE)alarms.cancel(tick);
        else alarms.setAndAllowWhileIdle(AlarmManager.RTC,next,tick);
    }
}
