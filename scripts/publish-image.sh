#!/usr/bin/env bash
# Use only the two archives exercised by the native Docker jobs.
set -euo pipefail
version=$(python3 -c 'from server import VERSION; print(VERSION)')
[[ "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]
if [[ "$GITHUB_REF_TYPE" == tag ]]; then [[ "$GITHUB_REF_NAME" == "v$version" ]]; fi
image="ghcr.io/${GITHUB_REPOSITORY,,}"
refs=()
for arch in amd64 arm64; do
  archive="home-ops-$version-linux-$arch.tar.gz"
  (cd dist && sha256sum -c "$archive.sha256")
  docker load -i "dist/$archive"
  test "$(docker inspect --format '{{.Architecture}}' "home-ops:$version")" = "$arch"
  ref="$image:$GITHUB_SHA-$arch"
  docker tag "home-ops:$version" "$ref"
  docker push "$ref"
  refs+=("$ref")
done
docker buildx imagetools create -t "$image:$version" "${refs[@]}"
docker buildx imagetools inspect "$image:$version" --raw | python3 -c '
import json,sys
platforms={(m["platform"]["os"],m["platform"]["architecture"]) for m in json.load(sys.stdin)["manifests"]}
assert platforms == {("linux","amd64"),("linux","arm64")}, platforms'
HOME_OPS_IMAGE="$image:$version" docker compose -f compose.install.yaml up --pull always -d --wait --wait-timeout 90
docker compose -f compose.install.yaml exec -T dashboard python - setup < scripts/docker_access.py
docker compose -f compose.install.yaml down
