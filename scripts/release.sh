#!/usr/bin/env bash
# Run on a clean, tested checkout. The default mode only builds local artifacts.
set -euo pipefail
cd "$(dirname "$0")/.."
version=$(python3 -c 'from server import VERSION; print(VERSION)')
[[ "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]
tag="v$version"
[[ "${GITHUB_REF_NAME:-$tag}" == "$tag" ]]
git diff --quiet HEAD --
grep -Fxq "## $tag" CHANGELOG.md
mkdir -p dist
name="home-ops-$version"
git archive --format=zip --prefix="$name/" -o "dist/$name.zip" HEAD -- \
  README.md LICENSE CHANGELOG.md server.py collect.py Dockerfile .dockerignore .gitignore \
  compose.yaml compose.local.yaml src docs examples tests
(cd dist && sha256sum "$name.zip" > "$name.zip.sha256")
awk -v title="## $tag" '/^## /{show=($0==title); next} show' CHANGELOG.md > dist/notes.md
test -s dist/notes.md
if [[ "${1:-}" == "--publish" ]]; then
  [[ "$(git rev-parse "refs/tags/$tag^{commit}")" == "$(git rev-parse HEAD)" ]]
  gh release create "$tag" --verify-tag --title "HOME OPS $tag" \
    --notes-file dist/notes.md "dist/$name.zip" "dist/$name.zip.sha256"
fi
