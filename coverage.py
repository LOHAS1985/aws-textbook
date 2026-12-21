"""試験ごとのカバレッジ表(book/exams/{試験ID}/coverage.html)の本文を作る。

build.py の exam_coverage_page() から呼ばれる。試験ガイドのスキル番号ごとに、
  - 問題が何問あるか(問題とスキル番号の対応は、問題集のデータ(dea-c01-skills.json・domain-N.json)から読む)
  - 教科書のどのページが対応するか(問題の解説からのリンクと、学習ロードマップの項目の「(1.1)」のようなタスク番号)
を表にする。問題が0問のスキル番号は「未カバー」として強調し、一覧にまとめる。
スキル番号の一覧は、exam.json のタスクの skills(任意。["1.1.1", ...] か [{"id": "1.1.1", "name_ja": "..."}])、
なければ DEA-C01 の公式ガイドのスキル数(build.py の DEA_C01_SKILL_COUNTS)から作る。
どちらもない試験は、タスクの一覧と「問題0問」を出す。
"""
import html
import json
import re

QUESTION_REF_RE = re.compile(r'href="\.\./\.\./(services|terms|usecases)/([\w-]+)\.html')
MAX_IDS = 8  # 表に並べる問題番号の数(これを超えたら「ほかN問」)


def task_skills(exam, skill_counts):
    """[(分野の番号, 分野, タスク番号 "1.1", タスク, [(スキル番号, 名前)])]。スキルの一覧がないタスクは空のリスト。"""
    rows = []
    for i, domain in enumerate(exam["domains"], 1):
        for j, task in enumerate(domain["tasks"], 1):
            skills = [(s["id"], s.get("name_ja", "")) if isinstance(s, dict) else (s, "")
                      for s in task.get("skills", [])]
            if not skills and exam["id"] == "dea-c01":
                skills = [(f"{i}.{j}.{n}", "") for n in range(1, skill_counts[i][j] + 1)]
            rows.append((i, domain, f"{i}.{j}", task, skills))
    return rows


def question_skills(exam):
    """問題番号 → スキル番号。問題とスキル番号の対応データがない試験は None。"""
    folder = exam["folder"]
    paths = sorted(folder.glob("*-skills.json"))
    if not paths:
        return None
    result = {}
    for path in paths:
        result.update({int(k): v for k, v in json.loads(path.read_text(encoding="utf-8")).items()})
    for path in sorted(folder.glob("domain-*.json")):
        for q in json.loads(path.read_text(encoding="utf-8")):
            if q.get("skill"):
                result[int(q["id"])] = q["skill"]
    return result


def question_pages(questions_raw):
    """問題番号 → 解説からリンクしている教科書のページ [(コレクション, slug)]。"""
    result = {}
    for attrs, inner in re.findall(r'<section class="quiz-q"([^>]*)>(.*?)</section>', questions_raw, re.S):
        qid = re.search(r'data-id="(\d+)"', attrs)
        if qid:
            result[int(qid.group(1))] = list(dict.fromkeys(QUESTION_REF_RE.findall(inner)))
    return result


def roadmap_task_pages(roadmap_steps):
    """タスク番号 "1.1" → [(項目の名前, 参考書のページの slug, [(コレクション, slug)])]。
    学習ロードマップの項目の名前に「(1.1)」のようなタスク番号があるものを対応させる。"""
    result = {}
    for step in roadmap_steps or []:
        for item in step["items"]:
            for number in dict.fromkeys(re.findall(r"\d+\.\d+", item["label"])):
                result.setdefault(number, []).append((item["label"], item["slug"], item["refs"]))
    return result


def _page_links(refs, titles):
    links = [f'<a href="../../{key}/{slug}.html">{html.escape(titles[(key, slug)])}</a>'
             for key, slug in refs if (key, slug) in titles]
    return "・".join(links)


def _ids(numbers):
    shown = "・".join(f"問{n}" for n in numbers[:MAX_IDS])
    return shown + (f"ほか{len(numbers) - MAX_IDS}問" if len(numbers) > MAX_IDS else "")


