#!/usr/bin/env bash
# Update Happy Home from a GHCR multi-arch image with backup + migrate + health checks.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

IMAGE="${HAPPY_HOUSE_IMAGE:-}"
if [[ -z "${IMAGE}" ]]; then
  echo "HAPPY_HOUSE_IMAGE is required (e.g. ghcr.io/owner/happy-house:sha-…)" >&2
  exit 1
fi
COMPOSE=(docker compose)

mkdir -p data backups
if command -v sudo >/dev/null 2>&1; then
  sudo chown -R 1001:1001 data backups || true
fi

echo "==> Pulling ${IMAGE}"
docker pull "${IMAGE}"

if command -v docker >/dev/null && docker buildx version >/dev/null 2>&1; then
  if ! docker buildx imagetools inspect "${IMAGE}" 2>/dev/null | grep -q "linux/arm64"; then
    echo "WARNING: linux/arm64 not found in ${IMAGE} manifest." >&2
    if [[ "$(uname -m)" == "aarch64" || "$(uname -m)" == "arm64" ]]; then
      exit 1
    fi
  fi
fi

echo "==> Stopping services"
"${COMPOSE[@]}" stop web worker backup || true
"${COMPOSE[@]}" --profile discord stop bot || true

echo "==> Database backup (inside container)"
"${COMPOSE[@]}" run --rm -e HH_SERVICE=backup web

echo "==> Schema migrate (inside container)"
"${COMPOSE[@]}" run --rm -e HH_SERVICE=migrate web

echo "==> Starting services"
"${COMPOSE[@]}" up -d web worker backup
if [[ "${ENABLE_DISCORD:-}" == "1" ]]; then
  "${COMPOSE[@]}" --profile discord up -d bot
fi

echo "==> Waiting for health"
sleep 5
curl -fsS "http://127.0.0.1:${HAPPY_HOUSE_PORT:-3000}/api/health" | tee /tmp/hh-health.json
echo
echo "Update complete. Rollback = previous image tag + restore ./backups if schema moved."
