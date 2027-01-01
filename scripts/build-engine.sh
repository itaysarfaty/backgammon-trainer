#!/usr/bin/env bash
# Rebuilds engine/build/gnubg.wasm and its matching wasm_exec.js from the
# pinned upstream commit in engine/UPSTREAM plus the files in engine/extension.
# Needs git and Go; GOTOOLCHAIN fetches the pinned Go version when it differs.
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
source "$root/engine/UPSTREAM"
export GOTOOLCHAIN="$GO_VERSION"

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

git -C "$work" init -q
git -C "$work" fetch -q --depth 1 "$UPSTREAM_REPO" "$UPSTREAM_COMMIT"
git -C "$work" checkout -q FETCH_HEAD

cp "$root/engine/extension/trainer_gnubg.go" "$work/internal/gnubg/trainer_gnubg.go"
cp "$root/engine/extension/trainer_api.go" "$work/internal/api/trainer_api.go"
cp "$root/engine/extension/trainer_wasm.go" "$work/cmd/wasm/trainer_wasm.go"

out="$root/engine/build"
mkdir -p "$out"
(cd "$work" && GOOS=js GOARCH=wasm go build -trimpath -buildvcs=false -ldflags="-s -w" -o "$out/gnubg.wasm" ./cmd/wasm)
cp "$(cd "$work" && go env GOROOT)/lib/wasm/wasm_exec.js" "$out/wasm_exec.js"
chmod 644 "$out/gnubg.wasm" "$out/wasm_exec.js"

(cd "$out" && sha256sum gnubg.wasm wasm_exec.js | tee "$root/engine/SHA256SUMS")
