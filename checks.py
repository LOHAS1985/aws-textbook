"""ビルド時に本文(src/)を検査し、ルール違反を WARNING として返す。

build.py の main() から check_pages() が呼ばれる。検査の内容:
  - メタ情報(title・category・lead)の有無、目次にないカテゴリ、build.py の order にないページ
  - 章立て(h2)がページの種類ごとの決まりどおりか
  - 内部リンクの切れ(ページ・ページ内の見出し)
  - 太字(strong)が1つの段落・項目で3か所を超えていないか
  - 6章「試験・実務でのポイント」が10項目を超えるのに h4 で分けていないか
  - 図のキャプションが「図1」から順に番号が振られているか
  - 表記ゆれ(NOTATION)・古い名称(STALE)・使わない表示(FORBIDDEN)
  - 問題集の整合(選択肢は4つ・正解と選択肢の一致・誤答の解説・1つ/2つ選択の指示)と、
    追加問題データ(domain-N.json)の整合(check_question_data)
表記の決まりを増やすときは NOTATION に (誤りのパターン, 正しい表記) を足す。
薄いページ(加筆の候補)は WARNING ではなく、thin_page_report() の一覧としてビルドの最後に出す。
"""
import json
import posixpath
import re
from html.parser import HTMLParser

import buildcache

from diagrams import text_width

# ページの種類ごとの章(h2)。見出しはこの文字列で始まること(後ろに補足の語を付けてもよい)
CHAPTERS = {
    "services": ["1. サービス概要", "2. 主な機能・特徴", "3. ユースケース", "4. 料金の考え方",
                 "5. 関連サービス", "6. 試験・実務でのポイント", "7. まとめ"],
    "terms": ["1. 詳しい説明", "2. 関連する用語", "3. 関連サービス"],
    "usecases": ["1. やりたいこと", "2. 構成を組み立てる", "3. 構成図", "4. 使うサービスと役割", "5. 構築の流れ",
                 "6. ポイント・注意点"],
    "questions": [],
}

# 表記の統一:(使わない表記の正規表現, 使う表記)
NOTATION = [
    (r"レイテンシ(?!ー)", "レイテンシー"),
    (r"インターフェース", "インターフェイス"),
    (r"サーバ(?!ー|レス)", "サーバー"),
    (r"ユーザ(?!ー)", "ユーザー"),
    (r"オンプレ(?!ミス)", "オンプレミス"),
    (r"オートスケーリング", "Auto Scaling"),
    (r"パラメーター", "パラメータ"),
    (r"プロバイダ(?!ー)", "プロバイダー"),
    (r"ロードバランサ(?!ー)", "ロードバランサー"),
    (r"ルートアカウント", "ルートユーザー"),
    (r"指数バックオフ", "エクスポネンシャルバックオフ"),
    (r"フィルタ(?!ー|リング)", "フィルター"),
    (r"アベイラビリティゾーン", "アベイラビリティーゾーン"),
    (r"フェールオーバー", "フェイルオーバー"),
    (r"セキュリティーグループ", "セキュリティグループ"),
    (r"ブルー/グリーン", "Blue/Green"),
    (r"一つ", "1つ"),
    (r"わかる", "分かる"),
    (r"たとえば", "例えば"),
    (r"全て", "すべて"),
    (r"出来る", "できる"),
    (r"下さい", "ください"),
    (r"[ヶヵカ]月", "か月"),
    (r"[（）]", "半角の ( )"),
    (r"[Ａ-Ｚａ-ｚ０-９]", "半角英数字"),
]

# 古い名称:同じ文に「旧」「以前」「終了」などがあれば、経緯の説明として許す
STALE = [
    ("Enterprise On-Ramp", "Enterprise Support(2027年1月1日に終了)"),
    ("Developerサポート", "Business Support+(2027年1月1日に終了)"),
    ("Business以上のサポートプラン", "Business Support+ 以上のサポートプラン"),
    ("Kinesis Data Firehose", "Amazon Data Firehose"),
    ("AWS Single Sign-On", "IAM Identity Center"),
    ("CloudWatch Events", "Amazon EventBridge"),
    ("Elasticsearch Service", "Amazon OpenSearch Service"),
    ("AWS Chatbot", "Amazon Q Developer in chat applications"),
    ("CodeStar Connections", "CodeConnections"),
]
STALE_OK = re.compile(r"旧|以前|終了|名称が変わ|改名")

# 本文に書かないもの
FORBIDDEN = [
    (r"Notion", "Notionへの言及"),
    (r"一言で言うと", "「一言で言うと」の章(短い説明は lead に書く)"),
    (r"補足[::)]|\(補足|class=\"note\"", "「補足」の表示"),
    (r"(?m)^(<{7}|>{7})( |$)|^={7}$|Updated upstream|Stashed changes", "Gitの競合マーカー"),
    (r"```", "コードブロックの囲み(```)"),
    (r"承知しました|了解しました|追加しました|修正しました|更新しました|以下のとおり修正|TODO|FIXME", "作業の痕跡"),
    (r"まだ関連する用語がありません|本書|このセッション", "仮の文言・制作に関する説明"),
]

