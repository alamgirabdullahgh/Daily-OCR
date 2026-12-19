package com.dailyruqyah.pdfocr;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Iterator;

// Gemini অনুরোধ অ্যাপের নিজস্ব (নেটিভ) নেটওয়ার্কে পাঠায়, WebView-র fetch ছাড়া — Daily Browser-এর মতো।
// নিরাপত্তা: শুধু Gemini API ঠিকানা।
@CapacitorPlugin(name = "NativeHttp")
public class NativeHttpPlugin extends Plugin {
    @PluginMethod
    public void post(final PluginCall call) {
        final String url = call.getString("url");
        final String body = call.getString("body", "");
        final JSObject hdr = call.getObject("headers", new JSObject());
        final int tmo = call.getInt("timeout", 30000);
        if (url == null || !url.startsWith("https://generativelanguage.googleapis.com/")) {
            call.reject("url not allowed");
            return;
        }
        new Thread(() -> {
            HttpURLConnection cn = null;
            try {
                cn = (HttpURLConnection) new URL(url).openConnection();
                cn.setRequestMethod("POST");
                cn.setConnectTimeout(15000);
                cn.setReadTimeout(tmo);
                cn.setDoOutput(true);
                Iterator<String> it = hdr.keys();
                while (it.hasNext()) {
                    String k = it.next();
                    cn.setRequestProperty(k, hdr.optString(k));
                }
                OutputStream os = cn.getOutputStream();
                os.write(body.getBytes("UTF-8"));
                os.close();
                int code = cn.getResponseCode();
                InputStream is = code >= 400 ? cn.getErrorStream() : cn.getInputStream();
                ByteArrayOutputStream bo = new ByteArrayOutputStream();
                if (is != null) {
                    byte[] buf = new byte[8192];
                    int n;
                    while ((n = is.read(buf)) > 0) bo.write(buf, 0, n);
                    is.close();
                }
                JSObject r = new JSObject();
                r.put("status", code);
                r.put("body", bo.toString("UTF-8"));
                call.resolve(r);
            } catch (Exception e) {
                call.reject(e.getClass().getSimpleName() + (e.getMessage() != null ? ": " + e.getMessage() : ""));
            } finally {
                if (cn != null) cn.disconnect();
            }
        }).start();
    }
}
