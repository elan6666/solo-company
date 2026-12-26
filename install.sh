#!/usr/bin/env bash
# Install byte-company skills (WorkBuddy-first, also compatible with ~/.agents/skills / Codex / Claude Code).
# Usage: ./install.sh [--workbuddy] [--all] [--target DIR]... [--with-byte] [--check]
set -euo pipefail

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TARGETS=()
CHECK_ONLY=0
WITH_BYTE=0

while [[ $# -gt 0 ]]; do
  case "$1" in
    --workbuddy)
      TARGETS+=("${HOME}/.workbuddy/skills")
      shift
      ;;
    --all)
      TARGETS+=("${HOME}/.workbuddy/skills" "${HOME}/.agents/skills")
      shift
      ;;
    --target)
      [[ $# -ge 2 && -n "$2" ]] || { echo "--target requires a directory" >&2; exit 2; }
      TARGETS+=("$2")
      shift 2
      ;;
    --with-byte)
      WITH_BYTE=1
      shift
      ;;
    --check)
      CHECK_ONLY=1
      shift
      ;;
    *)
      echo "Unknown argument: $1" >&2
      echo "Usage: ./install.sh [--workbuddy] [--all] [--target DIR]... [--with-byte] [--check]" >&2
      exit 2
      ;;
  esac
done

# Default targets: prefer WorkBuddy if present (or create it), plus ~/.agents/skills
if [[ ${#TARGETS[@]} -eq 0 ]]; then
  TARGETS+=("${HOME}/.workbuddy/skills" "${HOME}/.agents/skills")
fi

for target in "${TARGETS[@]}"; do
  if [[ "$target" == "/" || "$target" == "$HOME" ]]; then
    echo "Refusing unsafe target directory: $target" >&2
    exit 2
  fi

  if [[ $CHECK_ONLY -eq 1 ]]; then
    for skill_dir in "$REPO_DIR"/skills/*/; do
      name="$(basename "$skill_dir")"
      if [[ ! -d "$target/$name" ]] || ! diff -qr -x __pycache__ -x '*.pyc' "$skill_dir" "$target/$name" >/dev/null; then
        echo "Out of sync: $target/$name" >&2
        exit 1
      fi
    done
    echo "Verified byte-company skills -> $target"
    continue
  fi

  mkdir -p "$target"
  for skill_dir in "$REPO_DIR"/skills/*/; do
    name="$(basename "$skill_dir")"
    rm -rf "$target/$name"
    mkdir -p "$target/$name"
    cp -R "$skill_dir". "$target/$name/"
    echo "Installed $name -> $target/$name"
  done

  python3 - "$REPO_DIR" "$target" <<'PY'
import json, sys
from datetime import datetime, timezone
from pathlib import Path

repo = Path(sys.argv[1]).resolve()
target = Path(sys.argv[2]).resolve()
record = {
    "schema": 1,
    "project": "byte-company",
    "sourceRepo": str(repo),
    "installedAt": datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z"),
}
(target / ".byte-company-install.json").write_text(
    json.dumps(record, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
)
PY
done

if [[ $WITH_BYTE -eq 1 && $CHECK_ONLY -eq 0 ]]; then
  BYTE_SRC="${HOME}/.byte-skills-src"
  if [[ -d "${HOME}/code/byte-skills" ]]; then
    BYTE_SRC="${HOME}/code/byte-skills"
  elif [[ ! -d "$BYTE_SRC" ]]; then
    echo "Cloning elan6666/byte-skills -> $BYTE_SRC ..."
    git clone https://github.com/elan6666/byte-skills.git "$BYTE_SRC"
  fi
  for target in "${TARGETS[@]}"; do
    echo "Installing byte-skills into $target ..."
    bash "$BYTE_SRC/install.sh" --target "$target" || true
  done
fi

if [[ $CHECK_ONLY -eq 1 ]]; then
  echo ""
  echo "✅ byte-company 技能同步校验通过。"
  exit 0
fi

cat <<'EOF'

✅ byte-company 安装完成！

下一步（在 WorkBuddy 中打开一个新对话，直接发送）：
  调用 byte-company，帮我从零定制并部署我的一人公司。

常用参数：
  ./install.sh --with-byte    # 同时拉取并安装 byte-skills 跨对话协作内核
  ./install.sh --check        # 检查已安装技能与当前仓库是否同步
EOF
