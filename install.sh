#!/usr/bin/env bash
# Install solo-company skill (WorkBuddy-first, also compatible with ~/.agents/skills / Codex / Claude Code).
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

LEGACY_SUBSKILLS=(
  "byte-company"
  "byte-company-team"
  "byte-company-browser"
  "byte-company-site"
  "byte-company-domain"
  "byte-company-taskflow"
  "byte-company-repair"
)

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
    for old_name in "${LEGACY_SUBSKILLS[@]}"; do
      if [[ -e "$target/$old_name" ]]; then
        echo "Legacy split skill still present (run ./install.sh to clean up): $target/$old_name" >&2
        exit 1
      fi
    done
    echo "Verified single-entry solo-company skill -> $target"
    continue
  fi

  mkdir -p "$target"
  for old_name in "${LEGACY_SUBSKILLS[@]}"; do
    if [[ -e "$target/$old_name" ]]; then
      rm -rf "$target/$old_name"
      echo "Cleaned legacy sub-skill -> $target/$old_name"
    fi
  done
  for skill_dir in "$REPO_DIR"/skills/*/; do
    name="$(basename "$skill_dir")"
    rm -rf "$target/$name"
    mkdir -p "$target/$name"
    cp -R "$skill_dir". "$target/$name/"
    echo "Installed $name -> $target/$name"
  done

  rm -f "$target/.byte-company-install.json"
  python3 - "$REPO_DIR" "$target" <<'PY'
import json, sys
from datetime import datetime, timezone
from pathlib import Path

repo = Path(sys.argv[1]).resolve()
target = Path(sys.argv[2]).resolve()
record = {
    "schema": 1,
    "project": "solo-company",
    "sourceRepo": str(repo),
    "installedAt": datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z"),
}
(target / ".solo-company-install.json").write_text(
    json.dumps(record, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
)
PY
done

# Optional: install external cross-session workflow dependency (elan6666/byte-skills)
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
  echo "✅ solo-company 技能同步校验通过。"
  exit 0
fi

cat <<'EOF'

✅ solo-company（独立一人公司单一自然语言入口）安装完成！

下一步（在 WorkBuddy 新建任务，直接输入 `/solo-company` 或用自然语言指挥）：
  /solo-company 帮我从零定制并部署我的一人公司
  /solo-company 帮我做一个苹果风外贸独立站
  /solo-company 把我每天和客户的聊天总结成博客和社媒帖子做成流程
  /solo-company 体检一下 / 今天干什么

常用参数：
  ./install.sh --with-byte    # 可选同时安装外部跨对话工作流引擎 byte-skills
  ./install.sh --check        # 检查已安装技能与当前仓库是否同步
EOF