# 薄いページの閾値(文字数)。加筆の候補の一覧に使う
THIN_CHARS = 1200

# 問題の品質検査の基準(問題集の作成方針.md「品質チェックの基準」と同じ値にする)
QUALITY_MIN_QUESTIONS = 40       # 問題がこの数以上の問題集だけ、分布の検査をする
POSITION_RANGE = (18, 32)        # 正解の位置(a〜d)ごとの割合(%)の許容範囲。全正解の数で数える(均等なら25%)
POSITION_RANGE_SINGLE = (15, 35)  # 1つ選択の問題だけで数えた許容範囲(%)
POSITION_STREAK = 6              # 1つ選択の正解が、問題ID順に同じ位置でこの回数続いたら偏り
LONGEST_SHARE_MAX = 65           # 1つ選択で、正解が選択肢の中で最長の問題の割合(%)の上限(偶然なら25%)
LENGTH_RATIO_MAX = 1.5           # 1つ選択で、正解の長さ ÷ 誤答の平均の長さ の平均の上限
LENGTH_GAP = (2.0, 15)           # 正解のどれもが、誤答の最長のこの倍以上かつこの文字数以上長い(短い)問題は個別に指摘
SIMILAR_STEM = 0.25              # 問題文の4文字連続(n-gram)の類似度(Jaccard)がこの値以上なら重複・類似の疑い
SIMILAR_CHOICES = 0.85           # 選択肢4つ全体の3文字連続の類似度がこの値以上で、正解の文も同じなら重複の疑い
CATCHALL_MAX_RATE = 3            # 「上記すべて」「いずれも当てはまらない」型の選択肢がある問題の割合(%)の上限
ABSOLUTE_MAX_RATE = 8            # 「すべて」「いずれも」を含む選択肢の割合(%)の上限(誤答の目印になりやすい)
CATCHALL_RE = re.compile(r"(上記|以上|これら|どの選択肢)の?(すべて|全て|いずれも|どれも)|"
                         r"(いずれも|どれも|どちらも)(正しくない|誤り|当てはまらない|適切でない)|"
                         r"^(すべて|全て)(正しい|当てはまる|該当する)")
ABSOLUTE_RE = re.compile(r"すべて|全て|いずれも|どれも")

BLOCK_RE = re.compile(r"<(p|li|td|th|dd)\b[^>]*>(.*?)</\1>", re.S)
HEADING_RE = re.compile(r"<(h[23])((?:\s[^>]*)?)>(.*?)</\1>", re.S)
HREF_RE = re.compile(r'href="([^"]+)"')
SVG_OPEN_RE = re.compile(r'<svg(\s[^>]*)?>(\s*<title\b)?')
FIGURE_SRC_RE = re.compile(r'(<figure class="figure" data-diagram>).*?(<figcaption>)', re.S)


def _text_only(body):
    """タグ・インラインSVG・コードを除き、図の記法は表示される文字列だけにした本文(表記の検査用)。"""
    body = FIGURE_SRC_RE.sub(
        lambda m: m.group(1) + " ".join(re.findall(r'"([^"]*)"', m.group(0))) + m.group(2), body)
    body = re.sub(r"<svg\b.*?</svg>", "", body, flags=re.S)
    body = re.sub(r"<(pre|code)\b.*?</\1>", "", body, flags=re.S)
    body = re.sub(r"<[^>]+>", "", body)
    return body


def _line_of(raw, pos):
    return raw.count("\n", 0, pos) + 1


def _anchor_ids(raw):
    """build.py の add_heading_ids と同じ規則で付く見出しの id と、本文中の id 属性。"""
    ids = set(re.findall(r'\bid="([^"]+)"', raw))
    n2 = n3 = 0
    for tag, attrs, _ in HEADING_RE.findall(raw):
        if tag == "h2":
            n2, n3 = n2 + 1, 0
            ids.add(f"c{n2}")
        else:
            n3 += 1
            ids.add(f"c{n2}-{n3}")
    return ids


def _page_path(key, p):
    """ページの公開パス(拡張子なし)。試験別のページは exams/{試験ID}/... にある。"""
    return p.get("path") or f"{key}/{p['slug']}"


