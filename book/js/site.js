// 全ページ共通の読みやすさ・使いやすさの機能(直接編集する)。
// ・表示設定(テーマ・文字サイズ・説明の詳しさ・読み上げの速さ):ヘッダーの「Aa」ボタン。設定は localStorage に保存し、
//   テーマ・文字サイズ・説明の詳しさは各ページの <head> の小さなスクリプトが描画前に反映する。
//   説明の詳しさ(初学者向け/標準/上級者向け)は html の data-level に反映し、本文の class="adv"(上級者向け)・class="basic"(初学者向け)を
//   CSS で出し分ける(既定の「標準」は全部表示。印刷・まとめ冊子・参考書は常に全部表示)
// ・読みやすさの設定(フォントの種類・行間・本文の幅・文字間隔・ディスレクシア向け):表示設定のパネルに並ぶ。html の data-font・data-lh・
//   data-width・data-ls・data-dys に反映し、CSS(style.css の「読みやすさの設定」)が見た目を変える。外部フォントは読み込まず、端末にある書体を指定する。
//   既定は何も付けず今までの見た目。印刷は常に既定。描画前の反映は <head> の小さなスクリプト(build.py)
// ・検索:ヘッダーの虫めがねでトップの全ページ検索へ。「/」キーでも移動する
// ・読み上げ・印刷:サービス・用語・運用シナリオなどのページ見出しの下にボタンを出す
// ・用語のポップアップ:本文中のサービス・用語へのリンクに、マウスを重ねる(スマホは1回タップ)と説明を出す
//   (内容は build.py が作る js/glossary.js)
// ・しおり・学習メモ:ページ見出しの下のボタン。localStorage に保存し、ヘッダーの「しおり」からマイページ(js/mypage.js)で見返す
// ・図の拡大:図の下のボタンで全画面に広げる。長いページの2章は、節(h3)ごとに開閉できる
// ・章の折りたたみ:章(h2)の見出しを押すと本文を開閉できる。ページ見出しの下のボタンで、章をまとめて開く・閉じる(印刷は全部開く)
// ・読書の進捗バー:ページ上部に細く固定表示し、スクロール量に応じて伸びる(印刷では出さない)。
//   あわせて、ページごとの読んだ位置を localStorage に保存し、再訪時に「前回の続きから読む」ボタンを出す(自動ではスクロールしない)
// ・復習モード:強調(strong・strong.em)の語だけを目立たせ、他の本文を薄くする。章ごとに「この章の強調語」の一覧も出す(設定は localStorage に保存。既定はオフ。印刷・まとめ冊子・問題集・参考書・運用シナリオの構成演習の章は対象外)
// JavaScript が動かない環境では、どのボタンも表示されない(ページはそのまま読める)。
(function () {
  var PREFS = "aws-textbook-prefs";
  var script = document.currentScript;
  var base = script ? script.src.replace(/js\/site\.js(\?.*)?$/, "") : "../";
  var root = document.documentElement;

  function load() {
    try { return JSON.parse(localStorage.getItem(PREFS) || "{}") || {}; } catch (e) { return {}; }
  }
  function save(p) {
    try { localStorage.setItem(PREFS, JSON.stringify(p)); } catch (e) {}
  }
  var prefs = load();

  function el(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html !== undefined) e.innerHTML = html;
    return e;
  }

  // ---- しおり・メモの保存(この端末のブラウザにだけ保存する) ----
  var BM_KEY = "aws-textbook-bookmarks", NOTE_KEY = "aws-textbook-notes";
  var syncers = [];  // 保存内容が変わったときに、ボタンや件数の表示を合わせる関数の一覧
  function readJSON(key, fallback) {
    try { var v = JSON.parse(localStorage.getItem(key) || "null"); return v === null ? fallback : v; } catch (e) { return fallback; }
  }
  function writeJSON(key, v) {
    try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) {}
  }
  function bookmarks() {
    var v = readJSON(BM_KEY, []);
    return Array.isArray(v) ? v.filter(function (b) { return b && typeof b.url === "string"; }) : [];
  }
  function notes() {
    var v = readJSON(NOTE_KEY, {});
    return v && typeof v === "object" && !Array.isArray(v) ? v : {};
  }
  function pageTitle() { var h = document.querySelector(".page-head h1"); return h ? h.textContent.trim() : document.title; }
  function pageLead() { var l = document.querySelector(".page-head .lead"); return l ? l.textContent.trim() : ""; }
  function syncAll() { for (var i = 0; i < syncers.length; i++) syncers[i](); }
  function changed() { window.dispatchEvent(new Event("aws-textbook-change")); }

  // ---- 表示設定 ----
  var THEMES = [["", "自動"], ["light", "ライト"], ["dark", "ダーク"]];
  var SIZES = [["s", "小"], ["", "標準"], ["l", "大"], ["xl", "特大"]];
  var LEVELS = [["beginner", "初学者向け"], ["", "標準"], ["advanced", "上級者向け"]];
  var RATES = [["0.8", "ゆっくり"], ["", "標準"], ["1.3", "速く"], ["1.6", "とても速く"]];

  // ---- 復習モード:強調語だけを目立たせる(対象の章は init で決める。対象がないページでは何もしない) ----
  var reviewChapters = [];
  var reviewSyncers = [];
  var REVIEW_SKIP = ".ex-item, .ex-free, .backlinks, .graph-chapter, .page-toc, .rv-list, svg, summary";
  function findReviewChapters(main) {
    var out = [];
    if (!main || main.classList.contains("booklet") || main.classList.contains("quiz-page")) return out;
    var all = main.querySelectorAll(":scope > section.chapter:not(.graph-chapter)");
    for (var i = 0; i < all.length; i++) {
      // 運用シナリオの構成演習の章(問いがある章)は対象外
      if (all[i].querySelector(".ex-item")) continue;
      if (strongList(all[i]).length) out.push(all[i]);
    }
    return out;
  }
  // 章の強調語を、節(h3)ごとにまとめて返す。[{ title, terms: [{ text, em }] }]
  function strongList(sec) {
    var groups = [], cur = { title: "", terms: [] }, seen = {};
    groups.push(cur);
    var nodes = sec.querySelectorAll("h3, strong");
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      if (n.tagName === "H3") {
        var hc = n.cloneNode(true), an = hc.querySelectorAll(".anchor");
        for (var a = 0; a < an.length; a++) an[a].remove();
        cur = { title: hc.textContent.replace(/\s+/g, " ").trim(), terms: [] };
        groups.push(cur);
        seen = {};
        continue;
      }
      if (n.closest(REVIEW_SKIP)) continue;
      var t = n.textContent.replace(/\s+/g, " ").trim();
      if (!t) continue;
      var em = n.classList.contains("em");
      if (seen[t] !== undefined) { if (em) cur.terms[seen[t]].em = true; continue; }
      seen[t] = cur.terms.length;
      cur.terms.push({ text: t, em: em });
    }
    return groups.filter(function (g) { return g.terms.length; });
  }
  function reviewOn() { return !!prefs.review && reviewChapters.length > 0; }
  function setReview(on) {
    if (on) prefs.review = "1"; else delete prefs.review;
    save(prefs);
    apply();
    reviewSyncers.forEach(function (f) { f(); });
  }
  // 章の見出しの下に「この章の強調語」の一覧を作る(復習モードのときだけ CSS で表示)
  function buildReviewLists() {
    reviewChapters.forEach(function (sec) {
      sec.classList.add("rv-target");
      var groups = strongList(sec);
      var box = el("div", "rv-list");
      box.appendChild(el("p", "rv-title", "この章の強調語"));
      groups.forEach(function (g) {
        var wrap = el("div", "rv-group");
        if (g.title) {
          var sub = el("p", "rv-sub");
          sub.textContent = g.title;
          wrap.appendChild(sub);
        }
        var ul = el("ul", "rv-terms");
        g.terms.forEach(function (t) {
          var li = el("li", t.em ? "rv-em" : "");
          li.textContent = t.text;
          ul.appendChild(li);
        });
        wrap.appendChild(ul);
        box.appendChild(wrap);
      });
      var fold = sec.querySelector(":scope > details.chap-fold > summary");
      var h2 = sec.querySelector(":scope > h2");
      if (fold) fold.parentNode.insertBefore(box, fold.nextSibling);
      else if (h2) h2.parentNode.insertBefore(box, h2.nextSibling);
      else sec.insertBefore(box, sec.firstChild);
    });
  }

  // ---- 読みやすさの設定(フォント・行間・本文の幅・文字間隔・ディスレクシア向け)。値は html の data 属性に出し、見た目は CSS が決める ----
  var READ_KEYS = ["font", "lh", "width", "ls", "dys"];
  var FONTS = [["", "既定"], ["gothic", "ゴシック"], ["mincho", "明朝"], ["ud", "読みやすさ重視"]];
  var LINE_HEIGHTS = [["tight", "狭め"], ["", "標準"], ["loose", "広め"]];
  var WIDTHS = [["narrow", "狭い"], ["", "標準"], ["wide", "広い"]];
  var SPACINGS = [["", "標準"], ["wide", "広め"]];
  var DYSLEXIA = [["", "オフ"], ["on", "オン"]];
  function applyReadability() {
    READ_KEYS.forEach(function (k) {
      if (prefs[k]) root.setAttribute("data-" + k, prefs[k]); else root.removeAttribute("data-" + k);
    });
  }
  function addReadabilityRows(panel) {
    panel.appendChild(choiceRow("フォント", "font", FONTS));
    panel.appendChild(choiceRow("行間", "lh", LINE_HEIGHTS));
    panel.appendChild(choiceRow("本文の幅", "width", WIDTHS));
    panel.appendChild(choiceRow("文字の間隔", "ls", SPACINGS));
    var dys = choiceRow("ディスレクシア向け", "dys", DYSLEXIA);
    dys.appendChild(el("span", "prefs-hint", "端末にある読みやすい書体に変え、文字・行の間隔を広げて、左揃えにし、斜体と下線を控えます。"));
    panel.appendChild(dys);
  }

  function apply() {
    applyReadability();

    if (reviewOn()) root.setAttribute("data-review", "1"); else root.removeAttribute("data-review");
    if (prefs.theme) root.setAttribute("data-theme", prefs.theme); else root.removeAttribute("data-theme");
    if (prefs.size) root.setAttribute("data-size", prefs.size); else root.removeAttribute("data-size");
    if (prefs.level) root.setAttribute("data-level", prefs.level); else root.removeAttribute("data-level");
    var metas = document.querySelectorAll('meta[name="theme-color"]');
    for (var i = 0; i < metas.length; i++) {
      var m = metas[i];
      if (!m.hasAttribute("data-media")) m.setAttribute("data-media", m.getAttribute("media") || "");
      var dark = m.getAttribute("data-media").indexOf("dark") >= 0;
      if (prefs.theme) {
        m.setAttribute("media", (prefs.theme === "dark") === dark ? "all" : "not all");
      } else {
        m.setAttribute("media", m.getAttribute("data-media"));
      }
    }
  }

  function choiceRow(label, key, options) {
    var row = el("div", "prefs-row");
    row.appendChild(el("span", "prefs-label", label));
    var group = el("div", "prefs-seg");
    group.setAttribute("role", "group");
    group.setAttribute("aria-label", label);
    options.forEach(function (o) {
      var b = el("button", "", o[1]);
      b.type = "button";
      b.setAttribute("aria-pressed", (prefs[key] || "") === o[0]);
      b.addEventListener("click", function () {
        if (o[0]) prefs[key] = o[0]; else delete prefs[key];
        save(prefs);
        apply();
        var bs = group.querySelectorAll("button");
        for (var i = 0; i < bs.length; i++) bs[i].setAttribute("aria-pressed", bs[i] === b);
      });
      group.appendChild(b);
    });
    row.appendChild(group);
    return row;
  }

  function setupHeader() {
    var inner = document.querySelector(".site-header .inner");
    if (!inner) return;
    var tools = el("div", "site-tools");
    var btn = el("button", "tool-btn tool-aa", "Aa");
    btn.type = "button";
    btn.setAttribute("aria-label", "表示設定");
    btn.setAttribute("aria-expanded", "false");
    btn.title = "表示設定(テーマ・文字サイズ・説明の詳しさ・フォント・行間・本文の幅・読み上げの速さ)";
    var panel = el("div", "prefs-panel");
    panel.hidden = true;
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-label", "表示設定");
    panel.appendChild(choiceRow("テーマ", "theme", THEMES));
    panel.appendChild(choiceRow("文字サイズ", "size", SIZES));
    var levelRow = choiceRow("説明の詳しさ", "level", LEVELS);
    levelRow.appendChild(el("span", "prefs-hint", "初学者向けは試験向けの詳しい説明を、上級者向けは入門の補足を隠します。標準はすべて表示します。"));
    panel.appendChild(levelRow);
    addReadabilityRows(panel);
    if ("speechSynthesis" in window) panel.appendChild(choiceRow("読み上げの速さ", "rate", RATES));
    if (reviewChapters.length) {
      // 復習モード(強調だけを目立たせる)。ページ見出しの下のボタンとも連動する
      var row = el("div", "prefs-row");
      row.appendChild(el("span", "prefs-label", "復習モード(強調語だけを表示)"));
      var seg = el("div", "prefs-seg");
      seg.setAttribute("role", "group");
      seg.setAttribute("aria-label", "復習モード");
      var offB = el("button", "", "オフ"), onB = el("button", "", "オン");
      offB.type = onB.type = "button";
      offB.addEventListener("click", function () { setReview(false); });
      onB.addEventListener("click", function () { setReview(true); });
      seg.appendChild(offB);
      seg.appendChild(onB);
      row.appendChild(seg);
      panel.appendChild(row);
      reviewSyncers.push(function () {
        offB.setAttribute("aria-pressed", !reviewOn());
        onB.setAttribute("aria-pressed", reviewOn());
      });
    }
    function toggle(open) {
      panel.hidden = !open;
      btn.setAttribute("aria-expanded", open);
    }
    btn.addEventListener("click", function (e) { e.stopPropagation(); toggle(panel.hidden); });
    panel.addEventListener("click", function (e) { e.stopPropagation(); });
    document.addEventListener("click", function () { toggle(false); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !panel.hidden) { toggle(false); btn.focus(); } });
    // しおり・メモ(マイページへ)。件数は保存済みのしおりの数
    var mine = el("a", "tool-btn tool-mine",
      '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4z"/></svg><span class="tool-count" hidden></span>');
    mine.href = base + "mypage.html";
    mine.setAttribute("aria-label", "しおり・メモ");
    mine.title = "しおり・メモ(この端末に保存)";
    var count = mine.querySelector(".tool-count");
    syncers.push(function () {
      var n = bookmarks().length;
      count.hidden = !n;
      count.textContent = n;
    });
    tools.appendChild(mine);
    tools.appendChild(btn);
    tools.appendChild(panel);
    inner.appendChild(tools);
  }

  // ---- 読み上げ ----
  var BLOCKS = "h2, h3, h4, p, li, dt, dd, figcaption, tr";
  var SKIP = ".backlinks, .graph-chapter, .page-toc, pre, svg, .ex-tabs, .ex-free, .anchor";

  function blockText(e) {
    if (e.tagName === "TR") {
      var cells = e.querySelectorAll("th, td");
      return Array.prototype.map.call(cells, function (c) { return c.textContent.trim(); }).filter(Boolean).join("、");
    }
    var c = e.cloneNode(true);
    var drop = c.querySelectorAll("ul, ol, p, table, figure, dl, div, pre, svg, .anchor");
    for (var i = 0; i < drop.length; i++) drop[i].remove();
    return c.textContent.replace(/\s+/g, " ").trim();
  }

  function readingList(main) {
    var list = [];
    var head = main.querySelector(".page-head h1");
    if (head) list.push({ el: main.querySelector(".page-head"), text: head.textContent + "。" +
      ((main.querySelector(".page-head .lead") || {}).textContent || "") });
    var found = main.querySelectorAll("section.chapter :is(" + BLOCKS + ")");
    for (var i = 0; i < found.length; i++) {
      var e = found[i];
      // 閉じているタブ(運用シナリオの解説など)は読まない
      // 閉じている節(章の折りたたみ)の本文も読まない。節の見出し(summary の中)は読む
      var folded = e.closest("details:not([open])") && !e.closest("summary");
      var lv = e.closest(".adv, .basic");  // 説明の詳しさの設定で隠れている段落は読まない
      if (lv && getComputedStyle(lv).display === "none") continue;
      if (e.closest(SKIP) || e.closest("[hidden]") || folded || e.closest("tr") && e.tagName !== "TR") continue;
      var text = blockText(e);
      if (text) list.push({ el: e, text: text });
    }
    return list;
  }

  function setupReader(main, tools) {
    if (!("speechSynthesis" in window)) return;
    var synth = window.speechSynthesis;
    var list = null, index = 0, playing = false, token = 0, bar = null, status, playBtn;
    var btn = el("button", "page-tool", '<span aria-hidden="true">▶</span> 読み上げ');
    btn.type = "button";
    tools.appendChild(btn);

    function voice() {
      var vs = synth.getVoices().filter(function (v) { return /^ja/i.test(v.lang); });
      return vs.filter(function (v) { return v.localService; })[0] || vs[0] || null;
    }
    function mark() {
      var cur = main.querySelector(".tts-now");
      if (cur) cur.classList.remove("tts-now");
      if (!list[index]) return;
      var e = list[index].el;
      e.classList.add("tts-now");
      var r = e.getBoundingClientRect();
      if (r.top < 60 || r.bottom > innerHeight - 80) e.scrollIntoView({ block: "center", behavior: "smooth" });
      status.textContent = (index + 1) + " / " + list.length;
    }
    var failures = 0;
    function next(my) {
      if (my !== token || !playing) return;
      index++;
      setTimeout(speak, 0);
    }
    function speak() {
      if (!playing) return;
      if (index >= list.length) { stop(); return; }
      mark();
      var my = ++token;
      var u = new SpeechSynthesisUtterance(list[index].text);
      u.lang = "ja-JP";
      var v = voice();
      if (v) u.voice = v;
      u.rate = parseFloat(load().rate || "1");
      u.onstart = function () { failures = 0; };
      u.onend = function () { next(my); };
      u.onerror = function (e) {
        if (e.error === "interrupted" || e.error === "canceled") return;
        // 音声が使えない環境では、何度も失敗するので止めて知らせる
        if (++failures >= 3) {
          pause();
          status.textContent = "この端末では読み上げできません";
          return;
        }
        next(my);
      };
      synth.speak(u);
    }
    function setPlaying(on) {
      playing = on;
      playBtn.innerHTML = on ? "❚❚" : "▶";
      playBtn.setAttribute("aria-label", on ? "一時停止" : "再開");
    }
    function play() { setPlaying(true); synth.cancel(); speak(); }
    function pause() { setPlaying(false); token++; synth.cancel(); }
    function stop() {
      pause();
      var cur = main.querySelector(".tts-now");
      if (cur) cur.classList.remove("tts-now");
      if (bar) bar.hidden = true;
    }
    function move(d) {
      index = Math.max(0, Math.min(list.length - 1, index + d));
      if (playing) play(); else mark();
    }
    function makeBar() {
      bar = el("div", "tts-bar");
      bar.setAttribute("role", "region");
      bar.setAttribute("aria-label", "読み上げ");
      function b(label, text, fn) {
        var x = el("button", "", text);
        x.type = "button";
        x.setAttribute("aria-label", label);
        x.title = label;
        x.addEventListener("click", fn);
        bar.appendChild(x);
        return x;
      }
      b("前の段落", "⏮", function () { move(-1); });
      playBtn = b("一時停止", "❚❚", function () { if (playing) pause(); else play(); });
      b("次の段落", "⏭", function () { move(1); });
      status = el("span", "tts-status");
      bar.appendChild(status);
      b("読み上げを終了", "✕", stop);
      document.body.appendChild(bar);
    }
    btn.addEventListener("click", function () {
      list = readingList(main);
      if (!list.length) return;
      if (!bar) makeBar();
      bar.hidden = false;
      // 少しでもスクロールしていれば、画面に見えている段落から読む
      index = 0;
      if (scrollY > 200) {
        for (var i = 0; i < list.length; i++) {
          if (list[i].el.getBoundingClientRect().bottom > 80) { index = i; break; }
        }
      }
      play();
    });
    // 本文の段落をダブルクリックすると、そこから読む(読み上げ中のみ)
    main.addEventListener("dblclick", function (e) {
      if (!bar || bar.hidden || !list) return;
      for (var i = 0; i < list.length; i++) {
        if (list[i].el.contains(e.target)) { index = i; play(); return; }
      }
    });
    addEventListener("pagehide", function () { synth.cancel(); });
  }

  function setupPageTools() {
    var main = document.querySelector("main");
    var text = main && main.querySelector(".page-head.hero .hero-text");
    if (!text) return;
    var tools = el("div", "page-tools");
    setupReader(main, tools);
    var print = el("button", "page-tool", '<span aria-hidden="true">⎙</span> 印刷');
    print.type = "button";
    print.title = "このページを印刷・PDFに保存";
    print.addEventListener("click", function () { window.print(); });
    tools.appendChild(print);
    if (reviewChapters.length) {
      var rv = el("button", "page-tool", '<span aria-hidden="true">✓</span> 復習モード');
      rv.type = "button";
      rv.title = "強調語だけを目立たせて復習する(章ごとに強調語の一覧も出ます)";
      rv.addEventListener("click", function () { setReview(!reviewOn()); });
      reviewSyncers.push(function () { rv.setAttribute("aria-pressed", reviewOn()); });
      tools.appendChild(rv);
    }
    setupMarks(main, tools);
    text.appendChild(tools);
  }

  // ---- しおり・学習メモ(ページ見出しの下のボタン。メモ欄は本文の下に開く) ----
  function setupMarks(main, tools) {
    var url = location.pathname;
    var mark = el("button", "page-tool");
    mark.type = "button";
    mark.title = "このページをしおりに追加・解除";
    mark.addEventListener("click", function () {
      var list = bookmarks();
      var at = -1;
      list.forEach(function (b, k) { if (b.url === url) at = k; });
      if (at >= 0) list.splice(at, 1); else list.push({ url: url, title: pageTitle(), lead: pageLead() });
      writeJSON(BM_KEY, list);
      changed();
    });

    var note = el("button", "page-tool");
    note.type = "button";
    note.setAttribute("aria-expanded", "false");
    note.setAttribute("aria-controls", "note-panel");
    note.innerHTML = '<span aria-hidden="true">✎</span> メモ';
    var panel = el("div", "note-panel");
    panel.id = "note-panel";
    panel.hidden = true;
    var label = el("label", "note-label", "このページのメモ");
    label.setAttribute("for", "note-text");
    var ta = el("textarea", "note-text");
    ta.id = "note-text";
    ta.rows = 5;
    ta.placeholder = "気づいたことや覚えておきたいことを書けます(自動で保存されます)";
    panel.appendChild(label);
    panel.appendChild(ta);
    panel.appendChild(el("p", "note-hint", "メモはこの端末のブラウザにだけ保存されます。ヘッダーの「しおり」で見返せます。"));
    note.addEventListener("click", function () {
      var open = panel.hidden;
      panel.hidden = !open;
      note.setAttribute("aria-expanded", open);
      if (open) ta.focus();
    });
    ta.addEventListener("input", function () {
      var all = notes();
      if (ta.value.trim()) all[url] = { title: pageTitle(), text: ta.value }; else delete all[url];
      writeJSON(NOTE_KEY, all);
      changed();
    });
    main.appendChild(panel);

    syncers.push(function () {
      var on = bookmarks().some(function (b) { return b.url === url; });
      mark.setAttribute("aria-pressed", on);
      mark.innerHTML = '<span aria-hidden="true">' + (on ? "★" : "☆") + "</span> しおり";
      var n = notes()[url];
      var has = !!(n && typeof n.text === "string" && n.text.trim());
      note.classList.toggle("has-note", has);
      if (document.activeElement !== ta) ta.value = has ? n.text : "";
    });
    tools.appendChild(mark);
    tools.appendChild(note);
  }

  // ---- 図の拡大表示(図の下のボタンで全画面にする。運用シナリオの構成演習は対象外) ----
  function setupFigures(main) {
    var figs = main.querySelectorAll("figure.figure");
    for (var i = 0; i < figs.length; i++) {
      var fig = figs[i];
      var svgEl = fig.querySelector("svg");
      if (!svgEl || svgEl.classList.contains("ex-canvas") || fig.closest(".ex-free")) continue;
      var bar = el("div", "fig-tools");
      var b = el("button", "page-tool fig-open-btn", '<span aria-hidden="true">⤢</span> 図を拡大して見る');
      b.type = "button";
      b.addEventListener("click", openFigure.bind(null, fig, svgEl, b));
      bar.appendChild(b);
      fig.appendChild(bar);
    }
  }
  function openFigure(fig, svgEl, opener) {
    var ov = el("div", "fig-overlay");
    ov.setAttribute("role", "dialog");
    ov.setAttribute("aria-modal", "true");
    ov.setAttribute("aria-label", "図の拡大表示");
    var head = el("div", "fig-overlay-head");
    var close = el("button", "fig-close", '<span aria-hidden="true">✕</span> 閉じる');
    close.type = "button";
    head.appendChild(close);
    var zoom = el("div", "fig-zoom");
    zoom.tabIndex = 0;
    zoom.setAttribute("role", "region");
    zoom.setAttribute("aria-label", "図(横にスクロールできます)");
    var copy = svgEl.cloneNode(true);
    copy.removeAttribute("style");
    copy.setAttribute("class", "fig-zoom-svg");
    zoom.appendChild(copy);
    ov.appendChild(head);
    ov.appendChild(zoom);
    var cap = fig.querySelector("figcaption");
    if (cap) {
      var capText = el("p", "fig-cap");
      capText.textContent = cap.textContent.trim();
      ov.appendChild(capText);
    }

    function done() {
      document.removeEventListener("keydown", onKey, true);
      document.documentElement.classList.remove("fig-open");
      ov.remove();
      opener.focus();
    }
    // Escape で閉じる。Tab は閉じるボタンと図の間だけで回す
    function onKey(e) {
      if (e.key === "Escape") { e.preventDefault(); done(); return; }
      if (e.key !== "Tab") return;
      var f = document.activeElement;
      if (e.shiftKey && f === close) { e.preventDefault(); zoom.focus(); }
      else if (!e.shiftKey && f === zoom) { e.preventDefault(); close.focus(); }
      else if (f !== close && f !== zoom) { e.preventDefault(); close.focus(); }
    }
    close.addEventListener("click", done);
    document.body.appendChild(ov);
    document.documentElement.classList.add("fig-open");
    document.addEventListener("keydown", onKey, true);
    close.focus();
  }

  // ---- 折りたたみ共通:印刷では全部開き、目次・リンクで閉じた章や節へ飛んだときは開く ----
  var allFolds = [];  // 章(h2)と節(h3)の details。JavaScript が作ったものだけ
  var foldHooked = false;
  function openAncestors(t) {
    for (var p = t && t.closest("details"); p; p = p.parentElement && p.parentElement.closest("details")) p.open = true;
  }
  function openHash() {
    var t = null;
    try { t = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1))); } catch (e) {}
    openAncestors(t);
  }
  function hookFolds() {
    if (foldHooked) return;
    foldHooked = true;
    var before = null;
    addEventListener("beforeprint", function () {
      before = allFolds.map(function (d) { return d.open; });
      allFolds.forEach(function (d) { d.open = true; });
    });
    addEventListener("afterprint", function () {
      if (before) for (var k = 0; k < allFolds.length; k++) allFolds[k].open = before[k];
      before = null;
    });
    openHash();
    addEventListener("hashchange", openHash);
    // 同じ場所へのリンクをもう一度押したとき(hashchange が起きない)も、閉じた章を開く
    document.addEventListener("click", function (e) {
      var a = e.target.closest && e.target.closest("a[href*='#']");
      if (!a || a.pathname !== location.pathname || !a.hash) return;
      var t = null;
      try { t = document.getElementById(decodeURIComponent(a.hash.slice(1))); } catch (x) {}
      openAncestors(t);
    });
  }

  // ---- 長いページの2章:節(h3)ごとに開閉できる(節が5つ以上のとき。本文は変えず details で包む) ----
  function setupFolds(main) {
    var chapters = main.querySelectorAll("section.chapter");
    var ch = null;
    for (var c = 0; c < chapters.length && !ch; c++) {
      var h = chapters[c].querySelector("h2");
      if (h && /^2[.．]/.test(h.textContent.trim())) ch = chapters[c];
    }
    if (!ch) return;
    var h3s = ch.querySelectorAll(":scope > h3");
    if (h3s.length < 5) return;
    var folds = [];
    for (var i = 0; i < h3s.length; i++) {
      var d = el("details", "fold");
      d.open = true;
      var s = el("summary");
      var h3 = h3s[i];
      h3.parentNode.insertBefore(d, h3);
      s.appendChild(h3);
      d.appendChild(s);
      // 次の節(h3)までを、この節の本文として包む
      for (var nx = d.nextElementSibling; nx && nx.tagName !== "H3";) {
        var next = nx.nextElementSibling;
        d.appendChild(nx);
        nx = next;
      }
      folds.push(d);
    }
    function setAll(on) { for (var k = 0; k < folds.length; k++) folds[k].open = on; }
    var tools = el("div", "fold-tools");
    var openAll = el("button", "page-tool", "すべて開く");
    var closeAll = el("button", "page-tool", "すべて閉じる");
    openAll.type = closeAll.type = "button";
    openAll.addEventListener("click", function () { setAll(true); });
    closeAll.addEventListener("click", function () { setAll(false); });
    tools.appendChild(openAll);
    tools.appendChild(closeAll);
    ch.insertBefore(tools, folds[0]);

    allFolds = allFolds.concat(folds);
    hookFolds();
  }

  // ---- 章(h2)ごとに開閉できる(本文は変えず、見出しを summary にして details で包む) ----
  function setupChapterFolds(main) {
    if (main.classList.contains("booklet") || main.classList.contains("quiz-page")) return;
    var tools = main.querySelector(".page-head .page-tools");
    if (!tools) return;
    var all = main.querySelectorAll(":scope > section.chapter:not(.graph-chapter)");
    // 運用シナリオの構成演習(2章)は、sim.js が中身を組み替えるので折りたたまない
    var skip = null;
    for (var i = 0; i < all.length; i++) if (all[i].querySelector(".ex-item")) skip = all[i];
    var chapters = [];
    for (i = 0; i < all.length; i++) {
      if (all[i] === skip || !all[i].querySelector(":scope > h2")) continue;
      chapters.push(all[i]);
    }
    if (chapters.length < 2) return;
    var folds = [];
    chapters.forEach(function (sec) {
      var h2 = sec.querySelector(":scope > h2");
      var d = el("details", "chap-fold");
      d.open = true;
      var s = el("summary");
      sec.insertBefore(d, h2);
      s.appendChild(h2);
      d.appendChild(s);
      for (var nx = d.nextElementSibling; nx;) {
        var next = nx.nextElementSibling;
        d.appendChild(nx);
        nx = next;
      }
      folds.push(d);
    });
    function setAll(on) {
      folds.forEach(function (d) { d.open = on; });
      // すべて開くときは、2章の節(h3)の折りたたみも開く
      if (on) allFolds.forEach(function (d) { d.open = true; });
    }
    var openAll = el("button", "page-tool", '<span aria-hidden="true">▾</span> 章をすべて開く');
    var closeAll = el("button", "page-tool", '<span aria-hidden="true">▸</span> 章をすべて閉じる');
    openAll.type = closeAll.type = "button";
    openAll.addEventListener("click", function () { setAll(true); });
    closeAll.addEventListener("click", function () { setAll(false); });
    tools.appendChild(openAll);
    tools.appendChild(closeAll);
    allFolds = allFolds.concat(folds);
    hookFolds();
  }

  // ---- 読書の進捗バー(ページ上部)と、前回の位置から再開 ----
  // 位置は「いちばん近い見出しの id と、そこからのずれ」で保存する(文字サイズや表示の違いでずれにくい)。
  // 保存は localStorage の {ページのパス: {h, o, y, r, t}}。h=見出しの id、o=見出しからのずれ(px)、
  // y=保存時のスクロール量(px)、r=読み進めた割合(0〜1)、t=保存時刻。新しい順に READPOS_MAX ページぶんだけ残す
  var READPOS_KEY = "aws-textbook-readpos", READPOS_MAX = 300;
  function readPositions() {
    var v = readJSON(READPOS_KEY, {});
    return v && typeof v === "object" && !Array.isArray(v) ? v : {};
  }
  function setupProgress(main) {
    var bar = el("div", "read-progress", '<div class="read-progress-bar"></div>');
    bar.setAttribute("aria-hidden", "true");
    document.body.appendChild(bar);
    var fill = bar.firstChild;
    var url = location.pathname;
    var reduce = window.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
    var started = Date.now();

    function scrollTop() { return window.pageYOffset || document.documentElement.scrollTop || 0; }
    // 本文の末尾が画面の下に来る位置までを、読む範囲(100%)とする。運用シナリオの「解説を読む」の切り替えで高さが変わっても、その時点の高さで測る
    function range() { return main.getBoundingClientRect().bottom + scrollTop() - window.innerHeight; }
    function ratio() {
      var end = range();
      return end > 40 ? Math.max(0, Math.min(1, scrollTop() / end)) : 0;
    }
    function visible(e) { return e.getClientRects().length > 0; }
    function headings() { return main.querySelectorAll("h2[id], h3[id], h4[id]"); }
    function headingText(h) {
      var c = h.cloneNode(true);
      Array.prototype.forEach.call(c.querySelectorAll(".anchor"), function (a) { a.parentNode.removeChild(a); });
      return c.textContent.replace(/\s+/g, " ").trim();
    }
    function headingY(h) { return h.getBoundingClientRect().top + scrollTop() + Math.min(saved.o || 0, window.innerHeight * 1.5); }

    // -- 位置の保存 --
    var pending = false;  // 「前回の続きから読む」を出している間は保存しない(前回の位置を上書きしないため)
    var saveTimer = 0;
    function save() {
      clearTimeout(saveTimer);
      var y = scrollTop();
      // 先頭付近は保存しない(前回の位置を残す)。高さがまだ足りない(参考書の読み込み前など)ときも保存しない
      if (pending || y < window.innerHeight * 0.6 || range() <= 40) return;
      var cur = null, hs = headings();
      for (var i = 0; i < hs.length; i++) {
        if (!visible(hs[i])) continue;
        if (hs[i].getBoundingClientRect().top <= 40) cur = hs[i]; else break;
      }
      var all = readPositions();
      all[url] = {
        h: cur ? cur.id : "", o: cur ? Math.round(-cur.getBoundingClientRect().top) : 0,
        y: Math.round(y), r: Math.round(ratio() * 1000) / 1000, t: Date.now()
      };
      var keys = Object.keys(all);
      if (keys.length > READPOS_MAX) {
        keys.sort(function (a, b) { return ((all[b] && all[b].t) || 0) - ((all[a] && all[a].t) || 0); });
        for (var k = READPOS_MAX; k < keys.length; k++) delete all[keys[k]];
      }
      writeJSON(READPOS_KEY, all);
    }

    // -- スクロールに合わせたバーの更新と、位置の保存 --
    var ticking = false;
    function update() {
      ticking = false;
      fill.style.transform = "scaleX(" + ratio() + ")";
      bar.classList.toggle("is-off", range() <= 40);
      if (resume) checkResume();
      clearTimeout(saveTimer);
      saveTimer = setTimeout(save, 600);
    }
    function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll);
    addEventListener("pagehide", save);
    document.addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden") save(); });

    // -- 前回の位置から再開(ボタンを出すだけで、自動ではスクロールしない) --
    var resume = null, resumeEl = null, saved = null, decided = false, observer = null;
    function stopObserver() { if (observer) { observer.disconnect(); observer = null; } }
    function target() {
      // 戻り値: {y: スクロール量} / {hash: 非表示の章(運用シナリオの解説)の見出し} / null(まだ決められない)
      var h = saved.h && document.getElementById(saved.h);
      if (h && main.contains(h)) {
        if (visible(h)) return { y: Math.round(headingY(h)) };
        if (h.closest("[hidden]")) return { hash: saved.h };
        if (h.closest("details")) return { y: Math.round(saved.y || 0), open: h };
      } else if (saved.h && main.hasAttribute("data-incl") && Date.now() - started < 8000) {
        return null;  // 参考書は本文が後から入るので、読み込みを待つ
      }
      var end = range();
      return end > 40 ? { y: Math.round(saved.r * end) } : null;
    }
    function hideResume() {
      pending = false;
      resume = null;
      stopObserver();
      if (resumeEl && resumeEl.parentNode) resumeEl.parentNode.removeChild(resumeEl);
      resumeEl = null;
    }
    function checkResume() {
      var vp = window.innerHeight, y = scrollTop();
      if (resume.hash ? y > vp * 1.5 : y > Math.min(resume.y - vp * 0.3, vp * 1.5)) hideResume();
    }
    function showResume(t, label) {
      resume = t;
      pending = true;
      resumeEl = el("div", "read-resume");
      resumeEl.setAttribute("role", "region");
      resumeEl.setAttribute("aria-label", "前回の位置から再開");
      var go = el("button", "read-resume-go", "<b>前回の続きから読む</b>" + (label ? '<span class="read-resume-where"></span>' : ""));
      go.type = "button";
      if (label) go.querySelector(".read-resume-where").textContent = label;
      var close = el("button", "read-resume-close", "×");
      close.type = "button";
      close.setAttribute("aria-label", "閉じる");
      go.addEventListener("click", function () {
        var t2 = resume;
        hideResume();
        if (t2.hash) { location.hash = "#" + t2.hash; return; }  // 運用シナリオの解説など、非表示の章へは sim.js が表示を切り替える
        var h = saved.h && document.getElementById(saved.h);
        // 閉じている章・節(折りたたみ)の中なら、開いてから移る
        for (var p = h && h.closest("details"); p; p = p.parentElement && p.parentElement.closest("details")) p.open = true;
        var hv = h && visible(h);
        window.scrollTo({ top: Math.max(0, Math.round(hv ? headingY(h) : t2.y)), behavior: reduce.matches ? "auto" : "smooth" });
        if (hv) { h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); }
      });
      close.addEventListener("click", function () { hideResume(); save(); });
      resumeEl.appendChild(go);
      resumeEl.appendChild(close);
      document.body.appendChild(resumeEl);
    }
    function tryResume() {
      if (decided) return;
      var t = target();
      if (!t) return;
      decided = true;
      stopObserver();
      var vp = window.innerHeight, y = scrollTop();
      // 先頭に近い位置・読み終えた位置・すでに近くまで読み進めている(ブラウザの位置の復元など)ときは出さない
      var far = t.hash ? y < vp : t.y >= vp && y < t.y - vp * 0.5;
      if (saved.r >= 0.95 || !far) return;
      var h = saved.h && document.getElementById(saved.h);
      showResume(t, h ? headingText(h) : "");
    }
    var all = readPositions();
    saved = all[url];
    if (saved && typeof saved === "object" && typeof saved.r === "number" && !location.hash && (main.querySelector("h2") || main.hasAttribute("data-incl"))) {
      var run = function () { setTimeout(tryResume, 300); };
      // 参考書など本文が後から入るページに備えて、高さが変わるたびに判定し直す(8秒で打ち切る)
      if (window.ResizeObserver) {
        observer = new ResizeObserver(function () { if (document.readyState === "complete") tryResume(); });
        observer.observe(main);
        setTimeout(function () { started = 0; tryResume(); }, 8200);
      }
      if (document.readyState === "complete") run(); else addEventListener("load", run);
    }
    update();
  }

  // ---- 用語のポップアップ ----
  function setupPopups() {
    var main = document.querySelector("main");
    if (!main || !main.querySelector("section.chapter")) return;
    var links = Array.prototype.filter.call(main.querySelectorAll("section.chapter a[href]"), function (a) {
      return !a.closest(".backlinks, .graph-chapter, .page-toc, .anchor") && !a.classList.contains("anchor");
    });
    if (!links.length) return;
    var s = document.createElement("script");
    s.src = base + "js/glossary.js";
    s.onload = function () { attach(links, window.AWSB_GLOSSARY || {}); };
    document.head.appendChild(s);
  }

  function attach(links, data) {
    var self = location.pathname.replace(/^.*\/((?:services|terms)\/[\w-]+)\.html$/, "$1");
    var pop = el("div", "term-pop");
    pop.setAttribute("role", "tooltip");
    pop.id = "term-pop";
    pop.hidden = true;
    document.body.appendChild(pop);
    var current = null, showTimer = 0, hideTimer = 0, lastTouch = 0;

    function keyOf(a) {
      var m = a.pathname.match(/\/((?:services|terms)\/[\w-]+)\.html$/);
      return m && m[1] !== self && data[m[1]] ? m[1] : null;
    }
    function esc(t) { return t.replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
    function show(a) {
      clearTimeout(hideTimer);
      var d = data[a.getAttribute("data-pop")];
      current = a;
      pop.innerHTML = '<div class="term-pop-head"><span class="badge">' + esc(d.c) + "</span>" +
        (d.i ? '<img src="' + base + "icons/services/" + a.getAttribute("data-pop").split("/")[1] + '.svg" alt="" width="20" height="20">' : "") +
        "<strong>" + esc(d.t) + "</strong></div>" + (d.d ? "<p>" + esc(d.d) + "</p>" : "") +
        '<a class="term-pop-go" href="' + a.href + '">ページを開く →</a>';
      pop.hidden = false;
      a.setAttribute("aria-describedby", "term-pop");
      var r = a.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
      var left = Math.max(8, Math.min(r.left + scrollX, scrollX + document.documentElement.clientWidth - w - 8));
      var top = r.bottom + scrollY + 6;
      if (r.bottom + h + 12 > innerHeight && r.top - h - 6 > 0) top = r.top + scrollY - h - 6;
      pop.style.left = left + "px";
      pop.style.top = top + "px";
    }
    function hide() {
      clearTimeout(showTimer);
      pop.hidden = true;
      if (current) current.removeAttribute("aria-describedby");
      current = null;
    }
    function later() { clearTimeout(showTimer); hideTimer = setTimeout(hide, 200); }

    links.forEach(function (a) {
      var k = keyOf(a);
      if (!k) return;
      a.setAttribute("data-pop", k);
      a.classList.add("has-pop");
      a.addEventListener("pointerdown", function (e) { if (e.pointerType === "touch") lastTouch = Date.now(); });
      a.addEventListener("mouseenter", function () {
        if (Date.now() - lastTouch < 800) return;
        clearTimeout(hideTimer);
        showTimer = setTimeout(function () { show(a); }, 300);
      });
      a.addEventListener("mouseleave", later);
      a.addEventListener("focus", function () { if (Date.now() - lastTouch > 800) show(a); });
      a.addEventListener("blur", later);
      // スマホ:1回目のタップで説明を出し、もう1回タップするとページを開く
      a.addEventListener("click", function (e) {
        if (Date.now() - lastTouch < 800 && current !== a) { e.preventDefault(); show(a); }
      });
    });
    pop.addEventListener("mouseenter", function () { clearTimeout(hideTimer); });
    pop.addEventListener("mouseleave", later);
    pop.addEventListener("focusout", function (e) { if (!pop.contains(e.relatedTarget)) later(); });
    document.addEventListener("click", function (e) {
      if (current && !pop.contains(e.target) && e.target.closest("a") !== current) hide();
    });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") hide(); });
    addEventListener("scroll", function () { if (current && Date.now() - lastTouch > 800) hide(); }, { passive: true });
  }

  function init() {
    reviewChapters = findReviewChapters(document.querySelector("main"));
    apply();
    setupHeader();
    setupPageTools();
    setupPopups();
    var main = document.querySelector("main");
    if (main) { setupFigures(main); setupFolds(main); setupChapterFolds(main); buildReviewLists(); setupProgress(main); }
    reviewSyncers.forEach(function (f) { f(); });
    addEventListener("aws-textbook-change", syncAll);
    addEventListener("storage", function (e) { if (e.key === BM_KEY || e.key === NOTE_KEY) syncAll(); });
    syncAll();
    // マイページ(しおり・メモの一覧・書き出し・読み込み)は、#my-root があるページだけ読み込む
    if (document.getElementById("my-root")) {
      var s = document.createElement("script");
      s.src = base + "js/mypage.js";
      document.head.appendChild(s);
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
