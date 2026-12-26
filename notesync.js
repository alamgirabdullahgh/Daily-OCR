/* Daily OCR — নোট আপনার প্রাইভেট GitHub রিপোতে জমা (এক-মুখী: ফোন → GitHub; GitHub থেকে কিছু মোছে না)।
   আলাদা লগইন নেই: মালিকের লগইনের চাবি (drBk) দিয়েই ttstok.enc.js-এর টোকেন খোলে। */
(function () {
  var REPO = "alamgirabdullahgh/daily-ocr-notes", MARK = "drNsy", busy = false, warned = false;
  function b64d(x) { var r = atob(x), a = new Uint8Array(r.length); for (var i = 0; i < r.length; i++) a[i] = r.charCodeAt(i); return a; }
  function b64u(s) { var a = new TextEncoder().encode(s), o = ""; for (var i = 0; i < a.length; i += 8192) o += String.fromCharCode.apply(null, a.subarray(i, i + 8192)); return btoa(o); }
  function token() {
    var E = window.__drTtsTokEnc, k = null; try { k = localStorage.getItem("drBk"); } catch (e) {}
    if (!E || !k || !window.crypto || !crypto.subtle) return Promise.resolve("");
    return crypto.subtle.importKey("raw", b64d(k), "AES-GCM", false, ["decrypt"]).then(function (K) {
      return crypto.subtle.decrypt({ name: "AES-GCM", iv: b64d(E.n) }, K, b64d(E.c));
    }).then(function (p) { return new TextDecoder().decode(p).trim(); }, function () { return ""; });
  }
  function say(msg) {
    var d = document.createElement("div"); d.textContent = msg;
    d.style.cssText = "position:fixed;left:12px;right:12px;bottom:80px;z-index:99999;background:#222;color:#fff;padding:12px;border-radius:10px;font-size:14px;text-align:center";
    document.body.appendChild(d); setTimeout(function () { d.remove(); }, 6000);
  }
  function notes() {
    return new Promise(function (res, rej) {
      var q = indexedDB.open("dr-notes", 1);
      q.onupgradeneeded = function () { q.result.createObjectStore("meta", { keyPath: "id" }); q.result.createObjectStore("body", { keyPath: "id" }); };
      q.onerror = function () { rej(q.error); };
      q.onsuccess = function () {
        var db = q.result, t = db.transaction(["meta", "body"], "readonly"), m = t.objectStore("meta").getAll(), b = t.objectStore("body").getAll();
        t.oncomplete = function () {
          var text = {}; b.result.forEach(function (x) { text[x.id] = x.text || ""; }); db.close();
          res(m.result.filter(function (x) { return !x.trash; }).map(function (x) { return { id: x.id, stamp: String(x.updated || x.created || 0), title: x.title || x.t || "Untitled", text: text[x.id] || "" }; }));
        };
        t.onerror = function () { db.close(); rej(t.error); };
      };
    });
  }
  async function sync() {
    if (busy || !navigator.onLine) return; busy = true;
    try {
      var tok = await token(); if (!tok) return;
      var done = {}; try { done = JSON.parse(localStorage.getItem(MARK) || "{}"); } catch (e) {}
      var todo = (await notes()).filter(function (n) { return done[n.id] !== n.stamp; });
      if (!todo.length) return;
      var h = { Authorization: "Bearer " + tok, Accept: "application/vnd.github+json" };
      var repo = await fetch("https://api.github.com/repos/" + REPO, { headers: h });
      // প্রাইভেট রিপো ছাড়া কখনো নোট পাঠানো হয় না
      if (!repo.ok || !(await repo.json()).private) { fail("টোকেনে daily-ocr-notes রিপোর অনুমতি নেই"); return; }
      for (var i = 0; i < todo.length; i++) {
        var n = todo[i], url = "https://api.github.com/repos/" + REPO + "/contents/notes/" + encodeURIComponent(n.id) + ".md";
        var old = await fetch(url, { headers: h, cache: "no-store" }), sha;
        if (old.ok) sha = (await old.json()).sha; else if (old.status !== 404) { fail("GitHub সাড়া " + old.status); return; }
        var put = await fetch(url, { method: "PUT", headers: h, body: JSON.stringify({ message: "note " + n.id, content: b64u("# " + n.title + "\n\n" + n.text), sha: sha }) });
        if (!put.ok) { fail(put.status === 403 ? "টোকেনে লেখার অনুমতি নেই" : "GitHub সাড়া " + put.status); return; }
        done[n.id] = n.stamp; localStorage.setItem(MARK, JSON.stringify(done));
      }
      say(todo.length + "টা নোট GitHub-এ জমা হয়েছে");
    } catch (e) { fail("সংযোগে সমস্যা"); } finally { busy = false; }
  }
  function fail(why) { if (!warned) { warned = true; say("নোট GitHub-এ যায়নি: " + why); } }
  document.addEventListener("visibilitychange", function () { sync(); });
  window.addEventListener("online", sync);
  setTimeout(sync, 4000); setInterval(sync, 30000);
})();
