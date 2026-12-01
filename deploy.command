#!/bin/zsh
set -e
cd "$(dirname "$0")"
npm run build
npm run check
npm test
if [[ -n "$(git status --porcelain)" ]]; then
  print '変更が未コミットです。今回のファイルだけを確認し、git add と git commit を実行してから再実行してください。'
  exit 1
fi
git push
branch=$(git branch --show-current)
local_commit=$(git rev-parse HEAD)
remote_commit=$(git ls-remote origin "refs/heads/$branch" | cut -f1)
[[ "$local_commit" == "$remote_commit" ]] || { print 'リモートのコミットが一致しません'; exit 1; }
print "GitHubに保存しました: $branch / $local_commit"
print '公開URL: https://itwrk.github.io/routine-timer/'
