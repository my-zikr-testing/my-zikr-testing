package test.azkar.widgets;

import android.app.*;
import android.content.*;
import org.json.*;

/** One user-initiated countdown. Never restart it after a dismissal or a schedule change. */
final class PrayerNotice {
    static final String CHANNEL="prayer-countdown";
    static final int ID=719;

    static boolean active(Context c){
        for (android.service.notification.StatusBarNotification n:c.getSystemService(NotificationManager.class).getActiveNotifications())
            if(n.getId()==ID)return true;
        return false;
    }

    static void reconcile(Context c,JSONObject event) {
        long end=c.getSharedPreferences("widgets",0).getLong("noticeEnd",0);
        if(end!=0 && (event==null || end!=event.optLong("at")))stop(c);
    }

    static void stop(Context c) {
        c.getSystemService(NotificationManager.class).cancel(ID);
        c.getSharedPreferences("widgets",0).edit().remove("noticeEnd").apply();
    }

    static String start(Context c) {
        NotificationManager manager=c.getSystemService(NotificationManager.class);
        NotificationChannel channel=new NotificationChannel(CHANNEL,"До намаза",NotificationManager.IMPORTANCE_LOW);
        channel.setSound(null,null);
        manager.createNotificationChannel(channel);
        if(!manager.areNotificationsEnabled() || manager.getNotificationChannel(CHANNEL).getImportance()==NotificationManager.IMPORTANCE_NONE)
            return "Разреши уведомления AZKAR в настройках телефона.";
        long now=System.currentTimeMillis();
        try {
            JSONArray events=new JSONObject(c.getSharedPreferences("widgets",0).getString("data","{}")).getJSONArray("events");
            for(int i=0;i<events.length();i++){
                JSONObject event=events.getJSONObject(i);
                long end=event.getLong("at");
                if(end<=now)continue;
                Intent open=new Intent(c,MainActivity.class).putExtra("kind","timer")
                        .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP);
                PendingIntent tap=PendingIntent.getActivity(c,-1,open,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
                Notification notice=new Notification.Builder(c,CHANNEL)
                    .setSmallIcon(R.drawable.ic_moon).setContentTitle("До намаза · "+event.getString("label"))
                    .setContentText("Начало в "+event.getString("time"))
                    .setWhen(end).setShowWhen(true).setUsesChronometer(true).setChronometerCountDown(true)
                    .setOnlyAlertOnce(true).setVisibility(Notification.VISIBILITY_PUBLIC)
                    .setContentIntent(tap).setTimeoutAfter(end-now).build();
                manager.notify(ID,notice);
                c.getSharedPreferences("widgets",0).edit().putLong("noticeEnd",end).apply();
                return "Таймер запущен. Показ на блокировке зависит от настроек уведомлений.";
            }
        } catch(JSONException ignored) {
        } catch(SecurityException denied){return "Нет доступа к уведомлениям.";}
        return "Обнови расписание в разделе «Намаз».";
    }
}
