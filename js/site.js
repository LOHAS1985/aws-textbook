// 全ページ共通の読みやすさ・使いやすさの機能(直接編集する)。
// ・表示設定(テーマ・文字サイズ・説明の詳しさ・読み上げの速さと声):ヘッダーの「Aa」ボタン。設定は localStorage に保存し、
//   テーマ・文字サイズ・説明の詳しさは各ページの <head> の小さなスクリプトが描画前に反映する。
//   説明の詳しさ(初学者向け/標準/上級者向け)は html の data-level に反映し、本文の class="adv"(上級者向け)・class="basic"(初学者向け)を
//   CSS で出し分ける(既定の「標準」は全部表示。印刷・まとめ冊子・参考書は常に全部表示)
// ・読みやすさの設定(フォントの種類・行間・本文の幅・文字間隔・ディスレクシア向け):表示設定のパネルに並ぶ。html の data-font・data-lh・
//   data-width・data-ls・data-dys に反映し、CSS(style.css の「読みやすさの設定」)が見た目を変える。外部フォントは読み込まず、端末にある書体を指定する。
//   既定は何も付けず今までの見た目。印刷は常に既定。描画前の反映は <head> の小さなスクリプト(build.py)
// ・検索:ヘッダーの虫めがねでトップの全ページ検索へ。「/」キーでも移動する
// ・読み上げ・印刷:サービス・用語・運用シナリオなどのページ見出しの下にボタンを出す。読み上げは、読んでいる文・語のハイライト、
//   各章の「この章を読む」、画面下のミニコントローラー(一時停止・段落スキップ・速さ 0.75〜2.0倍・声の選択)を備える(「読み上げ」ブロックの先頭のコメントを参照)
// ・用語のポップアップ:本文中のサービス・用語へのリンクに、マウスを重ねる(スマホは1回タップ)と説明を出す
//   (内容は build.py が作る js/glossary.js)
// ・しおり・学習メモ:ページ見出しの下のボタン。localStorage に保存し、ヘッダーの「しおり」からマイページ(js/mypage.js)で見返す
// ・図の拡大・全画面表示:図の下のボタンか図の押下でモーダルに広げる(拡大縮小・ピンチ・ダブルタップ・Fullscreen API)。長いページの2章は、節(h3)ごとに開閉できる
// ・章の折りたたみ:章(h2)の見出しを押すと本文を開閉できる。ページ見出しの下のボタンで、章をまとめて開く・閉じる(印刷は全部開く)
// ・読書の進捗バー:ページ上部に細く固定表示し、スクロール量に応じて伸びる(印刷では出さない)。
//   あわせて、ページごとの読んだ位置を localStorage に保存し、再訪時に「前回の続きから読む」ボタンを出す(自動ではスクロールしない)
// ・高コントラスト・色以外での区別:テーマに「高コントラスト」(黒地に白文字。自動のときは端末の prefers-contrast: more に従う)を追加し、
//   「色以外でも区別する」(図の成功・失敗などを枠の形と記号で、強調を下線でも示す。既定はオフ。高コントラストでは常にオン)を設定できる。
//   html の data-theme="contrast"・data-contrast・data-cvd に反映する(CSS は style.css 末尾のブロック)。印刷は既定の見た目
// ・復習モード:強調(strong・strong.em)の語だけを目立たせ、他の本文を薄くする。章ごとに「この章の強調語」の一覧も出す(設定は localStorage に保存。既定はオフ。印刷・まとめ冊子・問題集・参考書・運用シナリオの構成演習の章は対象外)
// ・本文へのマーカー:文章を選ぶと小さなバーが出て、4色のマーカーを引ける。ページごとに localStorage へ保存し、再訪時に復元する。
//   一覧・全消去はページ見出しの下の「マーカー」と表示設定パネルから(印刷でもマーカーは出す)
// ・選択した文章へのメモ:選択ツールバーの「メモ」で、選んだ文章に短いメモ(複数行可)を付ける。メモの付いた文章には点線の下線と鉛筆の印が出て、
//   押すとメモの表示・編集・削除ができる。保存は localStorage の aws-textbook-textnotes。一覧は見出しの下の「文章メモ」とマイページ(印刷には出さない)
// ・スワイプでの前後ページ移動:スマホ(タッチ端末)で本文を左右にスワイプすると「前へ/次へ」のページへ移動する(離したあとに短い確認を出し、取り消せる。
//   表・図・コード・画面の左右の端・構成演習の章などでは無効。表示設定の「スワイプでページ移動」でオフにできる)
// ・下部ナビゲーション:スマホ幅(720px以下)だけ、画面の下に固定のバー(前へ・目次・検索・表示設定・次へ)を出す(setupBottomNav。独立した機能)。
//   下にスクロールすると隠れ、上にスクロールすると出る。入力欄にフォーカス中・文章の選択中・運用シナリオの構成演習が見えている間は隠す。
//   表示設定の「下部ナビゲーション」でオフにできる(prefs.bnav = "off")。CSS は style.css 末尾のブロックと CSS 変数 --bottom-nav-h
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
  var THEMES = [["", "自動"], ["light", "ライト"], ["dark", "ダーク"], ["contrast", "高コントラスト"]];
  var SIZES = [["s", "小"], ["", "標準"], ["l", "大"], ["xl", "特大"]];
  var LEVELS = [["beginner", "初学者向け"], ["", "標準"], ["advanced", "上級者向け"]];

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

  // ---- 高コントラスト・色以外での区別(独立した機能。CSS は style.css 末尾のブロック) ----
  // html の data-contrast:テーマが「高コントラスト」、または自動で端末が prefers-contrast: more のとき
  // html の data-cvd:表示設定「色以外でも区別する」がオン、または高コントラストのとき(図の記号・枠の形・下線などを出す)
  var contrastQuery = window.matchMedia ? window.matchMedia("(prefers-contrast: more)") : null;
  function contrastOn() {
    return prefs.theme === "contrast" || (!prefs.theme && !!contrastQuery && contrastQuery.matches);
  }
  function applyContrast() {
    var hc = contrastOn();
    if (hc) root.setAttribute("data-contrast", "1"); else root.removeAttribute("data-contrast");
    if (hc || prefs.cvd === "1") root.setAttribute("data-cvd", "1"); else root.removeAttribute("data-cvd");
  }
  if (contrastQuery && contrastQuery.addEventListener) contrastQuery.addEventListener("change", applyContrast);

  function apply() {
    applyReadability();
    applyContrast();
    bnApply();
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
        m.setAttribute("media", (prefs.theme === "dark" || prefs.theme === "contrast") === dark ? "all" : "not all");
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
    btn.title = "表示設定(テーマ・文字サイズ・説明の詳しさ・フォント・行間・本文の幅・読み上げの速さと声)";
    var panel = el("div", "prefs-panel");
    panel.hidden = true;
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-label", "表示設定");
    panel.appendChild(choiceRow("テーマ", "theme", THEMES));
    var cvdRow = choiceRow("色以外でも区別する", "cvd", [["", "オフ"], ["1", "オン"]]);
    cvdRow.appendChild(el("span", "prefs-hint", "図を枠の形と記号(✓ ✕ ★ ▶)でも区別し、強調に下線を付けます。高コントラストでは常にオン。"));
    panel.appendChild(cvdRow);
    panel.appendChild(choiceRow("文字サイズ", "size", SIZES));
    var levelRow = choiceRow("説明の詳しさ", "level", LEVELS);
    levelRow.appendChild(el("span", "prefs-hint", "初学者向けは試験向けの詳しい説明を、上級者向けは入門の補足を隠します。標準はすべて表示します。"));
    panel.appendChild(levelRow);
    addReadabilityRows(panel);
    if (ttsOK) ttsPrefsRows(panel);
    panel.appendChild(bnavPrefRow());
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

  // ---- 読み上げ(位置のハイライト・章単位の再生・速さと声の選択。ここだけで完結する独立したブロック) ----
  // ・読む単位は「段落」(見出し・p・li・dt・dd・図の説明・表の1行)。段落はさらに文(長い文は読点)で区切り、1文ずつ読み上げる
  //   (Chrome で長い文が15秒ほどで止まる不具合を避けるため)。読み上げの位置(boundary イベント)が取れる環境では語も強調する
  // ・位置の強調は CSS Custom Highlight API(::highlight(tts-sentence)・::highlight(tts-word))。本文の DOM は書き換えない。
  //   使えない環境では、読んでいる段落に class="tts-now" を付けるだけ(段落単位)
  // ・読まないもの:図(SVG。説明文 figcaption は読む)・コード・折りたたまれた章/節の本文・説明の詳しさの設定で隠れた段落・閉じたタブ
  //   (運用シナリオの解説は「解説を読む」を開いたときだけ)。「この章を読む」は閉じた章を開いてから読む
  var BLOCKS = "h2, h3, h4, p, li, dt, dd, figcaption, tr";
  var SKIP = ".backlinks, .graph-chapter, .page-toc, pre, svg, .ex-tabs, .ex-free, .anchor, .tts-chap";
  var TTS_NEST = "ul, ol, p, table, figure, dl, div, pre, svg, details, button, select, textarea, input, script, style, .anchor, .tts-chap";
  var TTS_NEST_ROW = "svg, button, select, textarea, input, script, style, .anchor";
  var TTS_MIN = 0.75, TTS_MAX = 2, TTS_STEP = 0.05;
  var ttsOK = false;       // 読み上げが使える環境か(使えないときはボタンも設定も出さない)
  var ttsVoices = [];      // 日本語(ja)の声
  var ttsSyncers = [];     // 速さ・声が変わったとき、設定パネルとミニコントローラーの表示を合わせる関数
  var ttsReader = null;    // setupReader が作る操作(章ごとのボタンが使う)

  function ttsInit() {
    ttsOK = "speechSynthesis" in window && typeof window.SpeechSynthesisUtterance !== "undefined";
    if (!ttsOK) return;
    ttsLoadVoices();
    try {
      window.speechSynthesis.addEventListener("voiceschanged", function () { ttsLoadVoices(); ttsSync(); });
    } catch (e) {}
  }
  function ttsLoadVoices() {
    var vs = [];
    try { vs = window.speechSynthesis.getVoices() || []; } catch (e) {}
    ttsVoices = Array.prototype.filter.call(vs, function (v) { return /^ja([-_]|$)/i.test(v.lang || ""); });
  }
  function ttsSync() { for (var i = 0; i < ttsSyncers.length; i++) ttsSyncers[i](); }
  function ttsRate() {
    var r = parseFloat(prefs.rate);
    if (!(r > 0)) r = 1;
    return Math.min(TTS_MAX, Math.max(TTS_MIN, r));
  }
  function ttsSetRate(v) {
    v = Math.min(TTS_MAX, Math.max(TTS_MIN, Math.round(v / TTS_STEP) * TTS_STEP));
    v = Number(v.toFixed(2));
    if (v === 1) delete prefs.rate; else prefs.rate = String(v);
    save(prefs);
    ttsSync();
  }
  function ttsVoice() {
    var i;
    if (prefs.voice) for (i = 0; i < ttsVoices.length; i++) if (ttsVoices[i].voiceURI === prefs.voice) return ttsVoices[i];
    for (i = 0; i < ttsVoices.length; i++) if (ttsVoices[i].localService) return ttsVoices[i];
    return ttsVoices[0] || null;
  }

  // 速さ(0.75〜2.0倍を0.05刻み)。表示設定のパネルとミニコントローラーで同じ値を共有する
  function ttsRateInput() {
    var box = el("div", "tts-rate");
    var minus = el("button", "tts-step", "−"), plus = el("button", "tts-step", "+");
    var inp = el("input"), out = el("output", "tts-rate-val");
    minus.type = plus.type = "button";
    minus.setAttribute("aria-label", "読み上げを遅くする");
    plus.setAttribute("aria-label", "読み上げを速くする");
    inp.type = "range";
    inp.min = TTS_MIN; inp.max = TTS_MAX; inp.step = TTS_STEP;
    inp.setAttribute("aria-label", "読み上げの速さ(0.75〜2.0倍)");
    minus.addEventListener("click", function () { ttsSetRate(ttsRate() - TTS_STEP); });
    plus.addEventListener("click", function () { ttsSetRate(ttsRate() + TTS_STEP); });
    inp.addEventListener("input", function () { ttsSetRate(parseFloat(inp.value)); });
    box.appendChild(minus);
    box.appendChild(inp);
    box.appendChild(plus);
    box.appendChild(out);
    ttsSyncers.push(function () {
      var r = ttsRate();
      inp.value = r;
      out.textContent = r.toFixed(2).replace(/(\.\d)0$/, "$1") + "倍";
      inp.setAttribute("aria-valuetext", out.textContent);
    });
    return box;
  }
  // 声(端末にある日本語の声から選ぶ。声が見つからないときは行ごと出さない)
  function ttsVoiceSelect() {
    var sel = el("select", "tts-voice");
    sel.setAttribute("aria-label", "読み上げの声");
    sel.addEventListener("change", function () {
      if (sel.value) prefs.voice = sel.value; else delete prefs.voice;
      save(prefs);
      ttsSync();
    });
    ttsSyncers.push(function () {
      sel.innerHTML = "";
      var auto = el("option", "", "自動");
      auto.value = "";
      sel.appendChild(auto);
      ttsVoices.forEach(function (v) {
        var o = el("option");
        o.value = v.voiceURI;
        o.textContent = v.name + (v.localService ? "" : "(オンライン)");
        sel.appendChild(o);
      });
      sel.value = prefs.voice && ttsVoices.some(function (v) { return v.voiceURI === prefs.voice; }) ? prefs.voice : "";
      if (sel.parentNode) sel.parentNode.hidden = !ttsVoices.length;
    });
    return sel;
  }
  function ttsPrefsRows(panel) {
    var row = el("div", "prefs-row");
    row.appendChild(el("span", "prefs-label", "読み上げの速さ"));
    row.appendChild(ttsRateInput());
    row.appendChild(el("span", "prefs-hint", "0.75〜2.0倍。読み上げ中に変えると、次の文から反映します。"));
    panel.appendChild(row);
    var vrow = el("div", "prefs-row tts-voice-row");
    vrow.appendChild(el("span", "prefs-label", "読み上げの声(日本語)"));
    vrow.appendChild(ttsVoiceSelect());
    panel.appendChild(vrow);
    ttsSync();
  }

  // 要素が今読める状態か(折りたたみ・隠れた段落・閉じたタブは読まない。節の見出し=summary の中は読む)
  function ttsVisible(e) {
    if (e.closest("[hidden]")) return false;
    for (var p = e.closest("details"); p; p = p.parentElement && p.parentElement.closest("details")) {
      if (!p.open) {
        var s = e.closest("summary");
        if (!(s && s.parentNode === p)) return false;
      }
    }
    var lv = e.closest(".adv, .basic");  // 説明の詳しさの設定で隠れている段落
    if (lv && getComputedStyle(lv).display === "none") return false;
    return e.getClientRects().length > 0;
  }

  // 読む段落の一覧。root の中を上から順に。ページ全体のときは、先頭にページの題名と一言説明を入れる
  function ttsUnits(root, page) {
    var list = [];
    if (page) {
      var h1 = root.querySelector(".page-head h1");
      if (h1) list.push({ el: h1, parts: [h1, root.querySelector(".page-head .lead")] });
    }
    var found = root.querySelectorAll((page ? "section.chapter " : "") + ":is(" + BLOCKS + ")");
    for (var i = 0; i < found.length; i++) {
      var e = found[i];
      if (e.closest(SKIP) || e.closest("tr") && e.tagName !== "TR") continue;
      if (!ttsVisible(e)) continue;
      list.push({ el: e, parts: [e] });
    }
    return list;
  }

  // 段落の文字列を作る。空白は1つにまとめ、文字ごとに「どのテキストノードの何文字目か」を覚える(強調の範囲を作るため)
  function ttsBuild(unit) {
    var e = unit.el, row = e.tagName === "TR";
    var buf = [], nodes = [], offs = [], prevSpace = true, pendingSep = null, lastCell = null;
    function virtual(str) {
      if (!buf.length) return;
      var n = nodes[nodes.length - 1], o = offs[offs.length - 1];
      for (var k = 0; k < str.length; k++) { buf.push(str.charAt(k)); nodes.push(n); offs.push(o); }
      prevSpace = false;
    }
    function trim() { while (buf.length && buf[buf.length - 1] === " ") { buf.pop(); nodes.pop(); offs.pop(); } }
    unit.parts.forEach(function (part, pi) {
      if (!part) return;
      if (pi > 0 && buf.length) { trim(); if (!/[。.!?！？]$/.test(buf.join(""))) virtual("。"); }
      var w = document.createTreeWalker(part, NodeFilter.SHOW_TEXT, {
        acceptNode: function (n) {
          for (var p = n.parentNode; p && p !== part && p !== e.parentNode; p = p.parentNode) {
            if (p.nodeType === 1 && p.matches(row ? TTS_NEST_ROW : TTS_NEST)) return NodeFilter.FILTER_REJECT;
          }
          return NodeFilter.FILTER_ACCEPT;
        }
      });
      for (var n = w.nextNode(); n; n = w.nextNode()) {
        var cell = row ? n.parentNode.closest("th, td") : null;
        if (row && cell !== lastCell) { lastCell = cell; pendingSep = "、"; }
        var d = n.data;
        for (var i = 0; i < d.length; i++) {
          var ch = d.charAt(i);
          if (/\s/.test(ch)) {
            if (prevSpace || pendingSep) continue;
            ch = " ";
            prevSpace = true;
          } else {
            if (pendingSep) { trim(); virtual(pendingSep); pendingSep = null; }
            prevSpace = false;
          }
          buf.push(ch); nodes.push(n); offs.push(i);
        }
      }
    });
    trim();
    var text = buf.join("");
    return { unit: unit, text: text, nodes: nodes, offs: offs, chunks: ttsChunks(text) };
  }

  // 文(。！？や「. 」)ごとに区切る。90文字を超える文は読点で区切る。読む文字(かな・漢字・英数字)が無い切れ端は捨てる
  function ttsChunks(text) {
    var out = [], start = 0, i, n = text.length;
    function add(s, e) {
      while (s < e && /\s/.test(text.charAt(s))) s++;
      while (e > s && /\s/.test(text.charAt(e - 1))) e--;
      if (e <= s) return;
      if (e - s > 90) {
        var cut = -1;
        for (var k = s + 30; k < s + 90 && k < e; k++) if (/[、,，]/.test(text.charAt(k))) cut = k + 1;
        if (cut < 0) cut = s + 90;
        add(s, cut);
        add(cut, e);
        return;
      }
      if (/[0-9A-Za-z\u00c0-\u024f\u3040-\u30ff\u3400-\u9fff\uff10-\uff5a]/.test(text.slice(s, e))) out.push([s, e]);
    }
    for (i = 0; i < n; i++) {
      var c = text.charAt(i);
      var end = /[。！？!?]/.test(c) || c === "." && (i + 1 >= n || /\s/.test(text.charAt(i + 1))) && !/[0-9０-９]/.test(text.charAt(i - 1));  // 「3. 見出し」の番号では区切らない
      if (!end) continue;
      while (i + 1 < n && /[。！？!?.」』)）]/.test(text.charAt(i + 1))) i++;
      add(start, i + 1);
      start = i + 1;
    }
    add(start, n);
    return out;
  }

  var ttsHasHL = typeof window.Highlight !== "undefined" && !!window.CSS && !!CSS.highlights;
  function ttsHL(name, range) {
    if (!ttsHasHL) return;
    try {
      if (range) CSS.highlights.set(name, new Highlight(range)); else CSS.highlights["delete"](name);
    } catch (e) {}
  }
  function ttsRange(b, s, e) {
    if (e <= s || !b.nodes[s] || !b.nodes[e - 1]) return null;
    try {
      var r = document.createRange();
      r.setStart(b.nodes[s], b.offs[s]);
      r.setEnd(b.nodes[e - 1], b.offs[e - 1] + 1);
      return r;
    } catch (x) { return null; }
  }
  var ttsSegmenter = null;
  function ttsWordEnd(text, at, limit) {
    if (ttsSegmenter === null) {
      try { ttsSegmenter = typeof Intl !== "undefined" && Intl.Segmenter ? new Intl.Segmenter("ja", { granularity: "word" }) : false; } catch (e) { ttsSegmenter = false; }
    }
    var end = at + 1;
    if (ttsSegmenter) {
      try {
        var s = ttsSegmenter.segment(text).containing(at);
        if (s) end = Math.max(end, s.index + s.segment.length);
      } catch (e) {}
    } else {
      var m = /^([A-Za-z0-9_.\-]+|[\u3040-\u309f]+|[\u30a0-\u30ff\u30fc]+|[\u3400-\u9fff]+)/.exec(text.slice(at, at + 20));
      if (m) end = at + m[0].length;
    }
    return Math.min(end, limit);
  }

  function setupReader(main, tools) {
    if (!ttsOK) return;
    var synth = window.speechSynthesis;
    var st = { units: [], ui: 0, ci: 0, cur: null, playing: false, token: 0, page: true, sec: null, failures: 0, utt: null };
    var bar = null, status, scopeLbl, playBtn, setPanel, setBtn;
    var chapBtns = [];
    var btn = el("button", "page-tool", "");
    btn.type = "button";
    btn.title = "このページを最初から(少しスクロールしているときは画面の段落から)読み上げる。章ごとの「この章を読む」もあります";
    tools.appendChild(btn);

    function active() { return !!bar && !bar.hidden; }
    function syncButtons() {
      var pageOn = active() && st.page;
      btn.innerHTML = pageOn ? '<span aria-hidden="true">■</span> 読み上げを止める' : '<span aria-hidden="true">▶</span> 読み上げ';
      chapBtns.forEach(function (c) {
        var on = active() && st.sec === c.sec;
        c.btn.setAttribute("aria-pressed", on);
        c.btn.querySelector(".tts-chap-long").textContent = on ? "読み上げを止める" : "この章を読む";
        c.btn.querySelector(".tts-chap-short").textContent = on ? "止める" : "読む";
        c.btn.firstChild.textContent = on ? "■" : "▶";
      });
    }
    function clearMarks() {
      var cur = main.querySelectorAll(".tts-now");
      for (var i = 0; i < cur.length; i++) cur[i].classList.remove("tts-now");
      ttsHL("tts-sentence", null);
      ttsHL("tts-word", null);
    }
    // 読んでいる位置が画面の外に出たら、見える位置までスクロールする(ミニコントローラーの上に収める)
    function reveal(rect) {
      if (!rect || (!rect.width && !rect.height)) return;
      var top = 64, bottom = (bar ? bar.getBoundingClientRect().top : innerHeight) - 16;
      if (rect.top >= top && rect.bottom <= bottom) return;
      var y;
      if (rect.height > bottom - top) y = scrollY + rect.top - top - 8;
      else y = scrollY + rect.top + rect.height / 2 - (top + bottom) / 2;
      var calm = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.scrollTo({ top: Math.max(0, y), behavior: calm ? "auto" : "smooth" });
    }
    function present() {
      var b = st.cur, c = b.chunks[st.ci];
      clearMarks();
      b.unit.el.classList.add("tts-now");
      var r = ttsRange(b, c[0], c[1]);
      ttsHL("tts-sentence", r);
      reveal(r ? r.getBoundingClientRect() : b.unit.el.getBoundingClientRect());
      status.textContent = (st.ui + 1) + " / " + st.units.length;
    }
    function showWord(b, c, ev) {
      if (ev && ev.name && ev.name !== "word") return;
      var at = c[0] + (ev.charIndex || 0);
      if (at >= c[1]) return;
      var len = ev.charLength > 0 ? ev.charLength : 0;
      var end = len ? Math.min(at + len, c[1]) : ttsWordEnd(b.text, at, c[1]);
      ttsHL("tts-word", ttsRange(b, at, end));
    }
    function speakChunk() {
      var b = st.cur;
      if (!b.nodes[0] || !b.nodes[0].isConnected) {  // マーカーの更新などで本文のノードが入れ替わったときは作り直す
        var nb = ttsBuild(b.unit);
        if (!nb.chunks.length) { go(st.ui + 1, 0, 1); return; }
        st.cur = b = nb;
        st.ci = Math.min(st.ci, nb.chunks.length - 1);
      }
      var c = b.chunks[st.ci];
      present();
      if (!st.playing) return;
      var my = ++st.token;
      var u = new SpeechSynthesisUtterance(b.text.slice(c[0], c[1]));
      u.lang = "ja-JP";
      var v = ttsVoice();
      if (v) { try { u.voice = v; } catch (e) {} }
      u.rate = ttsRate();  // 1文ごとに読み直すので、読み上げ中に速さを変えると次の文から反映される
      u.onstart = function () { st.failures = 0; };
      u.onboundary = function (ev) { if (my === st.token && st.playing) showWord(b, c, ev); };
      u.onend = function () {
        if (my !== st.token || !st.playing) return;
        ttsHL("tts-word", null);
        if (st.ci + 1 < b.chunks.length) { st.ci++; speakChunk(); } else go(st.ui + 1, 0, 1);
      };
      u.onerror = function (ev) {
        if (my !== st.token) return;
        if (ev.error === "interrupted" || ev.error === "canceled") return;
        // 音声が使えない環境では何度も失敗するので、止めて知らせる
        if (++st.failures >= 3) { pause(); status.textContent = "この端末では読み上げできません"; return; }
        if (st.ci + 1 < b.chunks.length) { st.ci++; speakChunk(); } else go(st.ui + 1, 0, 1);
      };
      st.utt = u;  // 読み上げ中に Chrome が回収して終了イベントが来なくなるのを防ぐ
      synth.speak(u);
    }
    // i番目の段落のci番目の文へ。読めない段落(折りたたまれた・隠れた・空)は dir の向きに飛ばす
    function go(i, ci, dir) {
      for (; i >= 0 && i < st.units.length; i += dir) {
        var unit = st.units[i];
        if (!ttsVisible(unit.el)) continue;
        var b = ttsBuild(unit);
        if (!b.chunks.length) continue;
        st.ui = i;
        st.cur = b;
        st.ci = Math.min(ci, b.chunks.length - 1);
        speakChunk();
        return;
      }
      if (dir > 0) stop();
    }
    function setPlaying(on) {
      st.playing = on;
      playBtn.innerHTML = on ? "❚❚" : "▶";
      playBtn.setAttribute("aria-label", on ? "一時停止" : "再開");
      playBtn.title = on ? "一時停止" : "再開";
    }
    function play() { setPlaying(true); st.token++; synth.cancel(); speakChunk(); }
    function pause() { setPlaying(false); st.token++; synth.cancel(); ttsHL("tts-word", null); }
    function stop() {
      if (bar) { setPlaying(false); bar.hidden = true; }
      st.token++;
      synth.cancel();
      clearMarks();
      document.body.classList.remove("tts-active");
      st.sec = null;
      st.page = true;
      syncButtons();
    }
    function skip(d) {
      if (!st.cur) return;
      st.token++;
      synth.cancel();
      var j = st.ui + d;
      if (j < 0) j = st.ui;
      if (j >= st.units.length) { stop(); return; }
      go(j, 0, d);
    }
    function makeBar() {
      bar = el("div", "tts-bar");
      bar.hidden = true;
      bar.setAttribute("role", "region");
      bar.setAttribute("aria-label", "読み上げ");
      var row = el("div", "tts-row");
      function b(label, text, fn, cls) {
        var x = el("button", cls || "", text);
        x.type = "button";
        x.setAttribute("aria-label", label);
        x.title = label;
        x.addEventListener("click", fn);
        row.appendChild(x);
        return x;
      }
      b("前の段落", "⏮", function () { skip(-1); });
      playBtn = b("一時停止", "❚❚", function () { if (st.playing) pause(); else play(); }, "tts-play");
      b("次の段落", "⏭", function () { skip(1); });
      var info = el("span", "tts-info");
      scopeLbl = el("span", "tts-scope");
      status = el("span", "tts-status");
      info.appendChild(scopeLbl);
      info.appendChild(status);
      row.appendChild(info);
      setBtn = b("速さ・声の設定", "⚙", function () {
        setPanel.hidden = !setPanel.hidden;
        setBtn.setAttribute("aria-expanded", !setPanel.hidden);
      });
      setBtn.setAttribute("aria-expanded", "false");
      b("読み上げを終了", "✕", stop);
      bar.appendChild(row);
      setPanel = el("div", "tts-set");
      setPanel.hidden = true;
      var rl = el("div", "tts-set-row", '<span class="tts-set-label">速さ</span>');
      rl.appendChild(ttsRateInput());
      setPanel.appendChild(rl);
      var vl = el("div", "tts-set-row tts-voice-row", '<span class="tts-set-label">声</span>');
      vl.appendChild(ttsVoiceSelect());
      setPanel.appendChild(vl);
      bar.appendChild(setPanel);
      bar.addEventListener("keydown", function (e) { if (e.key === "Escape") { stop(); btn.focus(); } });
      document.body.appendChild(bar);
      ttsSync();
    }
    // 読み始める。units=読む段落の一覧、label=ミニコントローラーに出す範囲の名前
    function begin(units, label, first, page, sec) {
      if (!units.length) return;
      if (!bar) makeBar();
      st.units = units;
      st.page = page;
      st.sec = sec || null;
      st.cur = null;
      st.ui = -1;
      st.failures = 0;
      scopeLbl.textContent = label;
      bar.hidden = false;
      document.body.classList.add("tts-active");
      setPlaying(true);
      st.token++;
      synth.cancel();
      go(first, 0, 1);
      syncButtons();
    }
    function startPage() {
      if (active() && st.page) { stop(); return; }
      var units = ttsUnits(main, true), first = 0;
      // 少しでもスクロールしていれば、画面に見えている段落から読む
      if (scrollY > 200) {
        for (var i = 0; i < units.length; i++) {
          if (units[i].el.getBoundingClientRect().bottom > 80) { first = i; break; }
        }
      }
      begin(units, "ページ全体", first, true, null);
    }
    function playChapter(sec) {
      if (active() && st.sec === sec) { stop(); return; }
      var d = sec.querySelector(":scope > details.chap-fold");
      if (d) d.open = true;  // 閉じた章は開いてから読む
      var h2 = sec.querySelector("h2");
      var name = h2 ? h2.cloneNode(true) : null;
      if (name) { var an = name.querySelector(".anchor"); if (an) an.remove(); }
      begin(ttsUnits(sec, false), name ? name.textContent.trim() : "この章", 0, false, sec);
    }
    btn.addEventListener("click", startPage);
    syncButtons();
    // 本文の段落をダブルクリックすると、そこから読む(読み上げ中のみ)
    main.addEventListener("dblclick", function (e) {
      if (!active()) return;
      for (var i = 0; i < st.units.length; i++) {
        if (st.units[i].el.contains(e.target)) { st.token++; synth.cancel(); setPlaying(true); go(i, 0, 1); return; }
      }
    });
    addEventListener("pagehide", function () { st.token++; synth.cancel(); });
    addEventListener("beforeunload", function () { synth.cancel(); });
    ttsReader = {
      addChapterButton: function (sec, b) { chapBtns.push({ sec: sec, btn: b }); syncButtons(); },
      playChapter: playChapter
    };
  }

  // 各章(h2)の見出しの横に「この章を読む」ボタンを付ける(見出しの文字は変えない。折りたたみの見出し=summary の中に置く)
  function setupChapterReaders(main) {
    if (!ttsReader || main.classList.contains("booklet") || main.classList.contains("quiz-page")) return;
    var secs = main.querySelectorAll(":scope > section.chapter:not(.graph-chapter)");
    Array.prototype.forEach.call(secs, function (sec) {
      var h2 = sec.querySelector(":scope > h2, :scope > .chap-fold > summary > h2");
      if (!h2 || sec.querySelector(".ex-item, .ex-tabs")) return;  // 運用シナリオの構成演習の章は読み上げの対象外
      var b = el("button", "tts-chap",
        '<span aria-hidden="true">▶</span><span class="tts-chap-long">この章を読む</span><span class="tts-chap-short" aria-hidden="true">読む</span>');
      b.type = "button";
      b.title = "この章だけを読み上げる(閉じている章は開きます)";
      b.setAttribute("aria-pressed", "false");
      b.addEventListener("click", function (e) {
        e.preventDefault();  // 見出し(summary)の開閉にはしない
        e.stopPropagation();
        ttsReader.playChapter(sec);
      });
      b.addEventListener("keydown", function (e) { e.stopPropagation(); });
      if (h2.parentNode.tagName === "SUMMARY") h2.parentNode.appendChild(b);
      else { b.className += " tts-chap-solo"; h2.parentNode.insertBefore(b, h2.nextSibling); }
      ttsReader.addChapterButton(sec, b);
    });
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

  // ---- 図の拡大表示・全画面表示(図の下のボタン、または図のクリック・タップで開く) ----
  // 図(figure.figure の svg)をモーダルで大きく見せる。閉じるのは Esc・背景クリック・閉じるボタン。開いている間は Tab を中の操作に閉じ込め、
  // 閉じたら開いたボタンへフォーカスを戻す。拡大縮小はボタン・+/−/0 キー・Ctrl+ホイール・ピンチ・ダブルタップ、移動はスクロール・ドラッグ・矢印キー。
  // 全画面表示は Fullscreen API(使えない環境ではボタンを出さず、モーダルだけ)。
  // 対象外:運用シナリオの構成演習の図(.ex-fill・.ex-free。sim.js が書き換える)、まとめ冊子・参考書(main.booklet)。印刷では CSS がボタンもモーダルも出さない。
  // JavaScript が動かなくても、図はそのまま表示される(この機能が足すのはボタンだけ)。
  var FIGZ_MIN = 0.25, FIGZ_MAX = 4, FIGZ_STEP = 1.25;  // 拡大率(図の元の大きさ=1)の範囲と、ボタン1回ぶんの倍率
  function setupFigures(main) {
    if (main.classList.contains("booklet")) return;
    var figs = main.querySelectorAll("figure.figure");
    for (var i = 0; i < figs.length; i++) {
      var fig = figs[i];
      var svgEl = fig.querySelector("svg");
      if (!svgEl || svgEl.classList.contains("ex-canvas") || fig.closest(".ex-fill, .ex-free") || fig.querySelector(".fig-tools")) continue;
      var chap = fig.closest("section.chapter");
      if (chap && chap.querySelector(".ex-item")) continue;  // 構成演習の章(sim.js が後から包み、図の文字を書き換える)
      var bar = el("div", "fig-tools");
      var b = el("button", "page-tool fig-open-btn", '<span aria-hidden="true">⤢</span> 図を拡大して見る');
      b.type = "button";
      b.setAttribute("aria-haspopup", "dialog");
      b.addEventListener("click", openFigure.bind(null, fig, svgEl, b));
      bar.appendChild(b);
      fig.appendChild(bar);
      // 図そのものを押しても開く(リンクの上・文字を選択しているときは開かない)
      fig.classList.add("fig-zoomable");
      svgEl.addEventListener("click", function (btn, f, s, e) {
        if (e.target.closest && e.target.closest("a")) return;
        var sel = window.getSelection && window.getSelection();
        if (sel && !sel.isCollapsed) return;
        openFigure(f, s, btn);
      }.bind(null, b, fig, svgEl));
    }
  }
  // 複製した図の id を付け替える(元の図と id が重ならないように。矢印の先 url(#…)・aria-labelledby の参照も合わせる)
  function figUniqueIds(node, suffix) {
    var map = {}, withId = node.querySelectorAll("[id]"), k;
    for (k = 0; k < withId.length; k++) { map[withId[k].id] = withId[k].id + suffix; withId[k].id = map[withId[k].id]; }
    var all = [node].concat(Array.prototype.slice.call(node.querySelectorAll("*")));
    var urlAttrs = ["marker-start", "marker-mid", "marker-end", "fill", "stroke", "clip-path", "mask", "filter", "style"];
    all.forEach(function (n) {
      urlAttrs.forEach(function (a) {
        var v = n.getAttribute(a);
        if (v && v.indexOf("url(#") >= 0) n.setAttribute(a, v.replace(/url\(#([^)]+)\)/g, function (m, id) { return map[id] ? "url(#" + map[id] + ")" : m; }));
      });
      ["aria-labelledby", "aria-describedby"].forEach(function (a) {
        var v = n.getAttribute(a);
        if (v) n.setAttribute(a, v.split(/\s+/).map(function (id) { return map[id] || id; }).join(" "));
      });
    });
  }
  function openFigure(fig, svgEl, opener) {
    if (document.querySelector(".fig-overlay")) return;
    var cap = fig.querySelector("figcaption");
    var ov = el("div", "fig-overlay");
    ov.setAttribute("role", "dialog");
    ov.setAttribute("aria-modal", "true");
    ov.setAttribute("aria-label", "図の拡大表示");
    var panel = el("div", "fig-panel");
    var head = el("div", "fig-overlay-head");
    head.appendChild(el("p", "fig-ov-title", "図の拡大表示"));
    var ctrls = el("div", "fig-ctrls");
    function mk(cls, html, label) {
      var b = el("button", "fig-btn " + cls, html);
      b.type = "button";
      if (label) b.setAttribute("aria-label", label);
      ctrls.appendChild(b);
      return b;
    }
    var out = mk("fig-out", '<span aria-hidden="true">−</span>', "縮小");
    var level = el("span", "fig-level", "");
    ctrls.appendChild(level);
    var inn = mk("fig-in", '<span aria-hidden="true">＋</span>', "拡大");
    var all = mk("fig-all", "全体表示", "図全体が見える大きさにする");
    var canFs = !!(ov.requestFullscreen || ov.webkitRequestFullscreen) && !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
    var fsBtn = canFs ? mk("fig-fs", "全画面", "全画面表示にする") : null;
    var close = mk("fig-close", '<span aria-hidden="true">✕</span> 閉じる');
    head.appendChild(ctrls);

    var zoom = el("div", "fig-zoom");
    zoom.tabIndex = 0;
    zoom.setAttribute("role", "region");
    zoom.setAttribute("aria-label", "図(スクロール・拡大縮小できます)");
    var copy = svgEl.cloneNode(true);
    copy.removeAttribute("style");
    copy.removeAttribute("width");
    copy.removeAttribute("height");
    copy.setAttribute("class", "fig-zoom-svg");
    figUniqueIds(copy, "-zoom");
    zoom.appendChild(copy);
    panel.appendChild(head);
    panel.appendChild(zoom);
    if (cap) panel.appendChild(el("p", "fig-cap")).textContent = cap.textContent.trim();
    panel.appendChild(el("p", "fig-hint", "拡大縮小:ボタン・+/−キー・Ctrl+ホイール・ピンチ・ダブルタップ。移動:スクロール・ドラッグ・矢印キー。"));
    ov.appendChild(panel);

    // 図の大きさ(viewBox の幅・高さ)を 1 とした拡大率 scale で、svg の表示サイズを決める
    var vb = copy.viewBox && copy.viewBox.baseVal;
    var vbW = vb && vb.width ? vb.width : svgEl.getBoundingClientRect().width || 600;
    var vbH = vb && vb.height ? vb.height : svgEl.getBoundingClientRect().height || 400;
    var scale = 1, mode = "width";  // mode: width=幅に合わせる / all=全体表示 / free=利用者が拡大縮小した
    function avail() {
      var cs = getComputedStyle(zoom);
      return { w: zoom.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight),
               h: zoom.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) };
    }
    function clampScale(s) { return Math.min(FIGZ_MAX, Math.max(FIGZ_MIN, s)); }
    function widthScale() { var a = avail(); return clampScale(Math.max(a.w, window.innerWidth <= 600 ? 560 : 640) / vbW); }
    function allScale() { var a = avail(); return clampScale(Math.min(a.w / vbW, a.h / vbH)); }
    function setScale(s, cx, cy, m) {
      s = clampScale(s);
      var r = copy.getBoundingClientRect();
      var ux = (cx - r.left) / scale, uy = (cy - r.top) / scale;  // 動かさない点(図の座標)
      scale = s;
      mode = m || "free";
      copy.style.width = vbW * s + "px";
      copy.style.height = vbH * s + "px";
      var r2 = copy.getBoundingClientRect();
      zoom.scrollLeft += r2.left + ux * s - cx;
      zoom.scrollTop += r2.top + uy * s - cy;
      level.textContent = Math.round(s * 100) + "%";
      out.disabled = s <= FIGZ_MIN + 0.001;
      inn.disabled = s >= FIGZ_MAX - 0.001;
    }
    function center() { var r = zoom.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }
    function fit(m) {
      setScale(m === "all" ? allScale() : widthScale(), 0, 0, m);
      zoom.scrollLeft = 0;
      zoom.scrollTop = 0;
    }
    function by(f, cx, cy) {
      var c = center();
      setScale(scale * f, cx === undefined ? c[0] : cx, cy === undefined ? c[1] : cy);
    }
    function toggleZoom(cx, cy) {
      var w = widthScale();
      if (scale <= w * 1.2) setScale(w * 2.2, cx, cy); else fit("width");
    }

    // 全画面表示(Fullscreen API)
    function fsElement() { return document.fullscreenElement || document.webkitFullscreenElement; }
    function leaveFs() {
      var ex = document.exitFullscreen || document.webkitExitFullscreen;
      if (ex) { var p = ex.call(document); if (p && p.catch) p.catch(function () {}); }
    }
    function syncFs() {
      if (!fsBtn) return;
      var on = fsElement() === ov;
      fsBtn.textContent = on ? "全画面を終了" : "全画面";
      fsBtn.setAttribute("aria-label", on ? "全画面表示を終了する" : "全画面表示にする");
    }
    if (fsBtn) fsBtn.addEventListener("click", function () {
      if (fsElement()) { leaveFs(); return; }
      var p = (ov.requestFullscreen || ov.webkitRequestFullscreen).call(ov);
      if (p && p.catch) p.catch(function () {});  // 拒否されたときはモーダルのまま
    });
    function onFsChange() { syncFs(); if (mode !== "free") fit(mode); }
    function onResize() { if (mode !== "free") fit(mode); }

    // 背景を操作できなくする(Tab・読み上げの対象外にする)
    var inerted = [];
    Array.prototype.forEach.call(document.body.children, function (c) {
      if (c.tagName !== "SCRIPT" && !c.inert) { c.inert = true; inerted.push(c); }
    });

    function done() {
      document.removeEventListener("keydown", onKey, true);
      document.removeEventListener("fullscreenchange", onFsChange);
      document.removeEventListener("webkitfullscreenchange", onFsChange);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("hashchange", done);
      if (fsElement() === ov) leaveFs();
      inerted.forEach(function (c) { c.inert = false; });
      document.documentElement.classList.remove("fig-open");
      ov.remove();
      var back = document.body.contains(opener) ? opener : fig;
      if (back === fig) fig.tabIndex = -1;
      back.focus();
    }
    function focusables() {
      return Array.prototype.filter.call(ov.querySelectorAll("button, [tabindex='0']"), function (n) { return !n.disabled && n.offsetParent !== null; });
    }
    function onKey(e) {
      if (e.key === "Escape") { e.preventDefault(); done(); return; }
      if (e.key === "Tab") {
        var f = focusables(), first = f[0], last = f[f.length - 1];
        if (!ov.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
        else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "+" || e.key === "=") { e.preventDefault(); by(FIGZ_STEP); }
      else if (e.key === "-" || e.key === "_") { e.preventDefault(); by(1 / FIGZ_STEP); }
      else if (e.key === "0") { e.preventDefault(); fit("width"); }
    }
    close.addEventListener("click", done);
    ov.addEventListener("click", function (e) { if (e.target === ov) done(); });  // 背景(図の外側)を押すと閉じる
    inn.addEventListener("click", function () { by(FIGZ_STEP); });
    out.addEventListener("click", function () { by(1 / FIGZ_STEP); });
    all.addEventListener("click", function () { fit("all"); });

    // ホイール(Ctrl+ホイール・トラックパッドのピンチ)
    zoom.addEventListener("wheel", function (e) {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      by(Math.pow(1.002, -e.deltaY), e.clientX, e.clientY);
    }, { passive: false });
    // マウスのドラッグで移動、ダブルクリックで拡大・元に戻す
    var drag = null, dragged = false, lastTouchDouble = 0;
    zoom.addEventListener("pointerdown", function (e) {
      if (e.pointerType !== "mouse" || e.button !== 0 || !copy.contains(e.target)) return;
      drag = { x: e.clientX, y: e.clientY, sl: zoom.scrollLeft, st: zoom.scrollTop, id: e.pointerId, moved: false };
    });
    zoom.addEventListener("pointermove", function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.abs(dx) + Math.abs(dy) < 4) return;
      if (!drag.moved) { drag.moved = true; zoom.setPointerCapture(e.pointerId); zoom.classList.add("fig-dragging"); }
      zoom.scrollLeft = drag.sl - dx;
      zoom.scrollTop = drag.st - dy;
    });
    function endDrag() {
      if (drag && drag.moved) { dragged = true; setTimeout(function () { dragged = false; }, 0); }
      drag = null;
      zoom.classList.remove("fig-dragging");
    }
    zoom.addEventListener("pointerup", endDrag);
    zoom.addEventListener("pointercancel", endDrag);
    zoom.addEventListener("click", function (e) { if (dragged) { e.preventDefault(); e.stopPropagation(); } }, true);
    zoom.addEventListener("dblclick", function (e) {
      if (Date.now() - lastTouchDouble < 600 || e.target.closest("a")) return;
      toggleZoom(e.clientX, e.clientY);
    });
    // タッチ:2本指のピンチで拡大縮小、ダブルタップで拡大・元に戻す(1本指のスクロールはブラウザに任せる)
    var pinch = null, tap = null, lastTap = null;
    function dist(t) { return Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY); }
    zoom.addEventListener("touchstart", function (e) {
      if (e.touches.length === 2) { pinch = { d: dist(e.touches), s: scale }; tap = null; }
      else if (e.touches.length === 1) tap = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() };
      else tap = null;
    }, { passive: true });
    zoom.addEventListener("touchmove", function (e) {
      if (pinch && e.touches.length === 2) {
        e.preventDefault();
        var cx = (e.touches[0].clientX + e.touches[1].clientX) / 2, cy = (e.touches[0].clientY + e.touches[1].clientY) / 2;
        setScale(pinch.s * dist(e.touches) / pinch.d, cx, cy);
      } else if (tap && e.touches.length === 1 && Math.abs(e.touches[0].clientX - tap.x) + Math.abs(e.touches[0].clientY - tap.y) > 10) tap = null;
    }, { passive: false });
    zoom.addEventListener("touchend", function (e) {
      if (e.touches.length < 2) pinch = null;
      if (!tap || e.touches.length || Date.now() - tap.t > 300) { tap = null; return; }
      var now = Date.now();
      if (lastTap && now - lastTap.t < 350 && Math.abs(tap.x - lastTap.x) + Math.abs(tap.y - lastTap.y) < 40 && !(e.target.closest && e.target.closest("a"))) {
        lastTouchDouble = now;
        lastTap = null;
        toggleZoom(tap.x, tap.y);
      } else lastTap = { x: tap.x, y: tap.y, t: now };
      tap = null;
    }, { passive: true });

    document.body.appendChild(ov);
    document.documentElement.classList.add("fig-open");
    document.addEventListener("keydown", onKey, true);
    document.addEventListener("fullscreenchange", onFsChange);
    document.addEventListener("webkitfullscreenchange", onFsChange);
    window.addEventListener("resize", onResize);
    window.addEventListener("hashchange", done);
    syncFs();
    fit("width");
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

  // ---- 本文へのマーカー(利用者が引く。localStorage の aws-textbook-marks に保存) ----
  // 選択ツールバー(setupSelectionBar)と、マーカー本体(setupMarkers)は分けてある。ツールバーは addGroup(fn) で
  // 操作の組を足せる(fn(ctx) がボタンの入った要素を返す。ctx={kind:"selection"|"mark", range, text, rects, id})。
  // 「選択した文章へのメモ」などは、同じツールバーに addGroup で足す。
  // 保存は {ページのパス: [{c:色, h:直近の見出しの id, o:見出しからの文字オフセット, q:引用文字列, t:時刻}]}。
  // 文字の位置は、対象の本文(章の中の文字列。見出し・図・フォーム・演習は除く)をつなげた文字列で数える。
  // 復元は、見出しの位置+オフセットに最も近い q を探す(本文が変わって見つからないものは、保存したまま静かに無視する)。
  var MARK_KEY = "aws-textbook-marks";
  var MARK_COLORS = [["y", "黄"], ["g", "緑"], ["b", "青"], ["p", "ピンク"]];
  var MARK_EXCLUDE = "h1, h2, h3, h4, h5, h6, summary, figure, svg, input, textarea, select, button, option, script, style, noscript, " +
    ".anchor, .fold-tools, .fig-tools, .page-toc, .backlinks, .graph-chapter, .ex-tabs, .ex-free, .ex-item, .ex-actions, " +
    ".quiz-q, .term-pop, .note-panel, .mk-panel, .rv-list, [contenteditable]";

  function markStore() {
    var v = readJSON(MARK_KEY, {});
    return v && typeof v === "object" && !Array.isArray(v) ? v : {};
  }
  function markTotal() {
    var all = markStore(), n = 0;
    Object.keys(all).forEach(function (k) { if (Array.isArray(all[k])) n += all[k].length; });
    return n;
  }
  function markablePage(main) {
    var p = location.pathname;
    var ok = /\/(?:services|terms|usecases|news)\/(?!index\.html$)[^\/]+\.html$/.test(p) || /\/exams\/[^\/]+\/scope\.html$/.test(p);
    return ok && !main.classList.contains("booklet") && !main.classList.contains("quiz-page") && !main.hasAttribute("data-incl") &&
      !!main.querySelector("section.chapter");
  }
  function applyMarkVisibility() {
    if (prefs.marks === "off") root.setAttribute("data-marks", "off"); else root.removeAttribute("data-marks");
  }

  // 表示設定パネルの「本文のマーカー」(表示/隠す、全ページのマーカーを消す)。マーカーの無いページでも出す
  function setupMarkPrefs() {
    applyMarkVisibility();
    var panel = document.querySelector(".prefs-panel");
    if (!panel) return;
    var row = choiceRow("本文のマーカー", "marks", [["", "表示"], ["off", "隠す"]]);
    row.addEventListener("click", applyMarkVisibility);
    var clear = el("button", "prefs-clear");
    clear.type = "button";
    function label() {
      var n = markTotal();
      clear.textContent = "すべてのページのマーカーを消す(" + n + "件)";
      clear.disabled = !n;
    }
    clear.addEventListener("click", function () {
      var n = markTotal();
      if (!n || !window.confirm("すべてのページのマーカー(" + n + "件)を消します。元に戻せません。よろしいですか?")) return;
      try { localStorage.removeItem(MARK_KEY); } catch (e) {}
      window.dispatchEvent(new Event("aws-textbook-marks-reset"));
      label();
    });
    row.appendChild(clear);
    panel.appendChild(row);
    label();
    window.addEventListener("aws-textbook-marks-changed", label);
    var aa = document.querySelector(".tool-aa");
    if (aa) aa.addEventListener("click", label);
  }

  // ---- 選択ツールバー(文章を選ぶと出る小さなバー。PC は選択の上、スマホは画面の端に固定して選択ハンドルと重ねない) ----
  function setupSelectionBar(main) {
    var coarse = window.matchMedia ? matchMedia("(pointer: coarse)") : { matches: false };
    var bar = el("div", "sel-bar");
    bar.hidden = true;
    bar.setAttribute("role", "toolbar");
    bar.setAttribute("aria-label", "選択した文章への操作");
    document.body.appendChild(bar);
    var groups = [], current = null, interacting = false, interTimer = 0, selTimer = 0;

    function rectsOf(range) {
      return Array.prototype.filter.call(range.getClientRects(), function (r) { return r.width > 0 || r.height > 0; });
    }
    function hide() {
      current = null;
      interacting = false;
      bar.hidden = true;
    }
    function place(rects) {
      var fixed = coarse.matches;
      bar.classList.toggle("is-fixed", fixed);
      bar.classList.remove("is-top");
      bar.style.left = bar.style.top = "";
      if (!rects.length) return;
      var first = rects[0], last = rects[rects.length - 1];
      if (fixed) {
        if (last.bottom > window.innerHeight - 100) bar.classList.add("is-top");
        return;
      }
      var w = bar.offsetWidth, h = bar.offsetHeight, vw = document.documentElement.clientWidth;
      var x = Math.max(8, Math.min((first.left + first.right) / 2 - w / 2, vw - w - 8));
      var y = first.top - h - 8;
      if (y < 60) y = last.bottom + 8;
      bar.style.left = Math.round(x + window.pageXOffset) + "px";
      bar.style.top = Math.round(y + window.pageYOffset) + "px";
    }
    function show(ctx) {
      bar.textContent = "";
      var n = 0;
      groups.forEach(function (fn) {
        var g = fn(ctx);
        if (g) { bar.appendChild(g); n++; }
      });
      if (!n) { hide(); return; }
      current = ctx;
      bar.hidden = false;
      place(ctx.rects || []);
    }
    function selectionCtx() {
      var sel = window.getSelection ? window.getSelection() : null;
      if (!sel || !sel.rangeCount || sel.isCollapsed) return null;
      var r = sel.getRangeAt(0);
      if (!main.contains(r.commonAncestorContainer)) return null;
      var text = sel.toString();
      if (!text.trim()) return null;
      return { kind: "selection", range: r.cloneRange(), text: text, rects: rectsOf(r) };
    }
    function check() {
      var c = selectionCtx();
      if (c) show(c); else if (!interacting && !(current && current.kind === "mark")) hide();
    }
    function clearSelection() {
      var sel = window.getSelection && window.getSelection();
      if (sel && sel.removeAllRanges) sel.removeAllRanges();
    }

    bar.addEventListener("pointerdown", function () {
      interacting = true;
      clearTimeout(interTimer);
      interTimer = setTimeout(function () { interacting = false; }, 1200);
    });
    // マウスでバーを押しても、本文の選択が外れないようにする
    bar.addEventListener("mousedown", function (e) { e.preventDefault(); });
    document.addEventListener("mouseup", function (e) {
      if (!bar.contains(e.target)) setTimeout(check, 0);
    });
    document.addEventListener("keyup", function (e) {
      if (!bar.contains(e.target) && (e.shiftKey || /^(Arrow|Home|End|Page)/.test(e.key))) check();
    });
    document.addEventListener("mousedown", function (e) {
      if (!bar.contains(e.target)) hide();
    });
    // タッチでは、選択ハンドルを動かしている間も selectionchange が続くので、止まってから出す
    document.addEventListener("selectionchange", function () {
      clearTimeout(selTimer);
      if (coarse.matches) {
        selTimer = setTimeout(check, 300);
      } else if (current && current.kind === "selection" && !interacting) {
        var sel = window.getSelection();
        if (!sel || sel.isCollapsed) hide();
      }
    });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && current) hide(); });
    addEventListener("resize", hide);

    return {
      addGroup: function (fn) { groups.push(fn); },
      show: show,
      hide: hide,
      contains: function (n) { return bar.contains(n); },
      clearSelection: clearSelection,
      rectsOf: rectsOf
    };
  }

  // ---- マーカー本体 ----
  function setupMarkers(main) {
    if (!markablePage(main)) return;
    var url = location.pathname;
    var roots = Array.prototype.filter.call(main.querySelectorAll("section.chapter"), function (c) {
      // 運用シナリオの構成演習の章(sim.js が組み替える)・つながり・被リンクは対象外
      return !c.matches(".graph-chapter, .backlinks, .page-toc") && !c.querySelector(".ex-item, .ex-free, .ex-tabs") &&
        !(c.parentElement && c.parentElement.closest("section.chapter"));
    });
    if (!roots.length) return;
    var items = [], orphans = [], seq = 0, st = null;
    var sbar = setupSelectionBar(main);
    var filter = {
      acceptNode: function (n) {
        var p = n.parentElement;
        return !p || p.closest(MARK_EXCLUDE) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
      }
    };

    // 対象の文字列:{nodes:[{n,s,e}], text, heads:[{id,pos}]}。heads は各見出しの直後の文字位置
    function collect() {
      var hs = main.querySelectorAll("h2[id], h3[id], h4[id]"), hi = 0;
      var nodes = [], text = "", pos = 0, heads = [];
      roots.forEach(function (rt) {
        var w = document.createTreeWalker(rt, NodeFilter.SHOW_TEXT, filter), n;
        while ((n = w.nextNode())) {
          while (hi < hs.length && (hs[hi].compareDocumentPosition(n) & 4)) { heads.push({ id: hs[hi].id, pos: pos }); hi++; }
          nodes.push({ n: n, s: pos, e: pos + n.length });
          text += n.data;
          pos += n.length;
        }
      });
      for (; hi < hs.length; hi++) heads.push({ id: hs[hi].id, pos: pos });
      return { nodes: nodes, text: text, heads: heads };
    }
    function headFor(s0, at) {
      for (var i = s0.heads.length - 1; i >= 0; i--) if (s0.heads[i].pos <= at) return s0.heads[i];
      return null;
    }

    // ---- 保存と復元 ----
    function validRec(r) {
      return r && typeof r.q === "string" && r.q && typeof r.o === "number" && MARK_COLORS.some(function (c) { return c[0] === r.c; });
    }
    function toRec(it) {
      var h = headFor(st, it.s);
      return { c: it.c, h: h ? h.id : "", o: it.s - (h ? h.pos : 0), q: st.text.slice(it.s, it.e), t: it.t || Date.now() };
    }
    function locate(s0, r) {
      var head = null, i;
      if (r.h) for (i = 0; i < s0.heads.length; i++) if (s0.heads[i].id === r.h) { head = s0.heads[i]; break; }
      var first = s0.text.indexOf(r.q);
      if (first < 0) return -1;
      var want = (head ? head.pos : 0) + r.o, best = first, bd = Math.abs(first - want), at = first;
      while ((at = s0.text.indexOf(r.q, at + 1)) >= 0) {
        var d = Math.abs(at - want);
        if (d < bd) { bd = d; best = at; }
        if (at > want) break;
      }
      var unique = best === first && s0.text.indexOf(r.q, first + 1) < 0;
      // 見出しが無い・離れすぎているときは、文章が1か所だけのときだけ採用する(別の場所に引かないため)
      return (head && bd <= 4000) || unique ? best : -1;
    }
    function persist() {
      var recs = orphans.slice();
      items.forEach(function (it) { recs.push(toRec(it)); });
      var all = markStore();
      if (recs.length) all[url] = recs; else delete all[url];
      writeJSON(MARK_KEY, all);
      window.dispatchEvent(new Event("aws-textbook-marks-changed"));
    }
    function loadItems() {
      items = [];
      orphans = [];
      var recs = markStore()[url];
      recs = Array.isArray(recs) ? recs.filter(validRec) : [];
      var s0 = collect(), found = [];
      recs.forEach(function (r) {
        var at = locate(s0, r);
        if (at < 0) orphans.push(r); else found.push({ c: r.c, s: at, e: at + r.q.length, t: r.t });
      });
      found.sort(function (a, b) { return a.s - b.s; });
      found.forEach(function (f) {
        var last = items[items.length - 1];
        if (last && f.s < last.e) f.s = last.e;
        if (f.e > f.s) { f.id = ++seq; items.push(f); }
      });
    }

    // ---- 画面への反映(<mark class="usr-mark"> で文字を包む。本文のテキスト自体は変えない) ----
    function unwrapAll() {
      var ms = main.querySelectorAll("mark.usr-mark");
      for (var i = 0; i < ms.length; i++) {
        var m = ms[i], p = m.parentNode;
        while (m.firstChild) p.insertBefore(m.firstChild, m);
        p.removeChild(m);
        p.normalize();
      }
    }
    function wrap(it) {
      for (var i = 0; i < st.nodes.length; i++) {
        var nd = st.nodes[i];
        if (nd.s >= it.e || nd.e <= it.s) continue;
        var a = Math.max(it.s, nd.s) - nd.s, b = Math.min(it.e, nd.e) - nd.s;
        if (!/\S/.test(nd.n.data.slice(a, b))) continue;
        var mid = a > 0 ? nd.n.splitText(a) : nd.n;
        if (b - a < mid.length) mid.splitText(b - a);
        var m = el("mark", "usr-mark");
        m.setAttribute("data-c", it.c);
        m.setAttribute("data-mid", it.id);
        mid.parentNode.insertBefore(m, mid);
        m.appendChild(mid);
      }
    }
    function render() {
      unwrapAll();
      st = collect();
      // 後ろから包む(文字の位置が前のほうの分割でずれないように)
      for (var i = items.length - 1; i >= 0; i--) wrap(items[i]);
      refreshUI();
    }

    // ---- 編集 ----
    function cut(s, e) {
      var out = [];
      items.forEach(function (it) {
        if (it.e <= s || it.s >= e) { out.push(it); return; }
        if (it.s < s) out.push({ id: it.id, c: it.c, s: it.s, e: s, t: it.t });
        if (it.e > e) out.push({ id: ++seq, c: it.c, s: e, e: it.e, t: it.t });
      });
      items = out;
    }
    function merge() {
      items.sort(function (a, b) { return a.s - b.s; });
      var out = [];
      items.forEach(function (it) {
        var last = out[out.length - 1];
        if (last && last.c === it.c && it.s <= last.e) last.e = Math.max(last.e, it.e); else out.push(it);
      });
      items = out;
    }
    function act(fn) {
      fn();
      merge();
      render();
      persist();
      sbar.clearSelection();
      sbar.hide();
    }
    function posOf(range) {
      var fresh = collect();
      if (!st || fresh.text !== st.text) return null;
      var s = -1, e = -1;
      fresh.nodes.forEach(function (nd) {
        if (!range.intersectsNode(nd.n)) return;
        var a = nd.n === range.startContainer ? range.startOffset : 0;
        var b = nd.n === range.endContainer ? range.endOffset : nd.n.length;
        if (b <= a) return;
        if (s < 0) s = nd.s + a;
        e = nd.s + b;
      });
      if (s < 0) return null;
      while (s < e && /\s/.test(fresh.text.charAt(s))) s++;
      while (e > s && /\s/.test(fresh.text.charAt(e - 1))) e--;
      return e > s ? { s: s, e: e } : null;
    }

    // ---- ツールバーに出す「マーカー」の操作 ----
    sbar.addGroup(function (ctx) {
      if (prefs.marks === "off") return null;
      var pos = null, hit = null;
      if (ctx.kind === "mark") {
        items.forEach(function (it) { if (it.id === ctx.id) hit = it; });
        if (!hit) return null;
      } else {
        pos = posOf(ctx.range);
        if (!pos) return null;
      }
      var g = el("div", "sel-bar-group");
      g.setAttribute("role", "group");
      g.setAttribute("aria-label", "マーカー");
      MARK_COLORS.forEach(function (c) {
        var b = el("button", "sel-sw");
        b.type = "button";
        b.setAttribute("data-c", c[0]);
        b.setAttribute("aria-label", c[1] + "色のマーカー");
        b.title = c[1] + "色のマーカー";
        if (hit) b.setAttribute("aria-pressed", hit.c === c[0]);
        b.addEventListener("click", function () {
          act(function () {
            if (hit) { items.forEach(function (it) { if (it.id === hit.id) it.c = c[0]; }); }
            else { cut(pos.s, pos.e); items.push({ id: ++seq, c: c[0], s: pos.s, e: pos.e, t: Date.now() }); }
          });
        });
        g.appendChild(b);
      });
      var touches = hit || items.some(function (it) { return it.s < pos.e && it.e > pos.s; });
      if (touches) {
        var del = el("button", "sel-erase", "消す");
        del.type = "button";
        del.title = hit ? "このマーカーを消す" : "選択した範囲のマーカーを消す";
        del.addEventListener("click", function () {
          act(function () {
            if (hit) items = items.filter(function (it) { return it.id !== hit.id; });
            else cut(pos.s, pos.e);
          });
        });
        g.appendChild(del);
      }
      return g;
    });

    // 引いたマーカーを押すと、色の変更・消去のバーを出す(リンクの中のマーカーは、リンクの操作を優先する)
    document.addEventListener("click", function (e) {
      var m = e.target.closest ? e.target.closest("mark.usr-mark") : null;
      if (!m || !main.contains(m) || m.closest("a") || sbar.contains(e.target)) return;
      var sel = window.getSelection && window.getSelection();
      if (sel && !sel.isCollapsed) return;
      var r = document.createRange();
      r.selectNodeContents(m);
      sbar.show({ kind: "mark", id: parseInt(m.getAttribute("data-mid"), 10), rects: sbar.rectsOf(r) });
    });

    // ---- ページ見出しの下の「マーカー」ボタンと、このページのマーカーの一覧 ----
    var tools = main.querySelector(".page-head .page-tools");
    var btn = null, panel = null, list = null, countEl = null, wipe = null;
    function snippet(s, e) {
      var t = st.text.slice(s, e).replace(/\s+/g, " ").trim();
      return t.length > 70 ? t.slice(0, 70) + "…" : t;
    }
    function jump(it) {
      var first = main.querySelector('mark[data-mid="' + it.id + '"]');
      if (!first) return;
      openAncestors(first);
      if (first.closest("[hidden]")) {  // 運用シナリオの解説など、まだ表示していない章:見出しへ移ると sim.js が切り替える
        var h = headFor(st, it.s);
        if (h) location.hash = "#" + h.id;
        return;
      }
      first.scrollIntoView({ block: "center", behavior: "smooth" });
      var ms = main.querySelectorAll('mark[data-mid="' + it.id + '"]');
      Array.prototype.forEach.call(ms, function (m) { m.classList.add("is-flash"); });
      setTimeout(function () { Array.prototype.forEach.call(ms, function (m) { m.classList.remove("is-flash"); }); }, 1800);
    }
    function refreshUI() {
      if (!btn) return;
      var n = items.length;
      countEl.hidden = !n;
      countEl.textContent = n;
      wipe.hidden = !(n || orphans.length);
      list.textContent = "";
      items.forEach(function (it) {
        var li = el("li", "mk-row");
        var go = el("button", "mk-item");
        go.type = "button";
        var dot = el("span", "mk-dot");
        dot.setAttribute("data-c", it.c);
        dot.setAttribute("aria-hidden", "true");
        var q = el("span", "mk-q");
        q.textContent = snippet(it.s, it.e);
        go.appendChild(dot);
        go.appendChild(q);
        go.addEventListener("click", function () { jump(it); });
        var del = el("button", "mk-del", "×");
        del.type = "button";
        del.setAttribute("aria-label", "このマーカーを消す");
        del.title = "このマーカーを消す";
        del.addEventListener("click", function () { act(function () { items = items.filter(function (x) { return x.id !== it.id; }); }); });
        li.appendChild(go);
        li.appendChild(del);
        list.appendChild(li);
      });
      if (orphans.length) {
        list.appendChild(el("li", "mk-lost", "本文が変わったため、位置を見つけられないマーカーが" + orphans.length + "件あります(表示されません)。"));
      }
      if (!items.length && !orphans.length) list.appendChild(el("li", "mk-empty", "まだマーカーはありません。"));
    }
    if (tools) {
      btn = el("button", "page-tool", '<span class="mk-dot" data-c="y" aria-hidden="true"></span> マーカー <span class="mk-count" hidden></span>');
      btn.type = "button";
      btn.setAttribute("aria-expanded", "false");
      btn.setAttribute("aria-controls", "mk-panel");
      btn.title = "このページのマーカーの一覧";
      countEl = btn.querySelector(".mk-count");
      panel = el("div", "mk-panel");
      panel.id = "mk-panel";
      panel.hidden = true;
      panel.appendChild(el("p", "mk-hint", "本文の文章を選ぶ(スマホは長押し)と、マーカーの色を選ぶバーが出ます。引いたマーカーはこの端末のブラウザにだけ保存されます。"));
      list = el("ul", "mk-list");
      panel.appendChild(list);
      wipe = el("button", "page-tool mk-wipe", "このページのマーカーをすべて消す");
      wipe.type = "button";
      wipe.addEventListener("click", function () {
        if (window.confirm("このページのマーカーをすべて消します。よろしいですか?")) act(function () { items = []; orphans = []; });
      });
      panel.appendChild(wipe);
      btn.addEventListener("click", function () {
        var open = panel.hidden;
        panel.hidden = !open;
        btn.setAttribute("aria-expanded", open);
      });
      tools.appendChild(btn);
      var head = tools.closest(".page-head");
      if (head && head.parentNode) head.parentNode.insertBefore(panel, head.nextSibling); else main.insertBefore(panel, main.firstChild);
    }
    window.addEventListener("aws-textbook-marks-reset", function () {
      items = [];
      orphans = [];
      render();
    });

    loadItems();
    render();
    setupTextNotes(main, sbar, roots);
  }

  // ---- 選択した文章へのメモ(setupMarkers とは独立。選択ツールバーに addGroup で「メモ」を足す) ----
  // 保存は localStorage の aws-textbook-textnotes に {ページのパス: [{x:メモ本文, h:直近の見出しの id, o:見出しからの文字オフセット, q:引用文字列, t:時刻, p:ページ名}]}。
  // 位置の数え方・復元はマーカーと同じ(見つからないものは保存したまま静かに無視する)。メモ同士は重ねない(重なる選択は既存のメモを開く)。
  // メモの本文はすべて textContent で扱い、HTML として挿入しない。
  var TN_KEY = "aws-textbook-textnotes", TN_MAX = 2000;
  function tnStore() {
    var v = readJSON(TN_KEY, {});
    return v && typeof v === "object" && !Array.isArray(v) ? v : {};
  }
  function tnTotal() {
    var all = tnStore(), n = 0;
    Object.keys(all).forEach(function (k) { if (Array.isArray(all[k])) n += all[k].length; });
    return n;
  }
  function tnValid(r) {
    return !!(r && typeof r.q === "string" && r.q && typeof r.o === "number" && typeof r.x === "string" && r.x.trim());
  }
  // ページごとの文章メモをテキストにする([{path,title,recs}])
  function tnToText(pages) {
    var out = "AWS教科書 文章メモ(" + new Date().toISOString().slice(0, 10) + ")\n";
    pages.forEach(function (pg) {
      out += "\n■ " + pg.title + "(" + pg.path + ")\n";
      pg.recs.forEach(function (r) {
        out += "\n> " + r.q.replace(/\s+/g, " ").trim() + "\n" + r.x + "\n";
      });
    });
    return out;
  }
  function tnDownload(name, text) {
    var blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    var url = URL.createObjectURL(blob), a = el("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  // 表示設定パネルの「すべてのページの文章メモを消す」(文章メモのないページでも出す)
  function setupTextNotePrefs() {
    var panel = document.querySelector(".prefs-panel");
    if (!panel) return;
    var row = el("div", "prefs-row");
    row.appendChild(el("span", "prefs-label", "選択した文章へのメモ"));
    var clear = el("button", "prefs-clear");
    clear.type = "button";
    function label() {
      var n = tnTotal();
      clear.textContent = "すべてのページの文章メモを消す(" + n + "件)";
      clear.disabled = !n;
    }
    clear.addEventListener("click", function () {
      var n = tnTotal();
      if (!n || !window.confirm("すべてのページの文章メモ(" + n + "件)を消します。元に戻せません。よろしいですか?")) return;
      try { localStorage.removeItem(TN_KEY); } catch (e) {}
      window.dispatchEvent(new Event("aws-textbook-textnotes-reset"));
      label();
    });
    row.appendChild(clear);
    panel.appendChild(row);
    label();
    window.addEventListener("aws-textbook-textnotes-changed", label);
    var aa = document.querySelector(".tool-aa");
    if (aa) aa.addEventListener("click", label);
  }

  function setupTextNotes(main, sbar, roots) {
    var url = location.pathname;
    var items = [], orphans = [], seq = 0, st = null, pop = null, flashT = 0;
    var coarse = window.matchMedia ? matchMedia("(pointer: coarse)") : { matches: false };
    var filter = {
      acceptNode: function (n) {
        var p = n.parentElement;
        return !p || p.closest(MARK_EXCLUDE) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
      }
    };

    // ---- 文字位置(マーカーと同じ数え方。メモの印の <span> や <button> は文字を足さない) ----
    function collect() {
      var hs = main.querySelectorAll("h2[id], h3[id], h4[id]"), hi = 0;
      var nodes = [], text = "", pos = 0, heads = [];
      roots.forEach(function (rt) {
        var w = document.createTreeWalker(rt, NodeFilter.SHOW_TEXT, filter), n;
        while ((n = w.nextNode())) {
          while (hi < hs.length && (hs[hi].compareDocumentPosition(n) & 4)) { heads.push({ id: hs[hi].id, pos: pos }); hi++; }
          nodes.push({ n: n, s: pos, e: pos + n.length });
          text += n.data;
          pos += n.length;
        }
      });
      for (; hi < hs.length; hi++) heads.push({ id: hs[hi].id, pos: pos });
      return { nodes: nodes, text: text, heads: heads };
    }
    function headFor(s0, at) {
      for (var i = s0.heads.length - 1; i >= 0; i--) if (s0.heads[i].pos <= at) return s0.heads[i];
      return null;
    }
    function locate(s0, r) {
      var head = null, i;
      if (r.h) for (i = 0; i < s0.heads.length; i++) if (s0.heads[i].id === r.h) { head = s0.heads[i]; break; }
      var first = s0.text.indexOf(r.q);
      if (first < 0) return -1;
      var want = (head ? head.pos : 0) + r.o, best = first, bd = Math.abs(first - want), at = first;
      while ((at = s0.text.indexOf(r.q, at + 1)) >= 0) {
        var d = Math.abs(at - want);
        if (d < bd) { bd = d; best = at; }
        if (at > want) break;
      }
      var unique = best === first && s0.text.indexOf(r.q, first + 1) < 0;
      // 見出しが無い・離れすぎているときは、文章が1か所だけのときだけ採用する(別の場所に付けないため)
      return (head && bd <= 4000) || unique ? best : -1;
    }
    function posOf(range) {
      var fresh = collect();
      if (!st || fresh.text !== st.text) return null;
      var s = -1, e = -1;
      fresh.nodes.forEach(function (nd) {
        if (!range.intersectsNode(nd.n)) return;
        var a = nd.n === range.startContainer ? range.startOffset : 0;
        var b = nd.n === range.endContainer ? range.endOffset : nd.n.length;
        if (b <= a) return;
        if (s < 0) s = nd.s + a;
        e = nd.s + b;
      });
      if (s < 0) return null;
      while (s < e && /\s/.test(fresh.text.charAt(s))) s++;
      while (e > s && /\s/.test(fresh.text.charAt(e - 1))) e--;
      return e > s ? { s: s, e: e } : null;
    }

    // ---- 保存と復元 ----
    function toRec(it) {
      var h = headFor(st, it.s);
      return { x: it.x, h: h ? h.id : "", o: it.s - (h ? h.pos : 0), q: st.text.slice(it.s, it.e), t: it.t, p: pageTitle() };
    }
    function persist() {
      var recs = orphans.slice();
      items.forEach(function (it) { recs.push(toRec(it)); });
      var all = tnStore();
      if (recs.length) all[url] = recs; else delete all[url];
      writeJSON(TN_KEY, all);
      window.dispatchEvent(new Event("aws-textbook-textnotes-changed"));
    }
    function loadItems() {
      items = [];
      orphans = [];
      var recs = tnStore()[url];
      recs = Array.isArray(recs) ? recs.filter(tnValid) : [];
      var s0 = collect(), found = [];
      recs.forEach(function (r) {
        var at = locate(s0, r);
        if (at < 0) orphans.push(r); else found.push({ x: r.x.slice(0, TN_MAX), s: at, e: at + r.q.length, t: r.t || Date.now(), rec: r });
      });
      found.sort(function (a, b) { return a.s - b.s; });
      found.forEach(function (f) {
        var last = items[items.length - 1];
        if (last && f.s < last.e) { orphans.push(f.rec); return; }  // 重なって表示できないものも、保存からは消さない
        f.id = ++seq;
        items.push(f);
      });
    }

    // ---- 画面への反映(<span class="usr-note"> で文字を包み、最後に鉛筆の印のボタンを置く。本文のテキスト自体は変えない) ----
    function unwrapAll() {
      var pins = main.querySelectorAll(".usr-note-pin");
      for (var k = 0; k < pins.length; k++) pins[k].remove();
      var ms = main.querySelectorAll("span.usr-note");
      for (var i = 0; i < ms.length; i++) {
        var m = ms[i], p = m.parentNode;
        while (m.firstChild) p.insertBefore(m.firstChild, m);
        p.removeChild(m);
        p.normalize();
      }
    }
    function wrap(it) {
      var last = null;
      for (var i = 0; i < st.nodes.length; i++) {
        var nd = st.nodes[i];
        if (nd.s >= it.e || nd.e <= it.s) continue;
        var a = Math.max(it.s, nd.s) - nd.s, b = Math.min(it.e, nd.e) - nd.s;
        if (!/\S/.test(nd.n.data.slice(a, b))) continue;
        var mid = a > 0 ? nd.n.splitText(a) : nd.n;
        if (b - a < mid.length) mid.splitText(b - a);
        var m = el("span", "usr-note");
        m.setAttribute("data-nid", it.id);
        mid.parentNode.insertBefore(m, mid);
        m.appendChild(mid);
        last = m;
      }
      if (!last) return;
      var pin = el("button", "usr-note-pin");
      pin.type = "button";
      pin.setAttribute("data-nid", it.id);
      pin.setAttribute("aria-label", "この文章のメモを開く");
      pin.title = "この文章のメモを開く";
      var at = last.closest("a") || last;  // リンクの中にボタンを入れない
      at.parentNode.insertBefore(pin, at.nextSibling);
    }
    function render() {
      unwrapAll();
      st = collect();
      // 後ろから包む(前のほうの文字位置が、後ろの分割でずれないように)
      for (var i = items.length - 1; i >= 0; i--) wrap(items[i]);
      refreshUI();
    }
    function find(id) {
      for (var i = 0; i < items.length; i++) if (items[i].id === id) return items[i];
      return null;
    }
    function overlapping(pos) {
      for (var i = 0; i < items.length; i++) if (items[i].s < pos.e && items[i].e > pos.s) return items[i];
      return null;
    }
    function update(fn) {
      fn();
      items.sort(function (a, b) { return a.s - b.s; });
      render();
      persist();
    }

    // ---- メモの表示・編集(ポップアップ) ----
    function closePop() {
      if (pop) { pop.remove(); pop = null; }
    }
    function snippet(s, e, n) {
      var t = st.text.slice(s, e).replace(/\s+/g, " ").trim();
      return t.length > n ? t.slice(0, n) + "…" : t;
    }
    function placePop(rects) {
      var fixed = coarse.matches;
      pop.classList.toggle("is-sheet", fixed);
      pop.style.left = pop.style.top = pop.style.width = "";
      if (fixed || !rects.length) return;
      var last = rects[rects.length - 1], vw = document.documentElement.clientWidth;
      var w = Math.min(380, vw - 16);
      var x = Math.max(8, Math.min(rects[0].left, vw - w - 8));
      pop.style.width = w + "px";
      pop.style.left = Math.round(x + window.pageXOffset) + "px";
      pop.style.top = Math.round(last.bottom + 8 + window.pageYOffset) + "px";
    }
    // target: {id} 既存のメモ / {s,e} 新しいメモ
    function openNote(target, rects, startEdit) {
      closePop();
      var it = target.id ? find(target.id) : null;
      var s = it ? it.s : target.s, e = it ? it.e : target.e;
      pop = el("div", "tn-pop");
      pop.setAttribute("role", "dialog");
      pop.setAttribute("aria-label", "選択した文章へのメモ");
      var q = el("blockquote", "tn-quote");
      q.textContent = snippet(s, e, 120);
      pop.appendChild(q);
      var body = el("div", "tn-body"), acts = el("div", "tn-acts");
      pop.appendChild(body);
      pop.appendChild(acts);
      function btn(label, cls, fn) {
        var b = el("button", "tn-btn" + (cls ? " " + cls : ""));
        b.type = "button";
        b.textContent = label;
        b.addEventListener("click", fn);
        acts.appendChild(b);
        return b;
      }
      function view() {
        pop.removeAttribute("data-edit");
        body.textContent = "";
        acts.textContent = "";
        var p = el("p", "tn-text");
        p.textContent = it.x;
        body.appendChild(p);
        btn("編集", "", function () { edit(); });
        btn("削除", "tn-danger", function () {
          if (!window.confirm("この文章のメモを消します。よろしいですか?")) return;
          update(function () { items = items.filter(function (x) { return x.id !== it.id; }); });
          closePop();
        });
        btn("閉じる", "", closePop);
      }
      function edit() {
        pop.setAttribute("data-edit", "1");
        body.textContent = "";
        acts.textContent = "";
        var ta = el("textarea", "tn-input");
        ta.rows = 4;
        ta.maxLength = TN_MAX;
        ta.value = it ? it.x : "";
        ta.setAttribute("aria-label", "この文章へのメモ");
        ta.placeholder = "この文章について覚えておきたいことを書けます(複数行も可)";
        body.appendChild(ta);
        body.appendChild(el("p", "tn-hint", "メモはこの端末のブラウザにだけ保存されます。"));
        var save = btn("保存", "tn-primary", function () {
          var v = ta.value.slice(0, TN_MAX);
          if (!v.trim()) { ta.focus(); return; }
          if (it) {
            update(function () { it.x = v; it.t = Date.now(); });
          } else {
            var made = { id: ++seq, x: v, s: s, e: e, t: Date.now() };
            update(function () { items.push(made); });
            it = made;
          }
          view();
        });
        btn("キャンセル", "", function () { if (it) view(); else closePop(); });
        ta.addEventListener("input", function () { save.disabled = !ta.value.trim(); });
        save.disabled = !ta.value.trim();
        setTimeout(function () { ta.focus(); }, 0);
      }
      document.body.appendChild(pop);
      if (it && !startEdit) view(); else edit();
      placePop(rects || []);
      if (!coarse.matches) pop.scrollIntoView({ block: "nearest" });
    }
    function rectsOfNote(id) {
      var ms = main.querySelectorAll('span.usr-note[data-nid="' + id + '"]'), out = [];
      Array.prototype.forEach.call(ms, function (m) {
        var r = document.createRange();
        r.selectNodeContents(m);
        out = out.concat(sbar.rectsOf(r));
      });
      return out;
    }

    // ---- ツールバーに出す「メモ」の操作 ----
    sbar.addGroup(function (ctx) {
      if (ctx.kind !== "selection") return null;
      var pos = posOf(ctx.range);
      if (!pos) return null;
      var hit = overlapping(pos);
      var g = el("div", "sel-bar-group");
      g.setAttribute("role", "group");
      g.setAttribute("aria-label", "メモ");
      var b = el("button", "sel-note");
      b.type = "button";
      b.innerHTML = '<span aria-hidden="true">✎</span> ' + (hit ? "メモを見る" : "メモ");
      b.title = hit ? "選択範囲に重なるメモを開く" : "選択した文章にメモを付ける";
      var rects = ctx.rects;
      b.addEventListener("click", function () {
        sbar.clearSelection();
        sbar.hide();
        if (hit) { var r = rectsOfNote(hit.id); openNote({ id: hit.id }, r.length ? r : rects, false); }
        else openNote({ s: pos.s, e: pos.e }, rects, true);
      });
      g.appendChild(b);
      return g;
    });

    // 印(鉛筆)を押すと開く。文章そのものを押しても開く(マーカー・リンクの上は、それぞれの操作を優先する)
    document.addEventListener("click", function (e) {
      var t = e.target.closest ? e.target.closest(".usr-note-pin, .usr-note") : null;
      if (!t || !main.contains(t)) return;
      var id = parseInt(t.getAttribute("data-nid"), 10);
      if (!find(id)) return;
      if (!t.classList.contains("usr-note-pin")) {
        if (e.target.closest("a, mark.usr-mark")) return;
        var sel = window.getSelection && window.getSelection();
        if (sel && !sel.isCollapsed) return;
      }
      openNote({ id: id }, rectsOfNote(id), false);
    });
    // 外を押す・Esc で閉じる(編集中は入力を失わないよう、外を押しても閉じない)
    document.addEventListener("mousedown", function (e) {
      if (pop && !pop.hasAttribute("data-edit") && !pop.contains(e.target) &&
          !(e.target.closest && e.target.closest(".usr-note, .usr-note-pin, .tn-item"))) closePop();
    });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && pop) closePop(); });
    addEventListener("resize", closePop);

    // ---- ページ見出しの下の「文章メモ」ボタンと、このページの文章メモの一覧 ----
    var tools = main.querySelector(".page-head .page-tools");
    var btnEl = null, list = null, countEl = null, wipe = null, exp = null;
    function jump(it) {
      var first = main.querySelector('span.usr-note[data-nid="' + it.id + '"]');
      if (!first) return;
      openAncestors(first);
      if (first.closest("[hidden]")) {  // 運用シナリオの解説など、まだ表示していない章:見出しへ移ると sim.js が切り替える
        var h = headFor(st, it.s);
        if (h) location.hash = "#" + h.id;
        return;
      }
      first.scrollIntoView({ block: "center", behavior: "smooth" });
      var ms = main.querySelectorAll('span.usr-note[data-nid="' + it.id + '"]');
      Array.prototype.forEach.call(ms, function (m) { m.classList.add("is-flash"); });
      clearTimeout(flashT);
      flashT = setTimeout(function () { Array.prototype.forEach.call(ms, function (m) { m.classList.remove("is-flash"); }); }, 1800);
    }
    function refreshUI() {
      if (!btnEl) return;
      var n = items.length;
      countEl.hidden = !n;
      countEl.textContent = n;
      wipe.hidden = !(n || orphans.length);
      exp.hidden = !n;
      list.textContent = "";
      items.forEach(function (it) {
        var li = el("li", "tn-row");
        var go = el("button", "tn-item");
        go.type = "button";
        var q = el("span", "tn-item-q");
        q.textContent = snippet(it.s, it.e, 60);
        var x = el("span", "tn-item-x");
        x.textContent = it.x;
        go.appendChild(q);
        go.appendChild(x);
        go.addEventListener("click", function () { jump(it); });
        var ed = el("button", "tn-small", "編集");
        ed.type = "button";
        ed.addEventListener("click", function () { openNote({ id: it.id }, rectsOfNote(it.id), true); });
        var del = el("button", "mk-del", "×");
        del.type = "button";
        del.setAttribute("aria-label", "このメモを消す");
        del.title = "このメモを消す";
        del.addEventListener("click", function () {
          if (window.confirm("この文章のメモを消します。よろしいですか?")) update(function () { items = items.filter(function (v) { return v.id !== it.id; }); });
        });
        li.appendChild(go);
        li.appendChild(ed);
        li.appendChild(del);
        list.appendChild(li);
      });
      if (orphans.length) list.appendChild(el("li", "mk-lost", "本文が変わったため、位置を見つけられないメモが" + orphans.length + "件あります(表示されません)。"));
      if (!items.length && !orphans.length) list.appendChild(el("li", "mk-empty", "まだ文章メモはありません。"));
    }
    if (tools) {
      btnEl = el("button", "page-tool", '<span aria-hidden="true">✎</span> 文章メモ <span class="mk-count" hidden></span>');
      btnEl.type = "button";
      btnEl.setAttribute("aria-expanded", "false");
      btnEl.setAttribute("aria-controls", "tn-panel");
      btnEl.title = "このページの文章メモの一覧";
      countEl = btnEl.querySelector(".mk-count");
      var panel = el("div", "mk-panel tn-panel");
      panel.id = "tn-panel";
      panel.hidden = true;
      panel.appendChild(el("p", "mk-hint", "本文の文章を選ぶ(スマホは長押し)と出るバーの「メモ」で、その文章にメモを付けられます。メモはこの端末のブラウザにだけ保存されます。ページ全体のメモは「メモ」ボタンへ。"));
      list = el("ul", "mk-list");
      panel.appendChild(list);
      exp = el("button", "page-tool", "このページの文章メモを書き出す(テキスト)");
      exp.type = "button";
      exp.addEventListener("click", function () {
        tnDownload("aws-textbook-memo.txt", tnToText([{ path: url, title: pageTitle(), recs: items.map(toRec) }]));
      });
      panel.appendChild(exp);
      wipe = el("button", "page-tool mk-wipe", "このページの文章メモをすべて消す");
      wipe.type = "button";
      wipe.addEventListener("click", function () {
        if (window.confirm("このページの文章メモをすべて消します。よろしいですか?")) { closePop(); update(function () { items = []; orphans = []; }); }
      });
      panel.appendChild(wipe);
      btnEl.addEventListener("click", function () {
        var open = panel.hidden;
        panel.hidden = !open;
        btnEl.setAttribute("aria-expanded", open);
      });
      tools.appendChild(btnEl);
      var head = tools.closest(".page-head");
      var ref = main.querySelector(".mk-panel") || head;
      if (ref && ref.parentNode) ref.parentNode.insertBefore(panel, ref.nextSibling); else main.insertBefore(panel, main.firstChild);
    }
    window.addEventListener("aws-textbook-textnotes-reset", function () { closePop(); items = []; orphans = []; render(); });
    window.addEventListener("storage", function (e) {
      if (e.key !== TN_KEY) return;
      closePop();
      loadItems();
      render();
    });

    loadItems();
    render();
  }

  // ---- スワイプでの前後ページ移動(スマホ・タッチ端末。他の機能から独立。実装はこの節と style.css の「スワイプでの前後ページ移動」だけ) ----
  // 本文を左右にスワイプすると、ページ末尾の「前へ/次へ」リンク(main 直下の nav.pager の a.prev・a.next)の先へ移動する。
  // 対象は main がふつうの本文のページ(サービス・用語・運用シナリオ・ニュース・学習範囲など)。問題集(main.quiz-page)・参考書とまとめ冊子(main.booklet)は対象外。
  // 移動するのは、1本指・水平が優位・一定の距離と速さ・画面の左右20pxの外から始まったスワイプだけ。表・コード・図・横にスクロールできる要素・入力欄・
  // 各種パネル・モーダル・選択バー・文章の選択中・拡大表示・運用シナリオの構成演習の章・ピンチで拡大中は無効。離したあと短い確認(取り消せる)を出してから移動する。
  // 設定は表示設定の「スワイプでページ移動」(prefs.swipe="off" でオフ。既定はオン)。JavaScript が動かなくても前へ/次へのリンクは今までどおり使える
  var SWIPE_EDGE = 20;          // 画面の左右の端(ブラウザの戻る/進むジェスチャーと干渉する)
  var SWIPE_MIN = 90;           // 移動に必要な水平距離(px)の下限。画面幅の22%と大きいほうを使う
  var SWIPE_MAX_MS = 800;       // 触ってから離すまでの上限
  var SWIPE_MIN_SPEED = 0.25;   // 平均の速さ(px/ms)の下限
  var SWIPE_CONFIRM_MS = 450;   // 離してから移動するまで。この間に触れる・スクロールする・キーを押すと取り消せる
  var SWIPE_SKIP = "table, pre, code, svg, figure, input, textarea, select, option, video, audio, iframe, [contenteditable], " +
    ".prefs-panel, .sel-bar, .term-pop, .mk-panel, .note-panel, .rv-list, .fig-overlay, .tts-bar, .read-resume, .search-results, .toc-search, .page-toc, [role=dialog], dialog";

  function swipeTouchCapable() {
    return (navigator.maxTouchPoints || 0) > 0 || "ontouchstart" in window;
  }

  function setupSwipePrefs() {
    if (!swipeTouchCapable()) return;
    var panel = document.querySelector(".prefs-panel");
    if (!panel) return;
    var row = choiceRow("スワイプでページ移動", "swipe", [["", "オン"], ["off", "オフ"]]);
    row.appendChild(el("span", "prefs-hint", "本文を左右にスワイプすると前後のページへ移動します。表・図・コード・画面の左右の端では動きません。"));
    panel.appendChild(row);
  }

  function setupSwipeNav(main) {
    if (main.classList.contains("quiz-page") || main.classList.contains("booklet")) return;
    var pager = main.querySelector(":scope > nav.pager");
    if (!pager) return;
    var links = { prev: pager.querySelector("a.prev"), next: pager.querySelector("a.next") };
    if (!links.prev && !links.next) return;
    var exSection = null;
    var exItem = main.querySelector(".ex-item");
    if (exItem) exSection = exItem.closest("section");

    function destTitle(a) {
      var c = a.cloneNode(true), lb = c.querySelector(".label");
      if (lb) lb.parentNode.removeChild(lb);
      return c.textContent.trim();
    }
    var hint = el("div", "swipe-hint");
    hint.hidden = true;
    hint.setAttribute("aria-hidden", "true");
    var hintDir = el("span", "swipe-hint-dir");
    var hintTitle = el("span", "swipe-hint-title");
    hint.appendChild(hintDir);
    hint.appendChild(hintTitle);
    document.body.appendChild(hint);

    var st = null, dead = false, timer = 0, shownDir = "";
    function show(dir, progress, committed) {
      var a = links[dir];
      if (!a) return;
      if (shownDir !== dir) {
        shownDir = dir;
        hint.setAttribute("data-dir", dir);
        hintDir.textContent = dir === "prev" ? "← 前のページ" : "次のページ →";
        hintTitle.textContent = destTitle(a);
      }
      hint.hidden = false;
      hint.classList.toggle("go", !!committed);
      hint.style.setProperty("--swipe-p", String(Math.max(0, Math.min(1, progress))));
    }
    function hide() {
      hint.hidden = true;
      hint.classList.remove("go");
      shownDir = "";
    }
    function cancelPending() {
      if (timer) { clearTimeout(timer); timer = 0; hide(); }
    }
    function enabled() {
      if (prefs.swipe === "off") return false;
      if (window.visualViewport && window.visualViewport.scale > 1.02) return false;   // ピンチで拡大中
      if (document.querySelector(".fig-overlay, .prefs-panel:not([hidden]), .sel-bar:not([hidden])")) return false;
      return true;
    }
    function hasSelection() {
      var s = window.getSelection ? window.getSelection() : null;
      return !!(s && !s.isCollapsed && String(s).length);
    }
    function blocked(target) {
      if (!(target instanceof Element)) return true;
      if (!main.contains(target)) return true;
      if (target.closest(SWIPE_SKIP)) return true;
      if (exSection && exSection.contains(target)) return true;
      for (var n = target; n && n !== document.body && n !== root; n = n.parentElement) {
        if (n.scrollWidth > n.clientWidth + 1) {
          var ox = getComputedStyle(n).overflowX;
          if (ox === "auto" || ox === "scroll") return true;
        }
      }
      return false;
    }
    function hpos() { return window.scrollX + (window.visualViewport ? window.visualViewport.pageLeft : 0); }   // 横にずれたら(ページが横にスクロールした・拡大して動かした)移動しない
    function need() { return Math.max(SWIPE_MIN, window.innerWidth * 0.22); }

    document.addEventListener("touchstart", function (e) {
      cancelPending();
      if (e.touches.length !== 1) { dead = true; st = null; hide(); return; }
      dead = false;
      st = null;
      var t = e.touches[0];
      if (!enabled() || hasSelection()) return;
      if (t.clientX < SWIPE_EDGE || t.clientX > window.innerWidth - SWIPE_EDGE) return;
      if (blocked(e.target)) return;
      st = { x: t.clientX, y: t.clientY, t: Date.now(), sx: hpos(), dx: 0, dy: 0, h: false };
    }, { passive: true });

    document.addEventListener("touchmove", function (e) {
      if (!st) return;
      if (e.touches.length !== 1) { dead = true; st = null; hide(); return; }
      var t = e.touches[0];
      st.dx = t.clientX - st.x;
      st.dy = t.clientY - st.y;
      var ax = Math.abs(st.dx), ay = Math.abs(st.dy);
      if (!st.h) {
        if (ay > 12 && ay > ax * 0.6) { st = null; hide(); return; }   // 縦スクロール
        if (ax > 16 && ax > ay * 1.7) st.h = true;                       // 水平が優位
      }
      if (st.h) {
        if (hpos() !== st.sx || hasSelection()) { st = null; hide(); return; }
        if (ay > ax * 0.6) { hide(); return; }
        var dir = st.dx < 0 ? "next" : "prev";
        if (!links[dir]) { hide(); return; }
        show(dir, ax / need(), false);
      }
    }, { passive: true });

    document.addEventListener("touchend", function (e) {
      var s = st;
      st = null;
      if (e.touches.length) { dead = true; hide(); return; }
      if (!s || dead || !s.h) { hide(); return; }
      var ax = Math.abs(s.dx), ay = Math.abs(s.dy), dt = Math.max(1, Date.now() - s.t);
      var dir = s.dx < 0 ? "next" : "prev";
      var ok = links[dir] && ax >= need() && ay <= ax * 0.6 &&
        dt <= SWIPE_MAX_MS && ax / dt >= SWIPE_MIN_SPEED && !hasSelection() && hpos() === s.sx;
      if (!ok) { hide(); return; }
      show(dir, 1, true);
      var go = links[dir].href;
      timer = setTimeout(function () {
        timer = 0;
        location.href = go;
      }, SWIPE_CONFIRM_MS);
    }, { passive: true });
    document.addEventListener("touchcancel", function () { st = null; dead = false; hide(); }, { passive: true });
    // 移動までの短い間に、画面を触る・スクロールする・キーを押す・クリックすると取り消す
    window.addEventListener("scroll", cancelPending, { passive: true });
    document.addEventListener("keydown", cancelPending);
    document.addEventListener("click", cancelPending, true);
    // 戻る・進むで戻ってきたとき(bfcache)に確認の表示が残らないようにする
    window.addEventListener("pageshow", function () { cancelPending(); hide(); });
    window.addEventListener("pagehide", function () { if (timer) { clearTimeout(timer); timer = 0; } });
  }

  // ---- 下部ナビゲーション(スマホ幅だけ。独立した機能。CSS は style.css 末尾の「下部ナビゲーション」ブロック) ----
  // 画面下に固定のバー(前へ・目次・検索・表示設定・次へ。前後・目次のないページは ホーム・検索・表示設定)を出す。
  // ・html の class: bn-on = バーを使う(スマホ幅かつ設定がオン)/ bn-hide = いま隠している
  // ・CSS 変数 --bottom-nav-h = いま画面の下をふさいでいる高さ(バーが見えているときは 56px+セーフエリア、隠れているときは 0)。
  //   画面の下に固定する他の部品は bottom: calc(16px + max(var(--bottom-nav-h, 0px), env(safe-area-inset-bottom, 0px))) のように、バーの上に積む
  // ・隠す条件:下へスクロール中/入力欄・選択欄にフォーカス中(キーボード表示中)/文章の選択バーが出ている間/運用シナリオの構成演習の章が画面に見えている間
  // ・設定は prefs.bnav("off" でオフ。既定はオン)。印刷・PC幅・JavaScript が動かない環境では出さない
  var bnavQuery = window.matchMedia ? window.matchMedia("(max-width: 720px)") : null;
  var bnav = null;
  function bnavWanted() { return prefs.bnav !== "off" && !!bnavQuery && bnavQuery.matches; }
  function bnApply() { if (bnav) bnav.refresh(); }
  function bnavPrefRow() {
    var row = choiceRow("下部ナビゲーション", "bnav", [["", "オン"], ["off", "オフ"]]);
    row.appendChild(el("span", "prefs-hint", "スマホの画面幅のときだけ、画面の下に前へ・目次・検索・表示設定・次へのバーを出します。下にスクロールすると隠れます。"));
    return row;
  }
  function bnIcon(d) {
    return '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false"><path d="' + d + '"/></svg>';
  }
  var BN_ICONS = {
    prev: "M15 5l-7 7 7 7",
    next: "M9 5l7 7-7 7",
    toc: "M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01",
    search: "M10.5 4a6.5 6.5 0 1 0 0 13a6.5 6.5 0 0 0 0-13zM15.5 15.5l5 5",
    prefs: "M4 7h8M16 7h4M4 17h4M12 17h8M14 4v6M10 14v6",
    home: "M4 11l8-7 8 7M6 10v10h4v-6h4v6h4V10"
  };
  function setupBottomNav() {
    if (!bnavQuery || document.querySelector(".bottom-nav")) return;
    var pager = document.querySelector("nav.pager");
    var nav = el("nav", "bottom-nav");
    nav.setAttribute("aria-label", "ページ下部のナビゲーション");
    function cell(tag, label, icon, aria) {
      var c = el(tag, "bn-item", bnIcon(icon) + '<span class="bn-label">' + label + "</span>");
      if (tag === "button") c.type = "button";
      if (aria) c.setAttribute("aria-label", aria);
      nav.appendChild(c);
      return c;
    }
    function linkTitle(a) {
      var c = a.cloneNode(true), l = c.querySelector(".label");
      if (l) l.remove();
      return c.textContent.replace(/\s+/g, " ").trim();
    }
    function pageCell(sel, label, icon, word) {
      var a = pager ? pager.querySelector(sel) : null;
      if (a) {
        var c = cell("a", label, icon, word + ":" + linkTitle(a));
        c.href = a.href;
        return c;
      }
      var d = cell("span", label, icon, word + "はありません");
      d.setAttribute("role", "link");
      d.setAttribute("aria-disabled", "true");
      d.classList.add("is-disabled");
      return d;
    }
    var toc = pager ? pager.querySelector("a.toc") : null;
    var onTop = !!document.getElementById("site-q");
    if (toc) {
      pageCell("a.prev", "前へ", BN_ICONS.prev, "前のページ");
      var t = cell("a", "目次", BN_ICONS.toc, linkTitle(toc));
      t.href = toc.href;
    } else if (!onTop) {
      var h = cell("a", "ホーム", BN_ICONS.home, "トップページへ");
      h.href = base + "index.html";
    }
    var s = cell("a", "検索", BN_ICONS.search, "全ページを検索");
    s.href = base + "index.html#search";
    s.addEventListener("click", function (e) {
      var q = document.getElementById("site-q");
      if (!q) return;
      e.preventDefault();
      q.scrollIntoView({ block: "center" });
      q.focus();
    });
    var aa = document.querySelector(".site-tools .tool-aa");
    var pb = null;
    if (aa) {
      pb = cell("button", "表示設定", BN_ICONS.prefs, "表示設定");
      pb.setAttribute("aria-expanded", "false");
      pb.addEventListener("click", function (e) {
        e.stopPropagation();  // document の「外を押したら閉じる」に、開いた直後に閉じられないようにする
        aa.click();
      });
    }
    if (toc) pageCell("a.next", "次へ", BN_ICONS.next, "次のページ");
    nav.style.setProperty("--bn-cols", nav.children.length);
    document.body.appendChild(nav);

    var scrollHidden = false, lastY = window.pageYOffset, ticking = false, typing = false;
    var TEXTLESS = /^(button|submit|reset|checkbox|radio|range|color|file|image)$/i;
    function isTyping(t) {
      if (!t || t.nodeType !== 1) return false;
      if (t.isContentEditable) return true;
      if (t.tagName === "TEXTAREA" || t.tagName === "SELECT") return true;
      return t.tagName === "INPUT" && !TEXTLESS.test(t.type || "text");
    }
    function visible(e) {
      if (!e || !e.getClientRects().length) return false;
      var r = e.getBoundingClientRect();
      return r.bottom > 0 && r.top < window.innerHeight;
    }
    function exerciseVisible() {
      var it = document.querySelector("main .ex-item, main .ex-free");
      if (!it) return false;
      return visible(it.closest("section.chapter") || it);
    }
    function panelOpen() { return !!aa && aa.getAttribute("aria-expanded") === "true"; }
    function refresh() {
      var on = bnavWanted();
      root.classList.toggle("bn-on", on);
      if (!on) { root.classList.remove("bn-hide"); return; }
      var sb = document.querySelector(".sel-bar:not([hidden])");
      var forced = typing || !!sb;
      var keep = panelOpen() || !!nav.querySelector(":focus-visible");
      var hide = forced || ((scrollHidden || exerciseVisible()) && !keep);
      root.classList.toggle("bn-hide", hide);
      if (pb) {
        pb.setAttribute("aria-expanded", panelOpen());
        pb.classList.toggle("is-active", panelOpen());
      }
    }
    function onScroll() {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function () {
        ticking = false;
        var y = window.pageYOffset, dy = y - lastY;
        var max = document.documentElement.scrollHeight - window.innerHeight;
        if (y <= 80 || y >= max - 40) { scrollHidden = false; lastY = y; }
        else if (dy > 8) { scrollHidden = true; lastY = y; }
        else if (dy < -8) { scrollHidden = false; lastY = y; }
        refresh();
      });
    }
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", refresh);
    if (bnavQuery.addEventListener) bnavQuery.addEventListener("change", refresh);
    document.addEventListener("focusin", function (e) { typing = isTyping(e.target); refresh(); });
    document.addEventListener("focusout", function () {
      setTimeout(function () { typing = isTyping(document.activeElement); refresh(); }, 0);
    });
    document.addEventListener("selectionchange", function () { setTimeout(refresh, 60); });
    // 構成演習のタブ切り替え・設定パネルの開閉など、スクロールを伴わない表示の変化に合わせる
    document.addEventListener("click", function () { setTimeout(refresh, 80); });
    if (aa && window.MutationObserver) new MutationObserver(refresh).observe(aa, { attributes: true, attributeFilter: ["aria-expanded"] });
    var selBar = document.querySelector(".sel-bar");
    if (selBar && window.MutationObserver) new MutationObserver(refresh).observe(selBar, { attributes: true, attributeFilter: ["hidden"] });
    bnav = { refresh: refresh };
    refresh();
  }

  function init() {
    reviewChapters = findReviewChapters(document.querySelector("main"));
    ttsInit();
    apply();
    setupHeader();
    setupPageTools();
    setupPopups();
    var main = document.querySelector("main");
    if (main) { setupFigures(main); setupFolds(main); setupChapterFolds(main); setupChapterReaders(main); buildReviewLists(); setupProgress(main); }
    reviewSyncers.forEach(function (f) { f(); });
    setupMarkPrefs();
    setupTextNotePrefs();
    setupSwipePrefs();
    if (main) setupMarkers(main);
    if (main) setupSwipeNav(main);
    addEventListener("aws-textbook-change", syncAll);
    addEventListener("storage", function (e) { if (e.key === BM_KEY || e.key === NOTE_KEY) syncAll(); });
    syncAll();
    setupBottomNav();
    // マイページ(しおり・メモの一覧・書き出し・読み込み)は、#my-root があるページだけ読み込む
    if (document.getElementById("my-root")) {
      var s = document.createElement("script");
      s.src = base + "js/mypage.js";
      document.head.appendChild(s);
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
