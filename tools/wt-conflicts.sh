#!/bin/sh
# 自分の作業フォルダの変更と、ほかの作業中の worktree の変更が重なるファイルを一覧にする(競合の事前検知)
# 使い方: sh tools/wt-conflicts.sh 名前
# 各作業の変更 = `git diff --name-only origin/main...HEAD`(コミット済み)+ 未コミットの変更 + 新しいファイル(book/ は除く)
# 重なるファイルがあると、公開(wt-publish)のときにリベースで衝突することがある。
# 特に build.py・links.json・CLAUDE.md・TASKS.md は、複数の作業が触りやすいので目印を付ける。
# このスクリプトは情報を出すだけで、常に終了コード 0 で終わる(wt-new.sh・wt-publish.sh から呼んでも止まらない)。
# 読み取りだけにするため、ほかの作業フォルダの index を更新しない(GIT_OPTIONAL_LOCKS=0)。
name="$1"
primary="$(cd "$(dirname "$0")/.." && cd "$(git rev-parse --git-common-dir)/.." && pwd)" || exit 0
[ -n "$name" ] || { echo '使い方: sh tools/wt-conflicts.sh 名前' >&2; exit 0; }
export GIT_OPTIONAL_LOCKS=0
KEY_FILES="build.py links.json CLAUDE.md TASKS.md checks.py style.css"
tmp="${TMPDIR:-/tmp}/wt-conflicts.$$"
mkdir -p "$tmp" || exit 0
trap 'rm -rf "$tmp"' EXIT

# 作業フォルダの変更ファイルの一覧(book/ は生成物なので除く)
changed() {
  {
    git -C "$1" diff --name-only origin/main...HEAD 2>/dev/null
    git -C "$1" diff --name-only HEAD 2>/dev/null
    git -C "$1" ls-files -o --exclude-standard 2>/dev/null
  } | grep -v '^book/' | grep -v -E '^Python(/|$)' | sort -u
}

# main(primary)以外の worktree のパス一覧(自分のものは別に扱う)
mine=""
others=""
for path in $(git -C "$primary" worktree list --porcelain 2>/dev/null | sed -n 's/^worktree //p'); do
  [ "$path" = "$primary" ] && continue
  case "$path" in
    */"$name") mine="$path" ;;
    *) others="$others $path" ;;
  esac
done
[ -n "$mine" ] || { echo "作業フォルダが見つかりません: $name(競合の検査を省きます)" >&2; exit 0; }

changed "$mine" > "$tmp/mine"
: > "$tmp/pairs"   # 「ファイル 相手の名前」の行
for path in $others; do
  other="$(basename "$path")"
  changed "$path" > "$tmp/other.$other"
  # 自分の変更が空のとき(作成直後など)は、相手の変更をすべて参考に出す
  if [ -s "$tmp/mine" ]; then
    comm -12 "$tmp/mine" "$tmp/other.$other" | sed "s|\$| $other|" >> "$tmp/pairs"
  else
    sed "s|\$| $other|" "$tmp/other.$other" >> "$tmp/pairs"
  fi
done

if [ -s "$tmp/mine" ]; then
  echo "== $name の変更とほかの作業フォルダの変更が重なるファイル =="
else
  echo "== ほかの作業フォルダが変更しているファイル($name はまだ変更なし。同じファイルを触ると公開時に衝突しやすい) =="
fi
if [ ! -s "$tmp/pairs" ]; then
  echo "(重なりなし)"
  exit 0
fi
sort -u "$tmp/pairs" | awk '{ f=$1; w=$2; if (f in who) who[f]=who[f] "、" w; else { who[f]=w; order[++n]=f } }
  END { for (i = 1; i <= n; i++) print order[i] "\t" who[order[i]] }' > "$tmp/grouped"
while IFS="$(printf '\t')" read -r file who; do
  mark=""
  for key in $KEY_FILES; do
    [ "$(basename "$file")" = "$key" ] && mark="  [要注意: 複数の作業が触りやすいファイル]"
  done
  echo "  $file ← $who$mark"
done < "$tmp/grouped"
echo "(重なるファイルは、公開前に origin/main を取り込んで衝突が出ないか確認してください。両方の内容を残して解消します)"
exit 0
