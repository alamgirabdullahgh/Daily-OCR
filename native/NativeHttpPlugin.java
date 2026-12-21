package com.dailyruqyah.pdfocr;

import android.content.SharedPreferences;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.SocketTimeoutException;
import java.net.URL;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Gemini ডাকার ইঞ্জিন: Daily Browser-এর AiRouter.kt থেকে হুবহু পোর্ট (WebView fetch ছাড়া, নেটিভ HTTP)।
 * - Google-এর মডেল-তালিকা থেকে স্থিতিশীল flash > flash-lite > pro ক্রমে সাজায় (১২ ঘণ্টা ক্যাশ)
 * - চেষ্টার ক্রম: সর্বশেষ সফল → সেরা ১২ → gemini-flash-latest → gemini-2.5-flash
 * - ৪২৯ হলে ওই মডেল কিছুক্ষণ বাদ (cooldown); ৪০১/৪০৩ হলে থামে; ৪০৪ হলে তালিকা মুছে ফেলে
 * - মোট সর্বোচ্চ ১৪ চেষ্টা বা ১৫০ সেকেন্ড; টাইমআউটে একই মডেলে একবার আবার
 */
@CapacitorPlugin(name = "NativeHttp")
public class NativeHttpPlugin extends Plugin {
    private static final String BASE = "https://generativelanguage.googleapis.com/v1beta/";
    private static final String[] BAD = {"tts", "image", "embed", "live", "audio", "native", "robotics", "computer", "thinking", "exp", "learnlm", "vision", "aqa", "customtools", "deep-research"};

    private SharedPreferences sp() { return getContext().getSharedPreferences("gemini_router", 0); }

    @PluginMethod
    public void gemini(final PluginCall call) {
        final String key = String.valueOf(call.getString("key", "")).trim();
        final String body = String.valueOf(call.getString("body", ""));
        if (key.isEmpty()) { call.reject("কী নেই"); return; }
        new Thread(() -> {
            try {
                String[] r = run(key, body);
                JSObject o = new JSObject();
                o.put("status", 200);
                o.put("model", r[0]);
                o.put("body", r[1]);
                call.resolve(o);
            } catch (Exception e) {
                call.reject(String.valueOf(e.getMessage()));
            }
        }).start();
    }

    private static String readAll(InputStream is) throws Exception {
        if (is == null) return "";
        ByteArrayOutputStream bo = new ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        int n;
        while ((n = is.read(buf)) > 0) bo.write(buf, 0, n);
        is.close();
        return bo.toString("UTF-8");
    }

    private List<String> fetchModels(String key) {
        List<String> out = new ArrayList<>();
        try {
            HttpURLConnection cn = (HttpURLConnection) new URL(BASE + "models?pageSize=200").openConnection();
            cn.setConnectTimeout(10000);
            cn.setReadTimeout(15000);
            cn.setRequestProperty("x-goog-api-key", key);
            if (cn.getResponseCode() != 200) { cn.disconnect(); return out; }
            String r = readAll(cn.getInputStream());
            cn.disconnect();
            JSONArray arr = new JSONObject(r).optJSONArray("models");
            if (arr == null) return out;
            for (int i = 0; i < arr.length(); i++) {
                JSONObject m = arr.optJSONObject(i);
                if (m == null) continue;
                JSONArray methods = m.optJSONArray("supportedGenerationMethods");
                if (methods == null) continue;
                boolean ok = false;
                for (int k = 0; k < methods.length(); k++) if ("generateContent".equals(methods.optString(k))) ok = true;
                if (ok) {
                    String n = m.optString("name");
                    out.add(n.startsWith("models/") ? n.substring(7) : n);
                }
            }
        } catch (Exception e) { /* খালি তালিকা */ }
        return out;
    }

    private static class M {
        String name; double ver; int fam; boolean stable;
    }

    /** সেরা থেকে কম ভালো: স্থিতিশীল (preview নয়) আগে, তারপর flash > flash-lite > pro, তারপর নতুন সংস্করণ আগে */
    private List<String> rank(List<String> all) {
        Pattern re = Pattern.compile("^gemini-(\\d+(?:\\.\\d+)?)-(flash-lite|flash|pro)(.*)$");
        Pattern dated = Pattern.compile("-\\d{2,}");
        List<M> ms = new ArrayList<>();
        for (String n : all) {
            boolean bad = false;
            for (String b : BAD) if (n.contains(b)) bad = true;
            if (bad) continue;
            Matcher m = re.matcher(n);
            if (!m.find()) continue;
            String rest = m.group(3);
            M x = new M();
            x.name = n;
            x.ver = Double.parseDouble(m.group(1));
            x.stable = !rest.contains("preview") && !dated.matcher(rest).find();
            x.fam = "flash".equals(m.group(2)) ? 3 : "flash-lite".equals(m.group(2)) ? 2 : 1;
            ms.add(x);
        }
        Collections.sort(ms, new Comparator<M>() {
            @Override public int compare(M a, M b) {
                if (a.stable != b.stable) return a.stable ? -1 : 1;
                if (a.fam != b.fam) return b.fam - a.fam;
                if (a.ver != b.ver) return a.ver < b.ver ? 1 : -1;
                return a.name.length() - b.name.length();
            }
        });
        List<String> out = new ArrayList<>();
        for (M x : ms) out.add(x.name);
        return out;
    }