def check_pages(collections, loaded, extra_pages, out_dir, warnings, infos=None):
    """loaded: {コレクションのkey: [ページ]}(各ページに raw = メタ情報を除いた本文)。
    extra_pages: {公開パス: raw本文}(links.html など、コレクション以外のページ)。
    infos: 通常の情報行(WARNING にしない)を足すリスト。"""
    infos = [] if infos is None else infos
    targets = {}  # 公開パス → 見出しの id の集合
    for col in collections:
        key = col["key"]
        targets[f"{key}/index.html"] = None  # 目次ページ(id は検査しない)
        for p in loaded[key]:
            targets[f"{_page_path(key, p)}.html"] = _anchor_ids(p["raw"])
    targets["index.html"] = None
    for path, raw in extra_pages.items():
        targets[path] = _anchor_ids(raw)

    pages = [(col, p) for col in collections for p in loaded[col["key"]]]
    for col, p in pages:
        key, raw = col["key"], p["raw"]
        where = _page_path(key, p)
        _check_meta(col, p, where, warnings)
        _check_chapters(key, raw, where, warnings)
        _check_links(f"{where}.html", raw, targets, out_dir, where, warnings)
        _check_style(raw, where, warnings)
        _check_levels(key, raw, where, warnings)
        if key == "usecases":
            _check_exercise(raw, where, warnings)
        elif key == "questions":
            _check_question_paper(raw, where, warnings, infos)
    for path, raw in extra_pages.items():
        _check_links(path, raw, targets, out_dir, path, warnings)
        _check_style(raw, path, warnings)
        _check_levels("", raw, path, warnings)


def page_density(raw):
    """本文の分量:(文字数(空白を除く・図の記法と表示されない部分を除く), 図の数, 表の数)。"""
    text = re.sub(r"\s+", "", _text_only(raw))
    return len(text), raw.count('<figure class="figure"'), len(re.findall(r"<table\b", raw))


def thin_page_report(collections, loaded, limit=10):
    """加筆の候補になる薄いページの一覧(文字数の少ない順)。WARNING にはせず、ビルドの最後に表示する。
    対象は サービス・用語・運用シナリオ。閾値は THIN_CHARS 未満、または図が0で THIN_CHARS の2倍未満のページ。"""
    rows = []
    for col in collections:
        if col["key"] not in ("services", "terms", "usecases"):
            continue
        for p in loaded[col["key"]]:
            chars, figures, tables = page_density(p["raw"])
            if chars < THIN_CHARS or (figures == 0 and chars < THIN_CHARS * 2):
                rows.append((chars, figures, tables, _page_path(col["key"], p), p["title"]))
    rows.sort()
    lines = [f"加筆の候補({len(rows)}件・文字数の少ない順。閾値: {THIN_CHARS}字未満、または図なしで{THIN_CHARS * 2}字未満)"]
    for chars, figures, tables, path, title in rows[:limit]:
        lines.append(f"  {path}「{title}」 文字数{chars} 図{figures} 表{tables}")
    if len(rows) > limit:
        lines.append(f"  ほか{len(rows) - limit}件")
    return lines


def _check_meta(col, p, where, warnings):
    if not p["lead"] and not col.get("no_lead"):
        warnings.append(f"{where}: lead がありません")
    if col["categories"] and p["category"] not in col["categories"]:
        warnings.append(f"{where}: カテゴリ「{p['category']}」が build.py の categories にありません")
    if p["verified"] and not re.fullmatch(r"\d{4}-\d{2}-\d{2}", p["verified"]):
        warnings.append(f"{where}: verified は YYYY-MM-DD の形で書く({p['verified']})")
    if col.get("order") and p["slug"] not in col["order"]:
        warnings.append(f"{where}: build.py の order にありません(一覧の末尾に表示されます)")
    _check_title_en(col, p, where, warnings)


JAPANESE_RE = re.compile(r"[　-ヿ㐀-鿿＀-￯]")  # 全角の記号・かな・漢字・全角英数
TITLE_EN_MAX = 90


def _check_title_en(col, p, where, warnings):
    """title_en(公式の英語名。任意のメタ情報)の書式。あるときは、空でなく・日本語や記号の HTML を含まず・長すぎず・title と同じでないこと。
    サービスは、title に日本語が含まれるのに title_en がなければ WARNING(省略できるのは、title がすでに英語名のときだけ)。"""
    en = p.get("title_en")
    if en is None:
        if col["key"] == "services" and JAPANESE_RE.search(p["title"]):
            warnings.append(f"{where}: title に日本語を含むので、title_en(公式の英語名)を書いてください")
        return
    if not en.strip():
        warnings.append(f"{where}: title_en が空です(英語名がないときは行ごと省く)")
    elif JAPANESE_RE.search(en):
        warnings.append(f"{where}: title_en に日本語が含まれています({en})")
    elif re.search(r"[<>]", en):
        warnings.append(f"{where}: title_en に HTML は書けません({en})")
    elif len(en) > TITLE_EN_MAX:
        warnings.append(f"{where}: title_en が長すぎます({len(en)}字。{TITLE_EN_MAX}字以内)")
    elif en != en.strip() or "  " in en:
        warnings.append(f"{where}: title_en の前後・途中に余分な空白があります({en!r})")
    elif en == p["title"]:
        warnings.append(f"{where}: title_en が title と同じです(英語名が同じなら title_en は省く)")


