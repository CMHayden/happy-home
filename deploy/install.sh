#!/usr/bin/env bash
# First-time Docker install helper for a LAN host / Raspberry Pi.
# Prefer pulling a multi-arch GHCR image — do not build on a 1GB Pi.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

if [[ ! -f .env ]]; then
  if [[ -f .env.example ]]; then
    cp .env.example .env
    echo "Created .env from .env.example — edit secrets before continuing."
    echo "Required: AUTH_SECRET, AIRCON_*, ALLOWED_ORIGINS, HAPPY_HOUSE_IMAGE (or login to GHCR)."
    exit 1
  else
    echo "Missing .env.example" >&2
    exit 1
  fi
fi

# Container runtime user is uid/gid 1001 (happyhouse).
mkdir -p data backups
if command -v sudo >/dev/null 2>&1; then
  sudo chown -R 1001:1001 data backups
else
  chown -R 1001:1001 data backups || {
    echo "Could not chown data/backups to 1001:1001 — fix permissions before starting." >&2
    exit 1
  }
fi
chmod 775 data backups || true

IMAGE="${HAPPY_HOUSE_IMAGE:-}"
if [[ -z "${IMAGE}" ]]; then
  echo "Set HAPPY_HOUSE_IMAGE=ghcr.io/<owner>/happy-house:<tag> in .env (prefer GHCR ARM64 builds)." >&2
  echo "Building on the Pi is discouraged (1GB RAM). Use FORCE_LOCAL_BUILD=1 only as a last resort." >&2
  if [[ "${FORCE_LOCAL_BUILD:-}" != "1" ]]; then
    exit 1
  fi
  echo "FORCE_LOCAL_BUILD=1 — building locally (may OOM on Pi 3)…"
  docker compose build
else
  echo "Pulling ${IMAGE} (must include linux/arm64 for Raspberry Pi)…"
  docker pull "${IMAGE}"
  echo "Verifying ARM64 platform in image index…"
  if ! docker image inspect "${IMAGE}" >/dev/null 2>&1; then
    echo "Pull failed or image missing." >&2
    exit 1
  fi
  # For multi-arch indexes, prefer buildx imagetools when available.
  if command -v docker >/dev/null && docker buildx version >/dev/null 2>&1; then
    if ! docker buildx imagetools inspect "${IMAGE}" 2>/dev/null | grep -q "linux/arm64"; then
      echo "WARNING: could not confirm linux/arm64 in ${IMAGE}." >&2
      echo "Inspect manually: docker buildx imagetools inspect ${IMAGE}" >&2
      if [[ "$(uname -m)" == "aarch64" || "$(uname -m)" == "arm64" ]]; then
        echo "This host is ARM64 — refusing to continue without a confirmed arm64 image." >&2
        exit 1
      fi
    else
      echo "Confirmed linux/arm64 in image manifest."
    fi
  fi
fi

echo "Running schema migrate (inside container)…"
docker compose run --rm -e HH_SERVICE=migrate web

echo "Running password hash migration (inside container, against /app/data DB)…"
docker compose run --rm -e HH_SERVICE=migrate-passwords web

echo "Starting web + worker + daily backup daemon…"
docker compose up -d web worker backup

if [[ "${ENABLE_DISCORD:-}" == "1" ]]; then
  docker compose --profile discord up -d bot
fi

echo "Health: curl -s http://$(hostname -I | awk '{print $1}'):${HAPPY_HOUSE_PORT:-3000}/api/health"
echo "Backups: daily via compose service 'backup' (BACKUP_HOUR, default 3)."