    private List<String> candidates(String key) {
        SharedPreferences p = sp();
        long now = System.currentTimeMillis();
        String cached = p.getString("models_cache", "");
        if (cached.isEmpty() || now - p.getLong("models_at", 0) > 12L * 3600 * 1000) {
            List<String> l = fetchModels(key);
            if (!l.isEmpty()) {
                StringBuilder sb = new StringBuilder();
                for (String s : l) { if (sb.length() > 0) sb.append(','); sb.append(s); }
                cached = sb.toString();
                p.edit().putString("models_cache", cached).putLong("models_at", now).apply();
            }
        }
        LinkedHashSet<String> out = new LinkedHashSet<>();
        String last = p.getString("model_ok", "");
        if (!last.isEmpty()) out.add(last);
        List<String> all = new ArrayList<>();
        for (String s : cached.split(",")) if (!s.trim().isEmpty()) all.add(s.trim());
        List<String> ranked = rank(all);
        for (int i = 0; i < ranked.size() && i < 12; i++) out.add(ranked.get(i));
        out.add("gemini-flash-latest");
        out.add("gemini-2.5-flash");
        return new ArrayList<>(out);
    }

    private long coolLeft(String m) {
        return Math.max(0L, sp().getLong("cool_" + m, 0L) - System.currentTimeMillis());
    }

    private void setCool(String m, String body) {
        String lb = body.toLowerCase();
        boolean perDay = lb.contains("perday") || lb.contains("per day");
        Matcher mm = Pattern.compile("\"retryDelay\"\\s*:\\s*\"(\\d+)").matcher(body);
        long ms;
        if (perDay) ms = 3L * 3600_000L;
        else {
            long rd = 55L;
            if (mm.find()) { try { rd = Long.parseLong(mm.group(1)); } catch (Exception e) { rd = 55L; } }
            ms = (rd + 5L) * 1000L;
        }
        sp().edit().putLong("cool_" + m, System.currentTimeMillis() + ms).apply();
    }

    /** {মডেল, পুরো JSON উত্তর}; ব্যর্থ হলে কারণসহ Exception */
    private String[] run(String key, String body) throws Exception {
        long deadline = System.currentTimeMillis() + 150000L;
        String resp = null, used = "";
        String lastErr = "";
        int tried = 0, cooled = 0;
        HashSet<String> retried = new HashSet<>();
        boolean stopAll = false;
        List<String> cl = candidates(key);
        // এক মডেল ব্যর্থ হলে সাথে সাথে পরেরটা; সব আটকে গেলে তবেই ১৫ সেকেন্ড বিরতি দিয়ে আরেক দফা
        for (int round = 0; round < 2 && resp == null && !stopAll; round++) {
        if (round > 0) { Thread.sleep(15000); deadline += 15000; tried = 0; cooled = 0; retried.clear(); }
        for (String mdl : cl) {
            if (coolLeft(mdl) > 0) { cooled++; continue; }
            boolean again = true;
            while (again) {
                again = false;
                if (tried >= 14 || System.currentTimeMillis() > deadline) break;
                tried++;
                HttpURLConnection cn = null;
                try {
                    cn = (HttpURLConnection) new URL(BASE + "models/" + mdl + ":generateContent").openConnection();
                    cn.setRequestMethod("POST");
                    cn.setConnectTimeout(15000);
                    cn.setReadTimeout(60000);
                    cn.setDoOutput(true);
                    cn.setRequestProperty("Content-Type", "application/json");
                    cn.setRequestProperty("x-goog-api-key", key);
                    OutputStream os = cn.getOutputStream();
                    os.write(body.getBytes("UTF-8"));
                    os.close();
                    int code = cn.getResponseCode();
                    if (code == 200) {
                        String r = readAll(cn.getInputStream());
                        cn.disconnect();
                        JSONArray cands = new JSONObject(r).optJSONArray("candidates");
                        JSONObject c0 = cands == null ? null : cands.optJSONObject(0);
                        if (c0 == null || c0.optJSONObject("content") == null) { lastErr = mdl + ": খালি উত্তর"; }
                        else {
                            resp = r;
                            used = mdl;
                            sp().edit().putString("model_ok", mdl).apply();
                        }
                    } else {
                        String eb = "";
                        try { eb = readAll(cn.getErrorStream()); } catch (Exception e) { eb = ""; }
                        cn.disconnect();
                        lastErr = mdl + ": HTTP " + code;
                        if (code == 429) setCool(mdl, eb);
                        if (code == 401 || code == 403) { stopAll = true; lastErr = lastErr + " — কী/অনুমতির সমস্যা"; }
                        if (code == 404) sp().edit().remove("models_cache").remove("model_ok").apply();
                    }
                } catch (SocketTimeoutException e) {
                    lastErr = mdl + ": SocketTimeoutException";
                    if (cn != null) cn.disconnect();
                    if (retried.add(mdl) && System.currentTimeMillis() < deadline) { tried--; again = true; }
                } catch (Exception e) {
                    lastErr = mdl + ": " + e.getClass().getSimpleName() + (e.getMessage() != null ? " (" + (e.getMessage().length() > 25 ? e.getMessage().substring(0, 25) : e.getMessage()) + ")" : "");
                    if (cn != null) cn.disconnect();
                }
                if (resp != null || stopAll) break;
            }
            if (resp != null || stopAll || tried >= 14 || System.currentTimeMillis() > deadline) break;
        }
        }
        if (resp == null && !stopAll) {
            long left = 0L;
            for (String m : cl) { long x = coolLeft(m); if (x > 0 && (left == 0L || x < left)) left = x; }
            if (left > 0 && (cooled > 0 || lastErr.contains("429")))
                lastErr = "সব Gemini মডেলের বিনামূল্যের সীমা শেষ — প্রায় " + (left / 60000 + 1) + " মিনিট পরে আবার চলবে";
        }
        if (resp == null) throw new Exception(lastErr.isEmpty() ? "সাড়া পাওয়া যায়নি" : lastErr);
        return new String[]{used, resp};
    }
}