def _check_chapters(key, raw, where, warnings):
    expected = CHAPTERS.get(key)
    if not expected:
        return
    found = [re.sub(r"<[^>]+>", "", h).strip() for h in re.findall(r"<h2[^>]*>(.*?)</h2>", raw, re.S)]
    if len(found) != len(expected) or any(not f.startswith(e) for f, e in zip(found, expected)):
        warnings.append(f"{where}: 章立てが決まりと違います(期待: {' / '.join(expected)})")


def _check_links(page_path, raw, targets, out_dir, where, warnings):
    base = posixpath.dirname(page_path)
    for m in HREF_RE.finditer(raw):
        href = m.group(1)
        if re.match(r"[a-z]+:", href) or href.startswith("//"):
            continue  # 外部リンク・mailto など
        path, _, frag = href.partition("#")
        target = posixpath.normpath(posixpath.join(base, path)) if path else page_path
        line = _line_of(raw, m.start())
        if target not in targets:
            if path and (out_dir / target).exists():
                continue  # book/ に直接置いているファイル(アイコンなど)
            warnings.append(f"{where}:{line}: リンク切れ {href}")
        elif frag and targets[target] is not None and frag not in targets[target] and frag != "top":
            warnings.append(f"{where}:{line}: リンク先に見出し #{frag} がありません({href})")


def _check_exercise(raw, where, warnings):
    """運用シナリオの構成演習(2章):各問に正解が1つあるか、図の空欄と問いが対応しているか、図に出す名前が枠に収まるか。"""
    colw = 170.0
    m = re.search(r"^\s*grid\s+([\d.]+)", raw, re.M)
    if m:
        colw = float(m.group(1))
    blanks = {}  # 空欄のノードID → 文字を置ける幅
    for nid, opts in re.findall(r'^\s*node\s+(\S+)\s+\S+\s+\S+\s+blank\b(.*)$', raw, re.M):
        w = re.search(r"\bw=([\d.]+)", opts)
        blanks[nid] = (float(w.group(1)) if w else 1) * colw - 32
    items = re.findall(r'<div class="ex-item"([^>]*)>(.*?)</ul>\s*</div>', raw, re.S)
    if not items:
        warnings.append(f"{where}: 問い(ex-item)がありません")
    used = set()
    for n, (attrs, inner) in enumerate(items, 1):
        choices = re.findall(r"<li\b([^>]*)>", inner)
        if len(choices) < 2 or sum("data-ok" in c for c in choices) != 1:
            warnings.append(f"{where}: {n}問目は、選択肢が2つ以上・正解(data-ok)がちょうど1つになるようにしてください")
        node = re.search(r'data-node="([^"]+)"', attrs)
        if not node:
            continue
        nid = node.group(1)
        used.add(nid)
        if nid not in blanks:
            warnings.append(f"{where}: {n}問目の data-node「{nid}」が図の空欄(blank)にありません")
            continue
        for short in re.findall(r'data-short="([^"]+)"', inner):
            if text_width(short, 14) > blanks[nid]:
                warnings.append(f"{where}: {n}問目の data-short「{short}」が図の枠からはみ出します")
    for nid in blanks.keys() - used:
        warnings.append(f"{where}: 図の空欄「{nid}」に対応する問いがありません")


