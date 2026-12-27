#!/bin/zsh
set -eu
cd -- "${0:A:h}"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v node >/dev/null; then
  print '需要在这台 Mac 上安装 Node.js 才能启动。'
  read -r '?按 Return 退出'
  exit 1
fi
exec node ./展台.mjs "$@"
