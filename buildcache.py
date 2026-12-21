"""ビルドの差分化(キャッシュ)。`python build.py` を速くするための仕組みで、`python build.py --full` で無効にできる。

やっていること(出力は完全ビルドとバイト単位で同じ。tools/verify_incremental.py で確かめる):
  1. 計算結果のキャッシュ(memo): 入力の文字列と、ビルドのコード(ROOT/*.py)のハッシュが同じなら、前回の結果を使う。
     対象は、図(diagrams.py)の変換と、ページ単位で完結する検査(checks.py の _check_style)など、入力だけで結果が決まる関数だけ。
     索引・前後リンク・被リンク・検索データ・sw.js・glossary.js など、ほかのページに依存するものは毎回作る。
  2. 出力の書き込みの省略: book/ 内への Path.write_text は、すでに同じ内容なら書かない(更新日時も変わらない)。
     build.py が shutil.rmtree で消してから作り直しているフォルダは、消さずに「管理対象」として覚え、
     ビルドの最後に、今回書かれなかった古いファイルだけを削除する(消えたページの掃除)。
  3. sw.js 用のファイルのハッシュは、(更新日時・サイズ)が同じなら前回の値を使う。
キャッシュは .cache/(.gitignore 済み)に置く。コード(*.py)を変えると、キャッシュは自動で使われなくなる。
"""
import hashlib
import os
import pathlib
import pickle
import shutil
import time

ROOT = pathlib.Path(__file__).parent
CACHE_DIR = ROOT / ".cache"
CACHE_FILE = CACHE_DIR / "build.pickle"

enabled = False       # install() で True になる(--full のときは False のまま)
_store = {}           # 前回までの計算結果 {キー: pickle}
_files = {}           # 前回までのファイル情報 {相対パス: (更新日時, サイズ, 値)}
_used = {}            # 今回使った・作った計算結果(保存時はこれだけを残す)
_files_used = {}
_code_hash = ""
_out = None           # book/ のパス
_managed = set()      # rmtree の代わりに「掃除対象」にしたフォルダ
_written = set()      # 今回書いたファイル
_started = 0.0
_orig = {}
stats = {"memo_hit": 0, "memo_miss": 0, "write_skipped": 0, "write_done": 0, "removed": 0}


def _code_digest():
    h = hashlib.sha256()
    for path in sorted(ROOT.glob("*.py")):
        h.update(path.name.encode())
        h.update(path.read_bytes())
    return h.hexdigest()


def install(out_dir):
    """キャッシュを有効にし、book/ への書き込みを「同じ内容なら書かない」ものに差し替える。"""
    global enabled, _store, _files, _code_hash, _out, _started
    enabled, _out, _started = True, pathlib.Path(os.path.abspath(out_dir)), time.time()
    _code_hash = _code_digest()
    if CACHE_FILE.exists():
        try:
            data = pickle.loads(CACHE_FILE.read_bytes())
            _store, _files = data["memo"], data["files"]
        except Exception:  # 壊れていたら捨てて、作り直す
            _store, _files = {}, {}
    _orig.update(write_text=pathlib.Path.write_text, mkdir=pathlib.Path.mkdir, rmtree=shutil.rmtree)

    prefix = os.path.normcase(str(_out)) + os.sep

    def under_out(path):
        """book/ の中のパス(book/ 自体は含まない)ならそのパス、それ以外は None。"""
        full = os.path.abspath(os.fspath(path))
        key = os.path.normcase(full)
        if key == prefix[:-1]:
            return _out
        return pathlib.Path(full) if key.startswith(prefix) else None

    def write_text(self, data, encoding=None, errors=None, newline=None):
        target = under_out(self)
        if target is None or target == _out:
            return _orig["write_text"](self, data, encoding=encoding, errors=errors, newline=newline)
        _written.add(target)
        raw = data.encode(encoding or "utf-8", errors or "strict")
        if newline is None and os.linesep != "\n":
            raw = raw.replace(b"\n", os.linesep.encode())
        elif newline not in (None, "", "\n"):
            raw = raw.replace(b"\n", newline.encode())
        try:
            if target.read_bytes() == raw:
                stats["write_skipped"] += 1
                return len(data)
        except OSError:
            pass
        stats["write_done"] += 1
        target.write_bytes(raw)
        return len(data)

    def mkdir(self, mode=0o777, parents=False, exist_ok=False):
        target = under_out(self)
        return _orig["mkdir"](self, mode, parents, exist_ok or (target is not None and any(m == target or m in target.parents for m in _managed)))

    def rmtree(path, *args, **kwargs):
        target = under_out(path)
        if target is None or target == _out:
            return _orig["rmtree"](path, *args, **kwargs)
        _managed.add(target)  # 消さずに覚えておき、ビルドの最後に古いファイルだけ掃除する

    pathlib.Path.write_text, pathlib.Path.mkdir, shutil.rmtree = write_text, mkdir, rmtree


def sweep():
    """今回書かれなかった古いファイルを、管理対象のフォルダから削除する(消えたページの掃除)。"""
    if not enabled:
        return
    for folder in _managed:
        if not folder.exists():
            continue
        for path in sorted(folder.rglob("*"), reverse=True):
            if path.is_file() and path not in _written and path.stat().st_mtime < _started:
                path.unlink()
                stats["removed"] += 1
            elif path.is_dir() and not any(path.iterdir()):
                path.rmdir()
    _managed.clear()


def finish():
    """キャッシュの保存。"""
    if not enabled:
        return
    CACHE_DIR.mkdir(exist_ok=True)
    tmp = CACHE_FILE.with_suffix(".tmp")
    tmp.write_bytes(pickle.dumps({"memo": _used, "files": _files_used}))
    os.replace(tmp, CACHE_FILE)


def cached(namespace):
    """引数だけで結果が決まる関数を、同じ引数なら前回の結果で返すようにするデコレーター。"""
    def decorate(func):
        def wrapper(*args):
            return memo(namespace, repr(args), lambda: func(*args))
        wrapper.__name__, wrapper.__doc__ = func.__name__, func.__doc__
        return wrapper
    return decorate


def memo(namespace, key, compute):
    """compute() の結果を、(namespace, key, コードのハッシュ)が同じなら前回の結果で返す。結果は pickle できる値にする。"""
    if not enabled:
        return compute()
    digest = hashlib.sha256(f"{_code_hash}\0{namespace}\0{key}".encode()).hexdigest()
    blob = _store.get(digest) or _used.get(digest)
    if blob is None:
        stats["memo_miss"] += 1
        blob = pickle.dumps(compute())
    else:
        stats["memo_hit"] += 1
    _used[digest] = blob
    return pickle.loads(blob)


def file_info(path, compute):
    """ファイルごとの値(ハッシュなど)。(更新日時・サイズ)が前回と同じなら前回の値を使う。"""
    if not enabled:
        return compute()
    st = os.stat(path)
    key = str(path)
    old = _files.get(key) or _files_used.get(key)
    if old and old[0] == st.st_mtime_ns and old[1] == st.st_size:
        value = old[2]
    else:
        value = compute()
    _files_used[key] = (st.st_mtime_ns, st.st_size, value)
    return value