def _check_question_paper(raw, where, warnings, infos):
    """問題集の問い数・選択肢・正解数・解説を確認する。"""
    questions = re.findall(r'<section class="quiz-q"([^>]*)>(.*?)</section>', raw, re.S)
    if not questions:
        warnings.append(f"{where}: 問題(quiz-q)がありません")
        return
    ids = set()
    domains = {str(domain): 0 for domain in range(1, 5)}
    difficulties = {"basic": 0, "intermediate": 0, "advanced": 0}
    types = {"single": 0, "multiple": 0}
    lengths = {"short": 0, "medium": 0, "long": 0}
    parsed = []  # 品質検査用:問題ごとの (ID, 形式, 正解, 問題文, [(選択肢, 本文)])
    for n, (attrs, inner) in enumerate(questions, 1):
        question_id = re.search(r'data-id="([^"]+)"', attrs)
        question_title = re.search(r'data-title="([^"]+)"', attrs)
        domain = re.search(r'data-domain="([1-4])"', attrs)
        difficulty = re.search(r'data-difficulty="(basic|intermediate|advanced)"', attrs)
        answer = re.search(r'data-answer="([^"]+)"', attrs)
        kind = re.search(r'data-type="(single|multiple)"', attrs)
        choices = re.findall(r'<input\b[^>]*type="(radio|checkbox)"[^>]*value="([^"]+)"', inner)
        values = [value for _, value in choices]
        if question_id:
            if question_id.group(1) in ids:
                warnings.append(f"{where}: 問{question_id.group(1)}のIDが重複しています")
            ids.add(question_id.group(1))
        else:
            warnings.append(f"{where}: {n}問目に data-id がありません")
        if not question_title or not question_title.group(1).strip():
            warnings.append(f"{where}: {n}問目に選択画面用タイトル(data-title)がありません")
        if difficulty:
            difficulties[difficulty.group(1)] += 1
        else:
            warnings.append(f"{where}: {n}問目に data-difficulty がありません")
        if domain:
            domains[domain.group(1)] += 1
        else:
            warnings.append(f"{where}: {n}問目に正しい data-domain がありません")
        if not answer or not kind:
            warnings.append(f"{where}: {n}問目に data-answer または data-type がありません")
            continue
        types[kind.group(1)] += 1
        correct = answer.group(1).split(",")
        stem_html = re.search(r'<p class="quiz-stem">(.*?)</p>', inner, re.S)
        parsed.append((question_id.group(1) if question_id else str(n), kind.group(1), correct,
                       _text_only(stem_html.group(1)).strip() if stem_html else "",
                       [(v, _text_only(t).strip()) for v, t in
                        re.findall(r'<input\b[^>]*value="([^"]+)"[^>]*>(.*?)</label>', inner, re.S)]))
        expected_type = "radio" if kind.group(1) == "single" else "checkbox"
        legend = re.search(r"<legend>(.*?)</legend>", inner, re.S)
        expected_count = "1つ" if kind.group(1) == "single" else "2つ"
        if not legend or expected_count not in _text_only(legend.group(1)):
            warnings.append(f"{where}: 問{n}の選択数の指示と回答形式が一致しません")
        if (len(choices) != 4 or len(values) != len(set(values))
                or any(input_type != expected_type for input_type, _ in choices)):
            warnings.append(f"{where}: {n}問目は選択肢を4つにし、選択方式を統一してください")
        if (len(correct) != len(set(correct)) or not set(correct) <= set(values)
                or (kind.group(1) == "single" and len(correct) != 1)
                or (kind.group(1) == "multiple" and len(correct) != 2)):
            warnings.append(f"{where}: {n}問目の正解(data-answer)が選択肢と一致しません")
        if len(re.findall(r'<details class="quiz-answer">', inner)) != 1:
            warnings.append(f"{where}: {n}問目に答えと解説(quiz-answer)を1つ付けてください")
        stem = re.search(r'<p class="quiz-stem">(.*?)</p>', inner, re.S)
        if stem:
            stem_length = len(_text_only(stem.group(1)).strip())
            if not 100 <= stem_length <= 250:
                warnings.append(f"{where}: 問{n}の問題文は100〜250字を目安にしてください")
            elif stem_length <= 135:
                lengths["short"] += 1
            elif stem_length <= 185:
                lengths["medium"] += 1
            else:
                lengths["long"] += 1
        wrong_count = len(values) - len(correct)
        explanation = re.search(r'<ul>(.*?)</ul>', inner, re.S)
        if not explanation or len(re.findall(r'<li>', explanation.group(1))) != wrong_count:
            warnings.append(f"{where}: 問{n}の誤答選択肢それぞれに解説を付けてください")
        elif any(not _text_only(re.sub(r"^\s*<strong>.*?</strong>", "", item, count=1)).strip()
                 for item in re.findall(r'<li>(.*?)</li>', explanation.group(1), re.S)):  # 先頭の「A:」を除いて見る
            warnings.append(f"{where}: 問{n}の誤答の解説が空になっている選択肢があります")
    if where == "exams/dea-c01/questions":
        total = len(questions)
        if ids != {str(question_id) for question_id in range(1, total + 1)}:
            warnings.append(f"{where}: 問題IDは1〜{total}の連番にしてください")
        weights = {"1": 34, "2": 26, "3": 22, "4": 18}  # 公式ガイドの配点(%)
        for domain, weight in weights.items():
            share = domains[domain] * 100 / total
            if abs(share - weight) > 3:
                warnings.append(f"{where}: 分野{domain}の問題数の割合が公式の配点({weight}%)から3ポイントを超えてずれています"
                                f"({domains[domain]}問・{share:.1f}%)")
        if any(count < 25 for count in difficulties.values()):
            warnings.append(f"{where}: 難易度を基礎・標準・応用に十分分散してください({difficulties})")
        if types["single"] < 100 or types["multiple"] < 40:
            warnings.append(f"{where}: 1つ選択・2つ選択の問題を十分に混在させてください({types})")
        if lengths["short"] < 15 or lengths["medium"] < 80 or lengths["long"] < 15:
            warnings.append(f"{where}: 問題文の長さに幅を持たせてください({lengths})")
    check_question_quality(parsed, where, warnings, infos)


def _ngrams(text, n):
    text = re.sub(r"[\s、。,.()「」:・/]", "", text)
    return {text[i:i + n] for i in range(len(text) - n + 1)}


def _jaccard(a, b):
    return len(a & b) / len(a | b) if a and b else 0.0