def build_coverage(exam, skill_counts, questions_raw, roadmap_steps, titles):
    """カバレッジ表の本文(HTML)と、集計 {"skills": N, "covered": K, "uncovered": [スキル番号], "questions": Q, "mapped": 対応データの有無} を返す。
    questions_raw: 問題集の本文(なければ None)。titles: {(コレクション, slug): ページ名}。"""
    groups = task_skills(exam, skill_counts)
    skill_of = question_skills(exam) if questions_raw else None
    pages_of = question_pages(questions_raw) if questions_raw else {}
    by_skill = {}
    for qid, skill in (skill_of or {}).items():
        by_skill.setdefault(skill, []).append(qid)
    for numbers in by_skill.values():
        numbers.sort()
    roadmap = roadmap_task_pages(roadmap_steps)

    all_skills = [s for _, _, _, _, skills in groups for s, _ in skills]
    uncovered = [s for s in all_skills if not by_skill.get(s)]
    total_questions = len(skill_of) if skill_of is not None else 0
    summary = {"skills": len(all_skills), "covered": len(all_skills) - len(uncovered), "uncovered": uncovered,
               "questions": total_questions, "mapped": skill_of is not None}

    parts = ['<section class="chapter">\n<h2>1. カバレッジの概要</h2>\n']
    parts.append(f'<p>{html.escape(exam["code"])}の公式試験ガイドのスキル番号ごとに、問題集の問題数と、対応する教科書のページをまとめた表です。'
                 '問題は、解説からリンクしているページを「対応ページ」として集めています。'
                 'ロードマップの項目(参考書)は、項目の名前にタスク番号(1.1など)があるものをタスクごとに示します。</p>\n')
    if not questions_raw:
        parts.append('<p>この試験の問題集はまだありません。すべてのタスクが問題0問です。</p>\n')
    elif skill_of is None:
        parts.append('<p>この試験の問題集は、問題とスキル番号の対応データがないため、問題数を数えていません。</p>\n')
    else:
        parts.append(f'<ul>\n<li>スキル番号: {len(all_skills)}件のうち、問題があるのは{summary["covered"]}件、'
                     f'<strong>問題が0問の未カバーは{len(uncovered)}件</strong></li>\n'
                     f'<li>問題数: 合計{total_questions}問</li>\n</ul>\n')
    parts.append("</section>\n")

    parts.append('<section class="chapter">\n<h2>2. 未カバーのスキル番号</h2>\n')
    if not all_skills:
        parts.append('<p>この試験は、スキル番号のデータがまだありません。タスクの一覧(次の章)で、問題0問のタスクを確認できます。</p>\n')
    elif uncovered:
        parts.append(f'<p>問題が0問のスキル番号が{len(uncovered)}件あります(番号から表の行へ移動できます)。</p>\n<ul class="cov-uncovered">\n'
                     + "".join(f'<li><a href="#s-{s.replace(".", "-")}"><strong>{s}</strong></a></li>\n' for s in uncovered)
                     + "</ul>\n")
    else:
        parts.append("<p>すべてのスキル番号に問題があります。</p>\n")
    parts.append("</section>\n")

    parts.append('<section class="chapter">\n<h2>3. スキル番号ごとの問題数と対応ページ</h2>\n')
    if not all_skills:  # スキル番号のデータがない試験は、分野ごとにタスクの表を出す
        for i, domain in enumerate(exam["domains"], 1):
            weight = "" if domain.get("weight") is None else f"({domain['weight']}%)"
            rows = []
            for _, _, number, task, _ in (g for g in groups if g[0] == i):
                found = roadmap.get(number, [])
                links = "・".join(f'<a href="reference/{slug}.html">{html.escape(label)}</a>' for label, slug, _ in found)
                rows.append(f'<tr class="cov-zero"><td>{number} {html.escape(task["name_ja"])}</td>'
                            f'<td><strong class="cov-zero-label">問題0問</strong></td><td>{links}</td></tr>\n')
            parts.append(f'<h3>分野{i} {html.escape(domain["name_ja"])}{weight}</h3>\n'
                         '<div class="table-wrap"><table>\n<tr><th>タスク</th><th>問題</th><th>ロードマップの項目</th></tr>\n'
                         + "".join(rows) + "</table></div>\n")
        groups = []
    current_domain = 0
    for i, domain, number, task, skills in groups:
        if i != current_domain:
            current_domain = i
            weight = "" if domain.get("weight") is None else f"({domain['weight']}%)"
            parts.append(f'<h3>分野{i} {html.escape(domain["name_ja"])}{weight}</h3>\n')
        parts.append(f'<h4 id="t-{number.replace(".", "-")}">{number} {html.escape(task["name_ja"])}</h4>\n')
        found = roadmap.get(number)
        if found:
            parts.append("<p>ロードマップの項目: "
                         + "・".join(f'<a href="reference/{slug}.html">{html.escape(label)}</a>' for label, slug, _ in found)
                         + "<br>対応ページ: "
                         + (_page_links(list(dict.fromkeys(r for _, _, refs in found for r in refs)), titles) or "なし")
                         + "</p>\n")
        if not skills:
            parts.append('<div class="table-wrap"><table>\n<tr><th>タスク</th><th>問題</th></tr>\n'
                         f'<tr class="cov-zero"><td>{number} {html.escape(task["name_ja"])}</td>'
                         '<td><strong class="cov-zero-label">問題0問</strong></td></tr>\n</table></div>\n')
            continue
        rows = []
        for skill, name in skills:
            ids = by_skill.get(skill, [])
            if ids:
                pages = list(dict.fromkeys(r for q in ids for r in pages_of.get(q, [])))
                count = f"{len(ids)}問({_ids(ids)})"
                row_class = ""
            else:
                pages, count, row_class = [], '<strong class="cov-zero-label">問題0問</strong>', ' class="cov-zero"'
            label = skill + (f" {html.escape(name)}" if name else "")
            rows.append(f'<tr id="s-{skill.replace(".", "-")}"{row_class}><td>{label}</td><td>{count}</td>'
                        f'<td>{_page_links(pages, titles)}</td></tr>\n')
        parts.append('<div class="table-wrap"><table>\n<tr><th>スキル</th><th>問題</th><th>問題の解説からリンクしているページ</th></tr>\n'
                     + "".join(rows) + "</table></div>\n")
    parts.append("</section>\n")
    return "".join(parts), summary
