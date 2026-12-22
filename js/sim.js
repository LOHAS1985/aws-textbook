// 運用シナリオの構成演習(build.py が運用シナリオのページと目次で読み込む。直接編集する)
// ・2章「構成を組み立てる」に、自由に組み立てる/穴埋めで解く/解説を読む のタブを付ける。
//   3章以降(答えの構成図・使うサービス・構築の流れ・ポイント)は「解説を読む」のときだけ表示する
// ・穴埋め:図の空欄と設定の問いを選び、答え合わせをする
// ・自由構成:部品を図に置いて矢印でつなぎ、正解の構成(build.py が #ex-graph に埋め込む)と比べる
// ・目次:解いたことのある演習の結果を、シナリオ名の横に表示する
// 本文の書き方:
//   <div class="ex-item" data-node="図のノードID(省略可)">
//     <p class="ex-q">問い</p>
//     <ul class="ex-choices">
//       <li data-ok data-short="図に出す短い名前">正解の選択肢<span class="ex-why">解説</span></li>
//       <li data-short="…">不正解の選択肢<span class="ex-why">解説</span></li>
//     </ul>
//   </div>
// ・要件チェック:問いに data-req="1" や data-req="1,3"(1章の箇条書きの番号)を付けると、答え合わせのあと
//   要件ごとに「満たした」「満たさなかった」を分けて示す。付けていない問いは要件に数えない
// 選択肢・部品は表示のたびに並べ替える。結果は閲覧者のブラウザ(localStorage)にだけ保存する。
(function () {
  // 表示言語(日本語/English)の文言は site.js の辞書(window.AWSB_I18N)から引く
  var T = (window.AWSB_I18N && window.AWSB_I18N.t) || function (k) { return k; };
  var EN = !!window.AWSB_I18N && window.AWSB_I18N.lang === "en";
  var KEY = "aws-textbook-ex:", FREE_KEY = "aws-textbook-free:";
  var SVGNS = "http://www.w3.org/2000/svg";

  function store(key, value) {
    try {
      if (value === undefined) return JSON.parse(localStorage.getItem(key) || "null");
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) { return null; }
  }
  function slugOf(path) {
    var m = /([^\/]+)\.html$/.exec(path);
    return m ? m[1] : "";
  }
  function today() {
    var d = new Date();
    return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate();
  }
  function shuffle(list) {
    for (var i = list.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = list[i]; list[i] = list[j]; list[j] = t;
    }
    return list;
  }
  function el(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html !== undefined) e.innerHTML = html;
    return e;
  }
  function toRead() { document.dispatchEvent(new CustomEvent("ex-read")); }
  function svg(tag, attrs) {
    var e = document.createElementNS(SVGNS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  }

  // ---- 目次:解いたことのある演習に結果を表示する(運用シナリオの一覧でも、同じ slug の演習の結果を出す) ----
  function markIndex() {
    var links = document.querySelectorAll(".toc-category li a");
    for (var i = 0; i < links.length; i++) {
      var name = links[i].querySelector(".name");
      if (!name) continue;
      var slug = slugOf(links[i].getAttribute("href"));
      var r = store(KEY + slug), f = store(FREE_KEY + slug);
      if (r) {
        var b = el("span", "ex-badge" + (r.score === r.total ? " ex-badge-ok" : ""));
        b.textContent = T("sim.badge.fill", { s: r.score, t: r.total });
        name.appendChild(b);
      }
      if (f && f.ok) {
        var c = el("span", "ex-badge ex-badge-ok");
        c.textContent = T("sim.badge.free");
        name.appendChild(c);
      }
    }
  }

  // ---- 要件チェック ----
  // 1章「やりたいこと」の箇条書き(要件)。2章の問いの data-req に、要件の番号(1から、カンマ区切り)を書くと対応づく
  function requirementItems() {
    var first = document.querySelector("main section.chapter");
    return first ? Array.prototype.slice.call(first.querySelectorAll(":scope > ul > li, :scope > .chap-fold > ul > li")) : [];
  }
  // 答え合わせの結果を、要件ごとに「満たした」「満たさなかった」に分けて示す(対応づけが無ければ何も出さない)
  function showRequirements(items, box) {
    var reqs = requirementItems();
    var state = {}, mapped = false;
    items.forEach(function (item) {
      var attr = item.getAttribute("data-req");
      if (!attr) return;
      var ok = item.classList.contains("is-ok");
      attr.split(",").forEach(function (s) {
        var n = parseInt(s, 10);
        if (!(n >= 1 && n <= reqs.length)) return;
        mapped = true;
        if (!ok) state[n] = false;
        else if (state[n] === undefined) state[n] = true;
      });
    });
    box.textContent = "";
    box.hidden = !mapped;
    if (!mapped) return;
    var nums = Object.keys(state).map(Number).sort(function (a, b) { return a - b; });
    var groups = [[T("sim.req.ok"), true, "ok"], [T("sim.req.ng"), false, "ng"]];
    groups.forEach(function (g) {
      var list = nums.filter(function (n) { return state[n] === g[1]; });
      if (!list.length) return;
      var part = el("div", "ex-req-group ex-req-" + g[2]);
      part.appendChild(el("h4", "", g[0] + "(" + list.length + ")"));
      var ul = el("ul");
      list.forEach(function (n) {
        var li = document.createElement("li");
        li.textContent = reqs[n - 1].textContent.replace(/\s+/g, " ").trim();
        ul.appendChild(li);
      });
      part.appendChild(ul);
      box.appendChild(part);
    });
  }

  // ---- 穴埋め ----
  function setupFill(items, slug, wrap) {
    function nodeOf(item) {
      var id = item.getAttribute("data-node");
      return id ? wrap.querySelector('svg g[data-node="' + id + '"]') : null;
    }
    function setNode(item, text, cls) {
      var g = nodeOf(item);
      if (!g) return;
      var label = g.querySelector("text");
      if (!label.hasAttribute("data-blank")) label.setAttribute("data-blank", label.textContent);
      label.textContent = text === null ? label.getAttribute("data-blank") : text;
      g.querySelector("rect").setAttribute("class", cls);
    }
    function shortOf(li) {
      return li.getAttribute("data-short") || li.querySelector("label").textContent;
    }

    for (var i = 0; i < items.length; i++) {
      var ul = items[i].querySelector(".ex-choices");
      var lis = shuffle(Array.prototype.slice.call(ul.children));
      for (var j = 0; j < lis.length; j++) {
        var li = lis[j];
        ul.appendChild(li);
        var label = el("label");
        var input = el("input");
        input.type = "radio";
        input.name = "ex" + i;
        label.appendChild(input);
        var nodes = Array.prototype.slice.call(li.childNodes);
        for (var k = 0; k < nodes.length; k++) {
          if (!(nodes[k].classList && nodes[k].classList.contains("ex-why"))) label.appendChild(nodes[k]);
        }
        li.insertBefore(label, li.firstChild);
        input.addEventListener("change", (function (item, li) {
          return function () {
            var all = item.querySelectorAll("li");
            for (var k = 0; k < all.length; k++) all[k].classList.remove("ex-selected");
            li.classList.add("ex-selected");
            setNode(item, shortOf(li), "dg-blank dg-filled");
          };
        })(items[i], li));
      }
      items[i].appendChild(el("div", "ex-feedback"));
    }

    var bar = el("div", "ex-actions",
      '<button type="button" class="ex-check">' + T("sim.check") + '</button>'
      + '<button type="button" class="ex-reset" hidden>' + T("sim.reset") + '</button>'
      + '<button type="button" class="ex-to-read ex-sub" hidden>' + T("sim.toread") + '</button>'
      + '<p class="ex-result" role="status"></p>');
    bar.querySelector(".ex-to-read").addEventListener("click", toRead);
    var reqBox = el("div", "ex-reqs");
    reqBox.hidden = true;
    bar.appendChild(reqBox);
    items[items.length - 1].parentNode.insertBefore(bar, items[items.length - 1].nextSibling);
    var result = bar.querySelector(".ex-result");
    var prev = store(KEY + slug);
    if (prev) result.textContent = T("sim.prev", { t: prev.total, s: prev.score, d: prev.date });

    function choiceHtml(li) {
      var label = li.querySelector("label").cloneNode(true);
      label.removeChild(label.querySelector("input"));
      return label.innerHTML;
    }

    bar.querySelector(".ex-check").addEventListener("click", function () {
      var score = 0;
      for (var i = 0; i < items.length; i++) {
        var item = items[i];
        var chosen = item.querySelector("input:checked");
        var chosenLi = chosen ? chosen.closest("li") : null;
        var answer = item.querySelector("li[data-ok]");
        var ok = chosenLi === answer;
        if (ok) score++;
        item.classList.add(ok ? "is-ok" : "is-ng");
        answer.classList.add("ex-answer");
        if (chosenLi && !ok) chosenLi.classList.add("ex-wrong");
        var inputs = item.querySelectorAll("input");
        for (var k = 0; k < inputs.length; k++) inputs[k].disabled = true;
        var fb = "";
        if (!ok) {
          fb += chosenLi
            ? '<p><span class="ex-mark ng">×</span>' + choiceHtml(chosenLi) + ":"
              + chosenLi.querySelector(".ex-why").innerHTML + "</p>"
            : '<p><span class="ex-mark ng">×</span>' + T("sim.noanswer") + '</p>';
        }
        fb += '<p><span class="ex-mark ok">○</span>' + choiceHtml(answer) + ":"
          + answer.querySelector(".ex-why").innerHTML + "</p>";
        item.querySelector(".ex-feedback").innerHTML = fb;
        setNode(item, shortOf(answer), ok ? "dg-ok" : "dg-ng");
      }
      showRequirements(items, reqBox);
      store(KEY + slug, { score: score, total: items.length, date: today() });
      result.textContent = T("sim.result", { t: items.length, s: score })
        + (score === items.length ? T("sim.result.all") : T("sim.result.some"));
      this.hidden = true;
      bar.querySelector(".ex-reset").hidden = false;
      bar.querySelector(".ex-to-read").hidden = false;
    });

    bar.querySelector(".ex-reset").addEventListener("click", function () {
      for (var i = 0; i < items.length; i++) {
        var item = items[i];
        item.classList.remove("is-ok", "is-ng");
        var lis = item.querySelectorAll("li");
        for (var k = 0; k < lis.length; k++) lis[k].classList.remove("ex-answer", "ex-wrong", "ex-selected");
        var inputs = item.querySelectorAll("input");
        for (k = 0; k < inputs.length; k++) { inputs[k].disabled = false; inputs[k].checked = false; }
        item.querySelector(".ex-feedback").innerHTML = "";
        setNode(item, null, "dg-blank");
      }
      result.textContent = "";
      reqBox.textContent = "";
      reqBox.hidden = true;
      this.hidden = true;
      bar.querySelector(".ex-to-read").hidden = true;
      bar.querySelector(".ex-check").hidden = false;
      wrap.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  // ---- 自由構成 ----
  function setupFree(graph, slug, box) {
    var colw = graph.colw, rowh = graph.rowh, M = 24, NW = colw - 20, NH = 46;
    var maxX = 0, maxY = 0;
    graph.nodes.forEach(function (n) { maxX = Math.max(maxX, n.x); maxY = Math.max(maxY, n.y); });
    var W = M * 2 + (Math.ceil(maxX) + 1) * colw, H = M * 2 + (Math.ceil(maxY) + 1) * rowh;
    var byId = {};
    graph.nodes.forEach(function (n) { byId[n.id] = n; });

    box.innerHTML = '<p class="ex-free-help">' + T("sim.free.a")
      + '<strong>' + T("sim.free.b") + '</strong>' + T("sim.free.c") + '</p>'
      + '<div class="ex-palette"></div>'
      + '<div class="fig-scroll ex-canvas-wrap"></div>'
      + '<div class="ex-actions"><button type="button" class="ex-judge">' + T("sim.judge") + '</button>'
      + '<button type="button" class="ex-del ex-sub">' + T("sim.del") + '</button>'
      + '<button type="button" class="ex-clear ex-sub">' + T("sim.clear") + '</button>'
      + '<button type="button" class="ex-show ex-sub">' + T("sim.show") + '</button>'
      + '<button type="button" class="ex-to-read ex-sub" hidden>' + T("sim.toread") + '</button></div>'
      + '<ul class="ex-free-result" role="status"></ul>';
    var readBtn = box.querySelector(".ex-to-read");
    readBtn.addEventListener("click", toRead);
    var palette = box.querySelector(".ex-palette");
    var canvas = svg("svg", { "class": "ex-canvas", viewBox: "0 0 " + W + " " + H,
      style: "max-width:" + W + "px;min-width:" + Math.min(W, 480) + "px", role: "img", "aria-label": T("sim.canvas.aria") });
    var defs = svg("defs", {});
    var marker = svg("marker", { id: "exfree-head", viewBox: "0 0 10 10", refX: 9, refY: 5,
      markerWidth: 7, markerHeight: 7, orient: "auto-start-reverse" });
    marker.appendChild(svg("path", { d: "M0,0 L10,5 L0,10 z", "class": "dg-head" }));
    defs.appendChild(marker);
    canvas.appendChild(defs);
    var edgeLayer = svg("g", {}), nodeLayer = svg("g", {});
    canvas.appendChild(edgeLayer);
    canvas.appendChild(nodeLayer);
    box.querySelector(".ex-canvas-wrap").appendChild(canvas);
    var resultList = box.querySelector(".ex-free-result");

    var placed = [], links = [], selected = null, seq = 0;

    var parts = shuffle(graph.nodes.map(function (n) { return n.label; }).concat(graph.distractors));
    parts.forEach(function (label) {
      var b = el("button", "ex-part");
      b.type = "button";
      b.textContent = label;
      b.addEventListener("click", function () { addNode(label); });
      palette.appendChild(b);
    });
    function syncPalette() {
      var used = {};
      placed.forEach(function (n) { used[n.label] = true; });
      var bs = palette.querySelectorAll(".ex-part");
      for (var i = 0; i < bs.length; i++) bs[i].disabled = !!used[bs[i].textContent];
    }

    function freeSlot() {
      for (var r = 0; ; r++) {
        for (var c = 0; c * colw + NW + M <= W; c++) {
          var x = M + c * colw + 10, y = M + r * rowh + (rowh - NH) / 2;
          var hit = placed.some(function (n) { return Math.abs(n.x - x) < NW && Math.abs(n.y - y) < NH + 10; });
          if (!hit) {
            if (y + NH + M > H) { H = y + NH + M; canvas.setAttribute("viewBox", "0 0 " + W + " " + H); }
            return { x: x, y: y };
          }
        }
      }
    }

    function addNode(label, x, y) {
      var pos = x === undefined ? freeSlot() : { x: x, y: y };
      var n = { id: "n" + (seq++), label: label, x: pos.x, y: pos.y };
      n.g = svg("g", { "class": "ex-node", tabindex: 0 });
      n.rect = svg("rect", { width: NW, height: NH, rx: 8, "class": "dg-box" });
      n.text = svg("text", { x: NW / 2, y: NH / 2 + 5, "text-anchor": "middle", "class": "dg-t" });
      n.text.textContent = label;
      n.g.appendChild(n.rect);
      n.g.appendChild(n.text);
      nodeLayer.appendChild(n.g);
      placed.push(n);
      move(n);
      bindDrag(n);
      syncPalette();
      clearResult();
      return n;
    }
    function move(n) {
      n.g.setAttribute("transform", "translate(" + n.x + "," + n.y + ")");
    }
    function select(n) {
      if (selected) selected.rect.classList.remove("ex-sel");
      selected = n;
      if (n) n.rect.classList.add("ex-sel");
    }
    function tap(n) {
      if (!selected) return select(n);
      if (selected === n) return select(null);
      var a = selected, b = n;
      var idx = -1;
      links.forEach(function (l, i) { if (l.a === a && l.b === b) idx = i; });
      if (idx >= 0) links.splice(idx, 1); else links.push({ a: a, b: b });
      select(null);
      drawLinks();
      clearResult();
    }
    function bindDrag(n) {
      var start = null;
      n.g.addEventListener("pointerdown", function (e) {
        var p = point(e);
        start = { px: p.x, py: p.y, x: n.x, y: n.y, moved: false };
        n.g.setPointerCapture(e.pointerId);
        e.preventDefault();
      });
      n.g.addEventListener("pointermove", function (e) {
        if (!start) return;
        var p = point(e), dx = p.x - start.px, dy = p.y - start.py;
        if (Math.abs(dx) + Math.abs(dy) > 4) start.moved = true;
        if (!start.moved) return;
        n.x = Math.max(0, Math.min(W - NW, start.x + dx));
        n.y = Math.max(0, Math.min(H - NH, start.y + dy));
        move(n);
        drawLinks();
      });
      n.g.addEventListener("pointerup", function () {
        if (start && !start.moved) tap(n);
        start = null;
      });
      n.g.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); tap(n); }
      });
    }
    function point(e) {
      var pt = canvas.createSVGPoint();
      pt.x = e.clientX; pt.y = e.clientY;
      var m = canvas.getScreenCTM();
      return m ? pt.matrixTransform(m.inverse()) : { x: e.clientX, y: e.clientY };
    }
    function clip(n, tx, ty) {
      var cx = n.x + NW / 2, cy = n.y + NH / 2, dx = tx - cx, dy = ty - cy;
      if (!dx && !dy) return [cx, cy];
      var t = Math.min(dx ? NW / 2 / Math.abs(dx) : 1e9, dy ? NH / 2 / Math.abs(dy) : 1e9);
      return [cx + dx * t, cy + dy * t];
    }
    function drawLinks() {
      while (edgeLayer.firstChild) edgeLayer.removeChild(edgeLayer.firstChild);
      links.forEach(function (l) {
        var p1 = clip(l.a, l.b.x + NW / 2, l.b.y + NH / 2), p2 = clip(l.b, l.a.x + NW / 2, l.a.y + NH / 2);
        edgeLayer.appendChild(svg("path", { d: "M" + p1[0] + "," + p1[1] + " L" + p2[0] + "," + p2[1],
          "class": "dg-line" + (l.dash ? " dg-dash" : ""), "marker-end": "url(#exfree-head)" }));
      });
    }
    function removeNode(n) {
      links = links.filter(function (l) { return l.a !== n && l.b !== n; });
      placed.splice(placed.indexOf(n), 1);
      nodeLayer.removeChild(n.g);
      if (selected === n) selected = null;
      drawLinks();
      syncPalette();
      clearResult();
    }
    function clearAll() {
      placed.slice().forEach(removeNode);
      H = M * 2 + (Math.ceil(maxY) + 1) * rowh;
      canvas.setAttribute("viewBox", "0 0 " + W + " " + H);
    }
    function clearResult() {
      resultList.innerHTML = "";
      placed.forEach(function (n) { n.rect.setAttribute("class", "dg-box" + (n === selected ? " ex-sel" : "")); });
    }

    box.querySelector(".ex-del").addEventListener("click", function () { if (selected) removeNode(selected); });
    box.querySelector(".ex-clear").addEventListener("click", clearAll);
    box.querySelector(".ex-show").addEventListener("click", function () {
      clearAll();
      var made = {};
      graph.nodes.forEach(function (gn) {
        made[gn.id] = addNode(gn.label, M + gn.x * colw + 10, M + gn.y * rowh + (rowh - NH) / 2);
        made[gn.id].rect.setAttribute("class", "dg-ok");
      });
      graph.edges.forEach(function (e) { links.push({ a: made[e[0]], b: made[e[1]], dash: e[2] }); });
      drawLinks();
      resultList.innerHTML = '<li>' + T("sim.shown") + '</li>';
      readBtn.hidden = false;
    });

    box.querySelector(".ex-judge").addEventListener("click", function () {
      var need = {}, out = [], ok = true;
      graph.nodes.forEach(function (n) { need[n.label] = true; });
      var have = {};
      placed.forEach(function (n) {
        have[n.label] = true;
        n.rect.setAttribute("class", need[n.label] ? "dg-ok" : "dg-ng");
      });
      graph.nodes.forEach(function (n) {
        if (!have[n.label]) { ok = false; out.push(["ng", T("sim.missing", { l: n.label })]); }
      });
      placed.forEach(function (n) {
        if (!need[n.label]) { ok = false; out.push(["ng", T("sim.extra", { l: n.label })]); }
      });
      var userLinks = {};
      links.forEach(function (l) { userLinks[l.a.label + "→" + l.b.label] = true; });
      var known = {};
      graph.edges.forEach(function (e) {
        var a = byId[e[0]].label, b = byId[e[1]].label;
        known[a + "→" + b] = true;
        if (e[2] || e[3]) known[b + "→" + a] = true;
        if (e[2]) return;  // 点線(補足的なつながり)は、なくてもよい
        if (userLinks[a + "→" + b] || (e[3] && userLinks[b + "→" + a])) return;
        ok = false;
        out.push(["ng", userLinks[b + "→" + a]
          ? T("sim.rev", { a: a, b: b })
          : T("sim.nolink", { a: a, b: b })]);
      });
      links.forEach(function (l) {
        var k = l.a.label + "→" + l.b.label;
        if (known[k] || known[l.b.label + "→" + l.a.label]) return;
        if (!need[l.a.label] || !need[l.b.label]) return;  // 不要な部品のつながりは、部品の指摘だけにする
        ok = false;
        out.push(["ng", T("sim.xlink", { a: l.a.label, b: l.b.label })]);
      });
      if (ok) out.push(["ok", T("sim.correct")]);
      resultList.innerHTML = out.map(function (o) {
        return '<li class="' + o[0] + '"><span class="ex-mark ' + o[0] + '">' + (o[0] === "ok" ? "○" : "×") + "</span>" + o[1] + "</li>";
      }).join("");
      var prev = store(FREE_KEY + slug);
      store(FREE_KEY + slug, { ok: ok || !!(prev && prev.ok), date: today() });
      readBtn.hidden = false;
    });
  }

  // ---- ページの準備 ----
  var items = document.querySelectorAll(".ex-item");
  document.documentElement.classList.add("ex-js");
  if (!items.length) { markIndex(); return; }
  var slug = slugOf(location.pathname);
  var section = items[0].closest("section");
  var fill = el("div", "ex-fill");
  var kids = Array.prototype.slice.call(section.children);
  for (var i = 0; i < kids.length; i++) if (kids[i].tagName !== "H2") fill.appendChild(kids[i]);
  section.appendChild(fill);
  setupFill(items, slug, fill);

  // タブ:自由に組み立てる/穴埋めで解く/解説を読む。
  // 「解説を読む」は、この章より後ろの章(答えの構成図・使うサービス・構築の流れ・ポイント・つながり図)を表示する
  var answers = [];
  for (var s = section.nextElementSibling; s; s = s.nextElementSibling) {
    if (s.matches("section.chapter")) answers.push(s);
  }
  var graphEl = document.getElementById("ex-graph");
  var graph = graphEl ? JSON.parse(graphEl.textContent) : null;
  var free = el("div", "ex-free");
  var panels = [];
  if (graph) panels.push([T("sim.tab.free"), free]);
  panels.push([T("sim.tab.fill"), fill]);
  panels.push([T("sim.tab.read"), null]);
  var READ = panels.length - 1;
  var tabs = el("div", "ex-tabs", panels.map(function (p) {
    return '<button type="button" class="ex-tab">' + p[0] + "</button>";
  }).join(""));
  tabs.setAttribute("role", "group");
  tabs.setAttribute("aria-label", T("sim.tabs.aria"));
  section.insertBefore(tabs, fill);
  if (graph) section.appendChild(free);
  var built = false;
  var buttons = tabs.querySelectorAll(".ex-tab");
  function show(t) {
    for (var i = 0; i < panels.length; i++) {
      buttons[i].setAttribute("aria-pressed", i === t);
      if (panels[i][1]) panels[i][1].hidden = i !== t;
    }
    for (i = 0; i < answers.length; i++) answers[i].hidden = t !== READ;
    if (graph && panels[t][1] === free && !built) { setupFree(graph, slug, free); built = true; }
  }
  for (var t = 0; t < panels.length; t++) buttons[t].addEventListener("click", show.bind(null, t));
  // 答え合わせのあとの「解説を読む」ボタン
  document.addEventListener("ex-read", function () {
    show(READ);
    if (answers[0]) answers[0].scrollIntoView({ behavior: "smooth", block: "start" });
  });
  // ページ内目次などで解説の章へ移るときは、「解説を読む」に切り替える
  function follow() {
    var target = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (!target) return false;
    for (var i = 0; i < answers.length; i++) {
      if (answers[i].contains(target)) { show(READ); target.scrollIntoView(); return true; }
    }
    return false;
  }
  addEventListener("hashchange", follow);
  // 最初は「自由に組み立てる」を開く
  if (!follow()) show(0);
})();