def check_question_quality(parsed, where, warnings, infos):
    """(入力が同じなら前回の結果を使う。問題文の総当たりの比較が重いため)"""
    found, notes = buildcache.memo("quality", repr((parsed, where)), lambda: _check_question_quality(parsed, where))
    warnings.extend(found)
    infos.extend(notes)


def _check_question_quality(parsed, where):
    warnings, infos = [], []
    """問題集の品質:正解位置の偏り・選択肢の長さの偏り・重複と類似・「すべて/いずれも」の多用。
    parsed: [(問題ID, 形式, 正解の選択肢, 問題文, [(選択肢, 本文)])]。基準は上の定数と 問題集の作成方針.md にある。
    問題が少ない問題集では、分布の検査(偏り)を省き、個別の問題の検査だけをする。"""
    ordered = sorted(parsed, key=lambda q: (int(q[0]) if q[0].isdigit() else 0, q[0]))
    big = len(ordered) >= QUALITY_MIN_QUESTIONS
    notes = []

    # 1. 正解位置の偏り
    slots = {k: 0 for k in "abcd"}
    singles = {k: 0 for k in "abcd"}
    for _, kind, correct, _, _ in ordered:
        for v in correct:
            if v in slots:
                slots[v] += 1
        if kind == "single" and correct[0] in singles:
            singles[correct[0]] += 1
    n_slots, n_single = sum(slots.values()), sum(singles.values())
    notes.append("正解位置 " + "/".join(f"{k}{slots[k]}" for k in slots) + "(1つ選択 "
                 + "/".join(f"{k}{singles[k]}" for k in singles) + ")")
    if big:
        for label, counts, total, (lo, hi) in (("正解の位置", slots, n_slots, POSITION_RANGE),
                                              ("1つ選択の正解の位置", singles, n_single, POSITION_RANGE_SINGLE)):
            for k, c in counts.items():
                share = c * 100 / total if total else 0
                if not lo <= share <= hi:
                    warnings.append(f"{where}: {label}が{k}に偏っています({k}が{c}件・{share:.1f}%。"
                                    f"許容は{lo}〜{hi}%)")
        streak, last = 0, None
        for qid, kind, correct, _, _ in ordered:
            if kind != "single":
                continue
            streak = streak + 1 if correct[0] == last else 1
            last = correct[0]
            if streak == POSITION_STREAK:
                warnings.append(f"{where}: 1つ選択の正解が問題ID順に「{last}」で{POSITION_STREAK}問以上続いています"
                                f"(問{qid}付近)")

    # 2. 選択肢の長さの偏り(正解だけが長い・短い)
    longest = n_sel = 0
    ratios = []
    for qid, kind, correct, _, choices in ordered:
        length = {v: len(t) for v, t in choices}
        right = [length[v] for v in correct if v in length]
        wrong = [n for v, n in length.items() if v not in correct]
        if not right or not wrong:
            continue
        ratio, gap = LENGTH_GAP
        if min(right) >= ratio * max(wrong) and min(right) - max(wrong) >= gap:
            warnings.append(f"{where}: 問{qid}は正解の選択肢だけが長すぎます(正解{min(right)}字・誤答は最長{max(wrong)}字)。"
                            "誤答の具体性・長さをそろえてください")
        elif max(right) * ratio <= min(wrong) and min(wrong) - max(right) >= gap:
            warnings.append(f"{where}: 問{qid}は正解の選択肢だけが短すぎます(正解{max(right)}字・誤答は最短{min(wrong)}字)")
        if kind == "single":
            n_sel += 1
            longest += right[0] > max(wrong)
            ratios.append(right[0] * len(wrong) / sum(wrong))
    if n_sel:
        share, mean_ratio = longest * 100 / n_sel, sum(ratios) / len(ratios)
        notes.append(f"1つ選択で正解が最長の問題 {share:.0f}%・正解/誤答の長さの比 {mean_ratio:.2f}")
        if big and share > LONGEST_SHARE_MAX:
            warnings.append(f"{where}: 1つ選択で正解が最長の問題が{share:.0f}%あります(上限{LONGEST_SHARE_MAX}%)。"
                            "正解だけが長くならないよう、誤答も具体的に書いてください")
        if big and mean_ratio > LENGTH_RATIO_MAX:
            warnings.append(f"{where}: 正解の選択肢が誤答より平均{mean_ratio:.2f}倍長くなっています(上限{LENGTH_RATIO_MAX}倍)")

    # 3. 重複・類似問題(問題文の類似度と、選択肢の組・正解が同じ問題)
    stems = [_ngrams(q[3], 4) for q in ordered]
    sets = [_ngrams("".join(t for _, t in q[4]), 3) for q in ordered]
    rights = [{t for v, t in q[4] if v in q[2]} for q in ordered]
    best = (0.0, "", "")
    for i in range(len(ordered)):
        for j in range(i + 1, len(ordered)):
            a, b = ordered[i], ordered[j]
            sim = _jaccard(stems[i], stems[j])
            if sim > best[0]:
                best = (sim, a[0], b[0])
            if sim >= SIMILAR_STEM:
                warnings.append(f"{where}: 問{a[0]}と問{b[0]}の問題文が似ています(類似度{sim:.2f}。重複・類似の疑い)")
            elif rights[i] == rights[j] and _jaccard(sets[i], sets[j]) >= SIMILAR_CHOICES:
                warnings.append(f"{where}: 問{a[0]}と問{b[0]}は選択肢の組と正解が同じです(重複の疑い)")
    if best[1]:
        notes.append(f"問題文がもっとも似ている組 問{best[1]}と問{best[2]}(類似度{best[0]:.2f}・基準{SIMILAR_STEM})")

    # 4. 「上記すべて」型の選択肢と、「すべて/いずれも」を含む選択肢の多さ
    catchall = [q[0] for q in ordered if any(CATCHALL_RE.search(t) for _, t in q[4])]
    n_choices = sum(len(q[4]) for q in ordered)
    absolute = sum(bool(ABSOLUTE_RE.search(t)) for q in ordered for _, t in q[4])
    rate = absolute * 100 / n_choices if n_choices else 0
    notes.append(f"「上記すべて」型の選択肢のある問題 {len(catchall)}問・「すべて/いずれも」を含む選択肢 {rate:.1f}%")
    if big and len(catchall) * 100 / len(ordered) > CATCHALL_MAX_RATE:
        warnings.append(f"{where}: 「上記のすべて」「いずれも当てはまらない」型の選択肢が多すぎます"
                        f"({len(catchall)}問: 問{'・'.join(catchall[:8])})")
    if big and rate > ABSOLUTE_MAX_RATE:
        warnings.append(f"{where}: 「すべて」「いずれも」を含む選択肢が{rate:.1f}%あります(上限{ABSOLUTE_MAX_RATE}%)")
    infos.append(f"問題の品質({where}・{len(ordered)}問): " + "、".join(notes))
    return warnings, infos


