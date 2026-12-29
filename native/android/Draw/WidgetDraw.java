package PACKAGE;

import android.app.Activity;
import android.content.Context;
import android.content.res.Configuration;
import android.graphics.Bitmap;
import android.os.Bundle;
import android.util.Log;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;

/** Only in the copies made by native/android/draw.mjs: draws in files/draw what assets/draw.json asks for. */
@android.annotation.SuppressLint("NewApi") // only for the emulator of draw.mjs
public class WidgetDraw extends Activity {
    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        new Thread(() -> {
            File to = new File(getFilesDir(), "draw");
            to.mkdirs();
            try {
                JSONArray all = new JSONObject(read("draw.json")).getJSONArray("all");
                for (int i = 0; i < all.length(); i++) {
                    JSONObject o = all.getJSONObject(i), answer = new JSONObject(read(o.getString("answer")));
                    Configuration f = new Configuration(getResources().getConfiguration());
                    f.fontScale = (float) o.optDouble("font", 1);
                    Context c = createConfigurationContext(f);
                    long t = System.nanoTime();
                    WidgetFace face = new WidgetFace(c, WidgetFacts.KINDS[o.getInt("kind")], WidgetData.frame(answer, System.currentTimeMillis()), answer.optJSONObject("pictures"),
                            (float) o.getDouble("w"), (float) o.getDouble("h"), (float) o.getDouble("density"), o.getBoolean("night"));
                    String name = o.getString("name");
                    Log.i("WidgetDraw", name + " " + (System.nanoTime() - t) / 1000000 + " ms, " + face.taps.size() + " taps: " + face.says());
                    try (FileOutputStream out = new FileOutputStream(new File(to, name))) {
                        face.image.compress(name.endsWith(".webp") ? Bitmap.CompressFormat.WEBP_LOSSLESS : Bitmap.CompressFormat.PNG, 100, out);
                    }
                }
                new File(to, "done").createNewFile();
            } catch (Exception e) { Log.e("WidgetDraw", "failed", e); }
            runOnUiThread(this::finish);
        }).start();
    }

    private String read(String asset) throws Exception {
        try (InputStream in = getAssets().open(asset)) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] b = new byte[8192];
            for (int n; (n = in.read(b)) > 0; ) out.write(b, 0, n);
            return out.toString("UTF-8");
        }
    }
}
