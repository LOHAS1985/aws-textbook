// マイページ(book/mypage.html の #my-root)に、しおり・学習メモ・文章メモ(選択した文章へのメモ)の一覧と書き出し・読み込みを描画する(直接編集する)。
// site.js が #my-root のあるページでだけ読み込む。保存先は site.js と同じ localStorage のキー。
// 表示はすべて要素を作って textContent に入れる(保存された文字列を HTML として解釈しない)。
(function () {
  var root = document.getElementById("my-root");
  if (!root) return;
  // 表示言語(日本語/English)の文言は site.js の辞書(window.AWSB_I18N)から引く
  var T = (window.AWSB_I18N && window.AWSB_I18N.t) || function (k) { return k; };
  var EN = !!window.AWSB_I18N && window.AWSB_I18N.lang === "en";
  var BM_KEY = "aws-textbook-bookmarks", NOTE_KEY = "aws-textbook-notes", TN_KEY = "aws-textbook-textnotes";
  var FORMAT = "aws-textbook-my";  // 書き出しファイルの印
  var MAX_TEXT = 20000;
  var status = null;

  function readJSON(key, fallback) {
    try { var v = JSON.parse(localStorage.getItem(key) || "null"); return v === null ? fallback : v; } catch (e) { return fallback; }
  }
  function writeJSON(key, v) {
    try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) {}
  }
  function changed() { window.dispatchEvent(new Event("aws-textbook-change")); }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }
  // 保存先のパスとして安全なものだけ使う(links や javascript: を防ぐ)
  function safeUrl(u) { return typeof u === "string" && u.length < 300 && /^\/?[\w\/.~%\-]+\.html$/.test(u) ? u : null; }
  function validBookmark(b) { return !!(b && safeUrl(b.url)); }
  function bookmarks() {
    var v = readJSON(BM_KEY, []);
    return Array.isArray(v) ? v.filter(validBookmark) : [];
  }
  function notes() {
    var v = readJSON(NOTE_KEY, {});
    return v && typeof v === "object" && !Array.isArray(v) ? v : {};
  }
  // 表示できるメモだけ(URL が安全で、本文がある)
  function validNotes() {
    var all = notes(), out = {};
    Object.keys(all).forEach(function (k) {
      var n = all[k];
      if (safeUrl(k) && n && typeof n.text === "string" && n.text.trim()) out[k] = n;
    });
    return out;
  }
  // 文章メモ(本文で選んだ文章へのメモ。site.js の setupTextNotes が保存する)。表示できるものだけ返す
  function textNotes() {
    var v = readJSON(TN_KEY, {});
    var out = {};
    if (!v || typeof v !== "object" || Array.isArray(v)) return out;
    Object.keys(v).forEach(function (k) {
      if (!safeUrl(k) || !Array.isArray(v[k])) return;
      var recs = v[k].filter(validTextNote);
      if (recs.length) out[k] = recs;
    });
    return out;
  }
  function validTextNote(r) {
    return !!(r && typeof r.q === "string" && r.q && typeof r.o === "number" && typeof r.x === "string" && r.x.trim());
  }
  function textNoteCount(all) {
    var n = 0;
    Object.keys(all).forEach(function (k) { n += all[k].length; });
    return n;
  }
  function msg(text) { if (status) status.textContent = text; }

  function listHead(text, count) {
    var h = el("h2", "", text + "(" + count + ")");
    h.tabIndex = -1;
    return h;
  }

  // ---- しおり ----
  function bookmarkSection() {
    var list = bookmarks();
    var sec = el("section", "my-section");
    sec.appendChild(listHead(T("my.bm.h"), list.length));
    if (!list.length) {
      sec.appendChild(el("p", "my-empty", T("my.bm.empty")));
      return sec;
    }
    var ul = el("ul", "my-list");
    list.forEach(function (b) {
      var li = el("li", "my-item");
      var title = typeof b.title === "string" && b.title ? b.title : b.url;
      var a = el("a", "my-title", title);
      a.href = b.url;
      li.appendChild(a);
      if (typeof b.lead === "string" && b.lead) li.appendChild(el("p", "my-lead", b.lead));
      var del = el("button", "my-del", T("common.delete"));
      del.type = "button";
      del.setAttribute("aria-label", T("my.bm.del.aria", { t: title }));
      del.addEventListener("click", function () {
        writeJSON(BM_KEY, bookmarks().filter(function (x) { return x.url !== b.url; }));
        changed();
        render(T("my.bm.deleted"));
      });
      li.appendChild(del);
      ul.appendChild(li);
    });
    sec.appendChild(ul);
    return sec;
  }

  // ---- 学習メモ ----
  function noteSection() {
    var all = validNotes();
    var keys = Object.keys(all).sort();
    var sec = el("section", "my-section");
    sec.appendChild(listHead(T("my.note.h"), keys.length));
    if (!keys.length) {
      sec.appendChild(el("p", "my-empty", T("my.note.empty")));
      return sec;
    }
    var ul = el("ul", "my-list");
    keys.forEach(function (k) {
      var n = all[k];
      var title = typeof n.title === "string" && n.title ? n.title : k;
      var li = el("li", "my-item");
      var a = el("a", "my-title", title);
      a.href = k;
      li.appendChild(a);
      li.appendChild(el("p", "my-note-text", n.text.slice(0, MAX_TEXT)));
      var del = el("button", "my-del", T("common.delete"));
      del.type = "button";
      del.setAttribute("aria-label", T("my.note.del.aria", { t: title }));
      del.addEventListener("click", function () {
        var rest = validNotes();
        delete rest[k];
        writeJSON(NOTE_KEY, rest);
        changed();
        render(T("my.note.deleted"));
      });
      li.appendChild(del);
      ul.appendChild(li);
    });
    sec.appendChild(ul);
    return sec;
  }

  // ---- 文章メモ(ページごとにまとめて一覧。見出しの位置へ移動できる) ----
  function pageTitleOf(k, recs) {
    for (var i = 0; i < recs.length; i++) if (typeof recs[i].p === "string" && recs[i].p) return recs[i].p;
    return k;
  }
  function textNoteSection() {
    var all = textNotes();
    var keys = Object.keys(all).sort();
    var sec = el("section", "my-section");
    sec.appendChild(listHead(T("my.tn.h"), textNoteCount(all)));
    if (!keys.length) {
      sec.appendChild(el("p", "my-empty", T("my.tn.empty")));
      return sec;
    }
    var wipe = el("button", "my-btn my-wipe", T("my.tn.wipe"));
    wipe.type = "button";
    wipe.addEventListener("click", function () {
      var n = textNoteCount(textNotes());
      if (!window.confirm(T("prefs.tn.confirm", { n: n }))) return;
      try { localStorage.removeItem(TN_KEY); } catch (e) {}
      changed();
      window.dispatchEvent(new Event("aws-textbook-textnotes-changed"));
      render(T("my.tn.wiped"));
    });
    sec.appendChild(wipe);
    keys.forEach(function (k) {
      var recs = all[k];
      var title = pageTitleOf(k, recs);
      var h = el("h3", "my-page");
      var a = el("a", "my-title", title);
      a.href = k;
      h.appendChild(a);
      sec.appendChild(h);
      var ul = el("ul", "my-list");
      recs.forEach(function (r) {
        var li = el("li", "my-item");
        var q = el("a", "my-quote", r.q.replace(/\s+/g, " ").trim().slice(0, 120));
        q.href = k + (typeof r.h === "string" && r.h ? "#" + encodeURIComponent(r.h) : "");
        li.appendChild(q);
        li.appendChild(el("p", "my-note-text", r.x.slice(0, MAX_TEXT)));
        var del = el("button", "my-del", T("common.delete"));
        del.type = "button";
        del.setAttribute("aria-label", T("my.tn.del.aria", { t: title }));
        del.addEventListener("click", function () {
          var cur = readJSON(TN_KEY, {});
          if (!cur || typeof cur !== "object" || Array.isArray(cur)) cur = {};
          var list = Array.isArray(cur[k]) ? cur[k] : [];
          var at = -1;
          list.forEach(function (x, i) { if (at < 0 && x && x.q === r.q && x.o === r.o && x.x === r.x) at = i; });
          if (at >= 0) list.splice(at, 1);
          if (list.length) cur[k] = list; else delete cur[k];
          writeJSON(TN_KEY, cur);
          changed();
          window.dispatchEvent(new Event("aws-textbook-textnotes-changed"));
          render(T("my.tn.deleted"));
        });
        li.appendChild(del);
        ul.appendChild(li);
      });
      sec.appendChild(ul);
    });
    return sec;
  }

  // 全メモ(ページ単位の学習メモ+文章メモ)をテキストにして書き出す
  function allMemoText() {
    var pages = validNotes(), tn = textNotes();
    var paths = Object.keys(pages).concat(Object.keys(tn).filter(function (k) { return !pages[k]; })).sort();
    var out = "AWS教科書 メモ(" + new Date().toISOString().slice(0, 10) + ")\n";
    paths.forEach(function (k) {
      var title = pages[k] && typeof pages[k].title === "string" && pages[k].title ? pages[k].title : pageTitleOf(k, tn[k] || []);
      out += "\n■ " + title + "(" + k + ")\n";
      if (pages[k]) out += "\n[このページのメモ]\n" + pages[k].text.slice(0, MAX_TEXT) + "\n";
      (tn[k] || []).forEach(function (r) {
        out += "\n> " + r.q.replace(/\s+/g, " ").trim() + "\n" + r.x + "\n";
      });
    });
    return out;
  }
  function download(name, text, type) {
    var blob = new Blob([text], { type: type });
    var url = URL.createObjectURL(blob);
    var a = el("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  // ---- 書き出し・読み込み ----
  function dataSection() {
    var sec = el("section", "my-section");
    sec.appendChild(el("h2", "", T("my.data.h")));
    sec.appendChild(el("p", "my-empty", T("my.data.p")));

    var exp = el("button", "my-btn", T("my.export"));
    exp.type = "button";
    exp.addEventListener("click", function () {
      var data = {
        format: FORMAT,
        version: 1,
        exportedAt: new Date().toISOString(),
        bookmarks: bookmarks(),
        notes: validNotes(),
        textNotes: textNotes()
      };
      var blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      var url = URL.createObjectURL(blob);
      var a = el("a");
      a.href = url;
      a.download = "aws-textbook-" + new Date().toISOString().slice(0, 10) + ".json";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      msg(T("my.exported"));
    });
    sec.appendChild(exp);

    var txt = el("button", "my-btn", T("my.export.txt"));
    txt.type = "button";
    txt.addEventListener("click", function () {
      download("aws-textbook-memo-" + new Date().toISOString().slice(0, 10) + ".txt", allMemoText(), "text/plain;charset=utf-8");
      msg(T("my.exported.txt"));
    });
    sec.appendChild(txt);

    var label = el("label", "my-file-label", T("my.import"));
    label.setAttribute("for", "my-import");
    var input = el("input");
    input.type = "file";
    input.id = "my-import";
    input.accept = ".json,application/json";
    input.addEventListener("change", function () {
      var file = input.files && input.files[0];
      if (!file) return;
      if (file.size > 2000000) { msg(T("my.err.big")); input.value = ""; return; }
      var reader = new FileReader();
      reader.onload = function () { importText(String(reader.result)); input.value = ""; };
      reader.onerror = function () { msg(T("my.err.read")); input.value = ""; };
      reader.readAsText(file);
    });
    sec.appendChild(label);
    sec.appendChild(input);
    return sec;
  }

  // 読み込みは、同じページのしおり・メモが既にあれば残す(上書きしない)
  function importText(text) {
    var data;
    try { data = JSON.parse(text); } catch (e) { msg(T("my.err.json")); return; }
    if (!data || typeof data !== "object" || data.format !== FORMAT) {
      msg(T("my.err.fmt"));
      return;
    }
    var added = 0, addedNotes = 0;
    var list = bookmarks();
    (Array.isArray(data.bookmarks) ? data.bookmarks : []).forEach(function (b) {
      if (!validBookmark(b) || list.some(function (x) { return x.url === b.url; })) return;
      list.push({
        url: b.url,
        title: typeof b.title === "string" ? b.title.slice(0, 200) : b.url,
        lead: typeof b.lead === "string" ? b.lead.slice(0, 300) : ""
      });
      added++;
    });
    var all = notes();
    var src = data.notes && typeof data.notes === "object" && !Array.isArray(data.notes) ? data.notes : {};
    Object.keys(src).forEach(function (k) {
      var n = src[k];
      if (!safeUrl(k) || all[k] || !n || typeof n.text !== "string" || !n.text.trim()) return;
      all[k] = {
        title: typeof n.title === "string" ? n.title.slice(0, 200) : k,
        text: n.text.slice(0, MAX_TEXT)
      };
      addedNotes++;
    });
    // 文章メモ:同じ引用・位置・本文のものが既にあれば足さない
    var addedText = 0;
    var tnAll = readJSON(TN_KEY, {});
    if (!tnAll || typeof tnAll !== "object" || Array.isArray(tnAll)) tnAll = {};
    var tnSrc = data.textNotes && typeof data.textNotes === "object" && !Array.isArray(data.textNotes) ? data.textNotes : {};
    Object.keys(tnSrc).forEach(function (k) {
      if (!safeUrl(k) || !Array.isArray(tnSrc[k])) return;
      var cur = Array.isArray(tnAll[k]) ? tnAll[k] : [];
      tnSrc[k].forEach(function (r) {
        if (!validTextNote(r)) return;
        var q = r.q.slice(0, MAX_TEXT), x = r.x.slice(0, 2000);
        if (cur.some(function (c) { return c && c.q === q && c.o === r.o && c.x === x; })) return;
        cur.push({
          x: x,
          h: typeof r.h === "string" ? r.h.slice(0, 200) : "",
          o: r.o,
          q: q,
          t: typeof r.t === "number" ? r.t : Date.now(),
          p: typeof r.p === "string" ? r.p.slice(0, 200) : ""
        });
        addedText++;
      });
      if (cur.length) tnAll[k] = cur;
    });
    writeJSON(BM_KEY, list);
    writeJSON(NOTE_KEY, all);
    writeJSON(TN_KEY, tnAll);
    changed();
    window.dispatchEvent(new Event("aws-textbook-textnotes-changed"));
    render(T("my.imported", { a: added, b: addedNotes, c: addedText }));
  }

  // 一覧を描き直す(削除や読み込みのあと)。見出しにフォーカスを戻す
  function render(message) {
    root.textContent = "";
    root.appendChild(el("p", "my-empty", T("my.intro")));
    status = el("p", "my-status");
    status.setAttribute("role", "status");
    root.appendChild(status);
    var bm = bookmarkSection();
    var nt = noteSection();
    root.appendChild(bm);
    root.appendChild(nt);
    root.appendChild(textNoteSection());
    root.appendChild(dataSection());
    if (message) {
      msg(message);
      var h = bm.querySelector("h2");
      if (h) h.focus();
    }
  }

  render();
  // 別のページや別のタブで保存内容が変わったら、一覧も合わせる
  addEventListener("storage", function (e) { if (e.key === BM_KEY || e.key === NOTE_KEY || e.key === TN_KEY) render(); });
})();