def check_question_data(exams_dir, warnings):
    """試験別の追加問題データ(exams/{試験ID}/domain-N.json)を、HTMLに組み込む前に問題単位で検査する。
    選択肢の数・ID、正解と選択肢の一致、正解の数と type、誤答の解説の有無、問題IDの重複を見る。"""
    seen = {}  # 問題ID → 最初に見つけたファイル
    for path in sorted(exams_dir.glob("*/domain-*.json")):
        where = f"exams/{path.parent.name}/{path.name}"
        data = json.loads(path.read_text(encoding="utf-8"))
        for q in data:
            qid = str(q.get("id"))
            if qid in seen:
                warnings.append(f"{where}: 問{qid}のIDが {seen[qid]} と重複しています")
            seen[qid] = where
            choices = q.get("choices", [])
            ids = [c.get("id") for c in choices]
            if len(choices) != 4 or len(set(ids)) != len(ids):
                warnings.append(f"{where}: 問{qid}は選択肢を4つにし、選択肢のIDを重複させないでください")
            if any(not str(c.get("why", "")).strip() for c in choices):
                warnings.append(f"{where}: 問{qid}に解説(why)が空の選択肢があります")
            answer = q.get("answer", [])
            if not set(answer) <= set(ids) or len(answer) != len(set(answer)):
                warnings.append(f"{where}: 問{qid}の正解(answer)が選択肢と一致しません")
            expected = {"single": 1, "multiple": 2}.get(q.get("type"))
            if expected is None or len(answer) != expected:
                warnings.append(f"{where}: 問{qid}の type と正解の数が一致しません(type={q.get('type')}、正解{len(answer)}つ)")


# 説明の詳しさの印(表示設定の「初学者向け/上級者向け」で出し分ける)。
# adv = 上級者向け(試験向けの詳しい説明)、basic = 初学者向けの説明。印がなくても全文が読める書き方にする
LEVEL_MARKS = {"adv", "basic"}
LEVEL_BLOCK_TAGS = {"p", "div", "ul", "ol", "dl", "table", "figure", "blockquote", "details", "li"}
LEVEL_LIKE_RE = re.compile(r"(?i)^(adv\w+|basic\w*|beginner\w*|advanced|expert\w*|novice|level[-_]\w*|easy|detail\w*|deep\w*)$")
LEVEL_VOID = {"br", "hr", "img", "input", "meta", "link", "col", "source", "wbr", "area", "base", "embed", "track"}
LEVEL_FORBIDDEN_INSIDE = {"h1", "h2", "h3", "h4", "h5", "h6", "summary", "section"}


