package test.azkar.widgets;

import android.content.Context;
import android.graphics.*;
import java.io.*;
import org.json.JSONObject;

/** Pre-composite once per update so RemoteViews sends a small, rounded bitmap. */
final class Scene {
    private Bitmap atlas, mosque;
    private Bitmap load(Context c, boolean sunset) {
        Bitmap cached = sunset ? mosque : atlas;
        if (cached != null) return cached;
        try (InputStream input=c.getAssets().open("scenes/"+(sunset?"sunset":"day")+".webp")) {
            BitmapFactory.Options opts=new BitmapFactory.Options();
            opts.inSampleSize=2;
            Bitmap image=BitmapFactory.decodeStream(input,null,opts);
            if(sunset)mosque=image;else atlas=image;
            return image;
        } catch(IOException e) {return null;}
    }

    Bitmap render(Context c, JSONObject choices, String kind, boolean dark, int width, int height) {
        String fallback=switch(kind) {
            case "morning","reading" -> "dawn";
            case "evening","timer" -> "moon";
            case "zikr" -> "beads";
            default -> "mosque";
        };
        String art=choices==null?fallback:choices.optString(kind,fallback);
        int w=Math.max(200, Math.min(640,width*2));
        int h=Math.max(184, Math.min(400,height*2));
        Bitmap bitmap=Bitmap.createBitmap(w,h,Bitmap.Config.ARGB_8888);
        Canvas canvas=new Canvas(bitmap);
        Paint paint=new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
        RectF frame=new RectF(0,0,w,h);
        float radius=Math.min(48,Math.min(w,h)*0.16f);
        Path path=new Path();
        path.addRoundRect(frame,radius,radius,Path.Direction.CW);
        canvas.clipPath(path);
        canvas.drawColor(dark?0xff122948:0xffbadfff);
        boolean sunset=art.equals("mosque");
        Bitmap image=art.equals("glass")?null:load(c,sunset);
        if(image!=null) {
            int row=art.equals("beads")?2:art.equals("moon")?1:0;
            int band=sunset?image.getHeight():image.getHeight()/3;
            int right=image.getWidth();
            int sw=Math.min(right,(band-4)*w/h);
            int sh=Math.min(band-4,right*h/w);
            int top=row*band+(band-sh)/2;
            canvas.drawBitmap(image,new Rect(right-sw,top,right,top+sh),frame,paint);
        }
        boolean dense=w<1.6f*h || kind.equals("verse");
        int[] tones=dark ? new int[]{0xfa071936,0xe00a2144,dense?0x990a2144:0x240a2144}
                         : new int[]{0xfaf1f8ff,0xdfeef7ff,dense?0x99eef7ff:0x18eef7ff};
        paint.setShader(new LinearGradient(0,h,w,0,tones,new float[]{0,dense?.68f:.50f,1},Shader.TileMode.CLAMP));
        canvas.drawRoundRect(frame,radius,radius,paint);
        paint.setShader(null);
        paint.setColor(0x66ffffff);
        paint.setStyle(Paint.Style.STROKE);
        paint.setStrokeWidth(3);
        canvas.drawRoundRect(frame,radius,radius,paint);
        return bitmap;
    }
}
