"""差分ビルドの出力が、完全ビルド(python build.py --full)とバイト単位で一致することを確かめる。

使い方: python tools/verify_incremental.py            (book/ を書き換えるので、作業フォルダ(worktree)で実行する)
次の順に book/ 全体のハッシュを比べ、すべて一致すれば終了コード 0。
  1. 完全ビルド(基準)
  2. キャッシュあり(2回目)のビルド           = 基準と同じ
  3. キャッシュを消した直後のビルド            = 基準と同じ
  4. src/ の本文を1つ変えた差分ビルド          = 同じ変更の完全ビルドと同じ(基準とは違うはず)
  5. src/ の本文を1つ消した差分ビルド          = 同じ変更の完全ビルドと同じ(消えたページのファイルが残らない)
  6. 変更を戻した差分ビルド                    = 基準と同じ
src/ は一時的に変更し、必ず元に戻す。実行時間(秒)も表示する。
"""
import hashlib
import shutil
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BOOK = ROOT / "book"
CACHE = ROOT / ".cache"


def build(*args):
    start = time.time()
    result = subprocess.run([sys.executable, "build.py", *args], cwd=ROOT, capture_output=True, text=True, encoding="utf-8")
    if result.returncode != 0:
        print(result.stdout[-2000:], result.stderr[-2000:])
        raise SystemExit("build.py が失敗しました")
    return time.time() - start


def snapshot():
    return {p.relative_to(BOOK).as_posix(): hashlib.sha256(p.read_bytes()).hexdigest()
            for p in sorted(BOOK.rglob("*")) if p.is_file()}


def compare(label, got, want, seconds):
    extra, missing = sorted(got.keys() - want.keys()), sorted(want.keys() - got.keys())
    changed = sorted(k for k in got.keys() & want.keys() if got[k] != want[k])
    ok = not (extra or missing or changed)
    print(f"{'OK ' if ok else 'NG '} {label}({seconds:.1f}秒)" + ("" if ok else
          f" 余分{len(extra)}件・不足{len(missing)}件・内容が違う{len(changed)}件"))
    for name, items in (("余分", extra), ("不足", missing), ("違う", changed)):
        for item in items[:5]:
            print(f"      {name}: {item}")
    return ok


def main():
    victim = sorted((ROOT / "src" / "terms").glob("[!_]*.html"))[0]
    gone = sorted((ROOT / "src" / "terms").glob("[!_]*.html"))[1]
    original, results = victim.read_bytes(), []
    try:
        t_full = build("--full")
        base = snapshot()
        print(f"基準: 完全ビルド {t_full:.1f}秒・{len(base)}ファイル")
        t = build()
        results.append(compare("キャッシュあり(2回目)", snapshot(), base, t))
        shutil.rmtree(CACHE, ignore_errors=True)
        t = build()
        results.append(compare("キャッシュを消した直後", snapshot(), base, t))

        victim.write_bytes(original + "\n<p>検証用の追記</p>\n".encode("utf-8"))
        t = build()
        incremental = snapshot()
        build("--full")
        results.append(compare("本文を変更した差分ビルド=完全ビルド", incremental, snapshot(), t))
        if incremental == base:
            print("NG  本文を変更しても出力が変わっていません(検証が成り立っていません)")
            results.append(False)

        gone_bytes = gone.read_bytes()
        gone.unlink()
        try:
            t = build()
            incremental = snapshot()
            build("--full")
            results.append(compare("本文を1つ消した差分ビルド=完全ビルド", incremental, snapshot(), t))
        finally:
            gone.write_bytes(gone_bytes)
        victim.write_bytes(original)
        t = build()
        results.append(compare("変更を戻した差分ビルド", snapshot(), base, t))
    finally:
        victim.write_bytes(original)
    ok = all(results)
    print("すべて一致しました" if ok else "一致しないものがあります")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