class _LevelParser(HTMLParser):
    """class="adv"・class="basic" の付き方を調べる(印の付け間違いを problems に集める)。"""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack = []  # (タグ名, 印か)
        self.problems = []

    def handle_starttag(self, tag, attrs):
        classes = (dict(attrs).get("class") or "").split()
        marks = [c for c in classes if c in LEVEL_MARKS]
        line = self.getpos()[0]
        for c in classes:
            if c not in LEVEL_MARKS and LEVEL_LIKE_RE.match(c):
                self.problems.append((line, f"未知の印 class=\"{c}\"(上級者向けは adv、初学者向けは basic)"))
        if marks:
            if len(marks) == 2:
                self.problems.append((line, "class に adv と basic を同時に付けています"))
            if tag not in LEVEL_BLOCK_TAGS:
                self.problems.append((line, f"<{tag}> に印(adv/basic)は付けられません(p・div・ul・ol・dl・table・figure・li などのブロックに付ける)"))
            if any(m for _, m in self.stack):
                self.problems.append((line, "印(adv/basic)の中に別の印があります(入れ子にしない)"))
        if tag in LEVEL_FORBIDDEN_INSIDE and any(m for _, m in self.stack):
            self.problems.append((line, f"印(adv/basic)の中に <{tag}> があります(見出し・章は印の外に置く)"))
        if tag not in LEVEL_VOID:
            self.stack.append((tag, bool(marks)))

    def handle_startendtag(self, tag, attrs):
        pass

    def handle_endtag(self, tag):
        for i in range(len(self.stack) - 1, -1, -1):
            if self.stack[i][0] == tag:
                del self.stack[i:]
                return


def _check_levels(key, raw, where, warnings):
    """説明の詳しさの印の検査:未知の印・付けられないタグ・入れ子・見出しを含む印。
    運用シナリオ・問題集の本文には付けない(構成演習・採点で使う部分が隠れるため)。"""
    if "adv" not in raw and "basic" not in raw and "level" not in raw.lower():
        return
    parser = _LevelParser()
    parser.feed(raw)
    parser.close()
    for line, msg in parser.problems:
        warnings.append(f"{where}:{line}: {msg}")
    if key in ("usecases", "questions") and re.search(r'class="[^"]*\b(adv|basic)\b', raw):
        warnings.append(f"{where}: 運用シナリオ・問題集の本文には印(adv/basic)を付けません")


def _check_style(raw, where, warnings):
    """(ページごとに完結する検査なので、本文が同じなら前回の結果を使う)"""
    warnings.extend(buildcache.memo("style", f"{where}\0{raw}", lambda: _check_style_page(raw, where)))


def _check_style_page(raw, where):
    warnings = []
    # 太字は1つの段落・項目につき3か所まで
    for m in BLOCK_RE.finditer(raw):
        own = re.split(r"<[uo]l\b", m.group(2))[0]  # 入れ子のリストは、その項目として別に数える
        n = len(re.findall(r"<strong\b", own))
        if n > 3:
            warnings.append(f"{where}:{_line_of(raw, m.start())}: 太字が{n}か所あります(1つの段落・項目につき3か所まで)")

    # 6章のポイントが10項目を超えたら h4 で分ける
    m = re.search(r"<h2>6\. 試験・実務でのポイント</h2>(.*?)</section>", raw, re.S)
    if m and "<h4>" not in m.group(1) and m.group(1).count("<li>") > 10:
        warnings.append(f"{where}: 6章のポイントが{m.group(1).count('<li>')}項目あります。<h4> でテーマごとに分けてください")

    # 図の番号は 1 から順に
    nums = [int(n) for n in re.findall(r"<figcaption>図(\d+)", raw)]
    if nums != list(range(1, len(nums) + 1)):
        warnings.append(f"{where}: 図の番号が順になっていません({', '.join(map(str, nums))})")
    if raw.count("<figcaption>") != len(nums):
        warnings.append(f"{where}: 「図N 説明」の形でないキャプションがあります")

    # インラインSVGには代替テキスト(aria-label・aria-labelledby・title のどれか)を付ける(図の記法のSVGは diagrams.py が自動で付ける)
    for m in SVG_OPEN_RE.finditer(raw):
        attrs = m.group(1) or ""
        if m.group(2) or re.search(r'\baria-(label|labelledby|hidden)=', attrs):
            continue
        warnings.append(f"{where}:{_line_of(raw, m.start())}: SVG に代替テキストがありません(role=\"img\" と aria-label か title を付ける)")

    text = _text_only(raw)
    for pattern, good in NOTATION:
        found = sorted(set(re.findall(pattern, text)))
        if found:
            warnings.append(f"{where}: 表記「{'・'.join(found)}」→「{good}」に統一")
    for sentence in re.split(r"[。\n]", text):
        for old, new in STALE:
            if old in sentence and not STALE_OK.search(sentence):
                warnings.append(f"{where}: 古い名称「{old}」→「{new}」")
    for pattern, label in FORBIDDEN:
        if re.search(pattern, raw):
            warnings.append(f"{where}: {label}は本文に書きません")
    return warnings
