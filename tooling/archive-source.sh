#!/usr/bin/env bash
set -euo pipefail

repo_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)"
archive_path="${1:-$(dirname "$repo_dir")/Rivinia-source-$(date +%Y%m%d-%H%M%S).tar.gz}"
archive_dir="$(cd "$(dirname "$archive_path")" && pwd -P)"
archive_path="$archive_dir/$(basename "$archive_path")"
manifest_path="$archive_path.manifest.json"

case "$archive_path" in
  "$repo_dir"/*)
    printf 'Archive must be written outside the repository: %s\n' "$archive_path" >&2
    exit 2
    ;;
esac

if [[ -e "$archive_path" || -e "$manifest_path" ]]; then
  printf 'Archive or manifest already exists; choose a new path.\n' >&2
  exit 2
fi

if [[ -n "$(git -C "$repo_dir" status --porcelain --untracked-files=all)" ]]; then
  printf 'Source archive requires a clean committed worktree.\n' >&2
  exit 2
fi

git -C "$repo_dir" archive --format=tar --prefix=Rivinia/ HEAD | gzip -n > "$archive_path"
python3 "$repo_dir/tooling/archive-source-manifest.py" "$archive_path"

printf 'Archive: %s\n' "$archive_path"
printf 'Manifest: %s\n' "$manifest_path"
